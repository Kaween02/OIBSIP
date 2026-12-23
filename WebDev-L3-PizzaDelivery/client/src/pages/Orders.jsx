import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { RefreshCw, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useSocket } from "../context/SocketContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { getApiErrorMessage } from "../utils/formatters.js";
import { extractReorderItem, getOrderId } from "../utils/orderHelpers.js";
import OrderCard from "../components/OrderCard.jsx";

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 10;

const FILTERS = [
  { id: "all", label: "All Orders" },
  { id: "active", label: "Active" },
  { id: "delivery", label: "Sent to Delivery" },
  { id: "unpaid", label: "Pending / Unpaid" },
];

export default function OrdersPage() {
  const { socket, connected, joinOrderRoom, leaveOrderRoom } = useSocket();
  const { addSignaturePizza, addCustomPizza, openCart } = useCart();
  const [searchParams] = useSearchParams();

  const targetOrderId = searchParams.get("order") || "";
  const paymentParam = searchParams.get("payment") || "";

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [pollExhausted, setPollExhausted] = useState(false);

  const ordersRef = useRef([]);
  const joinedRoomsRef = useRef(new Set());

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const { data } = await api.get("/orders/my");
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
      setError("");
    } catch (err) {
      if (!silent) {
        setError(getApiErrorMessage(err, "Could not load your orders."));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Live socket events: kitchen status and payment confirmation.
  useEffect(() => {
    if (!socket) {
      return undefined;
    }

    const handleStatusUpdated = (payload) => {
      if (!payload || !payload.orderId) {
        return;
      }

      const orderId = String(payload.orderId);
      const exists = ordersRef.current.some(
        (order) => String(getOrderId(order)) === orderId
      );

      if (exists) {
        setOrders((prev) =>
          prev.map((order) => {
            if (String(getOrderId(order)) !== orderId) {
              return order;
            }
            return {
              ...order,
              status: payload.status ?? order.status,
              statusHistory: Array.isArray(payload.statusHistory)
                ? payload.statusHistory
                : order.statusHistory,
            };
          })
        );
      } else {
        loadOrders({ silent: true });
      }

      if (payload.orderNumber && payload.status) {
        toast.success(
          `Order ${payload.orderNumber} is now: ${payload.status}`
        );
      }
    };

    const handlePaymentUpdated = (payload) => {
      if (!payload || !payload.orderId) {
        return;
      }

      const orderId = String(payload.orderId);
      const paymentStatus = payload.paymentStatus || "pending";
      const exists = ordersRef.current.some(
        (order) => String(getOrderId(order)) === orderId
      );

      if (paymentStatus === "paid") {
        toast.success(`Payment confirmed for ${payload.orderNumber}!`);
      } else if (
        ["failed", "cancelled", "chargedback"].includes(paymentStatus)
      ) {
        toast.error(`Payment ${paymentStatus} for ${payload.orderNumber}.`);
      }

      if (!exists) {
        loadOrders({ silent: true });
        return;
      }

      setOrders((prev) =>
        prev.map((order) => {
          if (String(getOrderId(order)) !== orderId) {
            return order;
          }
          const prevPayment = order.payment || {};
          return {
            ...order,
            status: payload.status || order.status,
            payment: {
              ...prevPayment,
              status: paymentStatus,
              paidAt: payload.paidAt ?? prevPayment.paidAt ?? null,
            },
          };
        })
      );

      if (paymentStatus === "paid") {
        setPollExhausted(false);
      }
    };

    socket.on("order-status-updated", handleStatusUpdated);
    socket.on("order-payment-updated", handlePaymentUpdated);

    return () => {
      socket.off("order-status-updated", handleStatusUpdated);
      socket.off("order-payment-updated", handlePaymentUpdated);
    };
  }, [socket, loadOrders]);

  // Orders that need live room updates: active kitchen orders and pending ones.
  const roomKey = useMemo(
    () =>
      orders
        .filter((order) => {
          const paymentStatus = order.payment?.status || "pending";
          return (
            paymentStatus === "pending" ||
            (paymentStatus === "paid" && order.status !== "Sent to Delivery")
          );
        })
        .map((order) => String(getOrderId(order)))
        .filter(Boolean)
        .join(","),
    [orders]
  );

  // Reset joined rooms when the socket connection goes away.
  useEffect(() => {
    if (!socket || !connected) {
      joinedRoomsRef.current = new Set();
      return undefined;
    }

    return () => {
      const joined = joinedRoomsRef.current;
      for (const id of [...joined]) {
        leaveOrderRoom(id);
      }
      joined.clear();
    };
  }, [socket, connected, leaveOrderRoom]);

  // Join new rooms and leave rooms that are no longer tracked.
  useEffect(() => {
    if (!socket || !connected) {
      return;
    }

    const wanted = new Set(roomKey ? roomKey.split(",") : []);
    const joined = joinedRoomsRef.current;

    for (const id of [...joined]) {
      if (!wanted.has(id)) {
        leaveOrderRoom(id);
        joined.delete(id);
      }
    }

    for (const id of wanted) {
      if (!joined.has(id)) {
        joinOrderRoom(id);
        joined.add(id);
      }
    }
  }, [socket, connected, roomKey, joinOrderRoom, leaveOrderRoom]);

  const targetOrder = useMemo(
    () =>
      orders.find(
        (order) => String(getOrderId(order)) === targetOrderId
      ) || null,
    [orders, targetOrderId]
  );

  const isVerifying = Boolean(
    targetOrder &&
      paymentParam === "verifying" &&
      (targetOrder.payment?.status || "pending") === "pending"
  );

  // Bounded polling fallback while the webhook confirmation is pending.
  useEffect(() => {
    if (!isVerifying || !targetOrderId) {
      return undefined;
    }

    let cancelled = false;
    let attempts = 0;
    let intervalId = null;
    setPollExhausted(false);

    const poll = async () => {
      attempts += 1;

      try {
        const { data } = await api.get(
          `/orders/${encodeURIComponent(targetOrderId)}`
        );
        if (cancelled) {
          return;
        }
        const fresh = data?.order;
        if (fresh) {
          setOrders((prev) =>
            prev.map((order) =>
              String(getOrderId(order)) === targetOrderId
                ? { ...order, ...fresh }
                : order
            )
          );

          if ((fresh.payment?.status || "pending") !== "pending") {
            if (intervalId) {
              clearInterval(intervalId);
            }
            return;
          }
        }
      } catch {
        // Keep trying until the bounded attempt limit is reached.
      }

      if (cancelled) {
        return;
      }

      if (attempts >= MAX_POLL_ATTEMPTS) {
        if (intervalId) {
          clearInterval(intervalId);
        }
        setPollExhausted(true);
      }
    };

    intervalId = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [isVerifying, targetOrderId]);

  const counts = useMemo(
    () => ({
      all: orders.length,
      active: orders.filter(
        (order) =>
          order.payment?.status === "paid" &&
          order.status !== "Sent to Delivery"
      ).length,
      delivery: orders.filter(
        (order) =>
          order.payment?.status === "paid" &&
          order.status === "Sent to Delivery"
      ).length,
      unpaid: orders.filter(
        (order) => (order.payment?.status || "pending") !== "paid"
      ).length,
    }),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter(
        (order) =>
          order.payment?.status === "paid" &&
          order.status !== "Sent to Delivery"
      );
    }
    if (filter === "delivery") {
      return orders.filter(
        (order) =>
          order.payment?.status === "paid" &&
          order.status === "Sent to Delivery"
      );
    }
    if (filter === "unpaid") {
      return orders.filter(
        (order) => (order.payment?.status || "pending") !== "paid"
      );
    }
    return orders;
  }, [orders, filter]);

  const highlightedOrderId = useMemo(() => {
    if (targetOrderId) {
      return targetOrderId;
    }
    const firstActive = orders.find(
      (order) =>
        order.payment?.status === "paid" &&
        order.status !== "Sent to Delivery"
    );
    return firstActive ? String(getOrderId(firstActive)) : "";
  }, [orders, targetOrderId]);

  const handleReorder = useCallback(
    (order) => {
      const orderItems = Array.isArray(order?.items) ? order.items : [];
      let added = 0;

      orderItems.forEach((orderItem) => {
        const extracted = extractReorderItem(orderItem);
        if (!extracted) {
          return;
        }
        if (extracted.type === "signature") {
          addSignaturePizza(extracted.input);
          added += 1;
        } else if (extracted.type === "custom") {
          addCustomPizza(extracted.input);
          added += 1;
        }
      });

      if (added === 0) {
        toast.error("These items can no longer be reordered.");
        return;
      }

      toast.success(
        "Items added to your cart. Live prices and stock are re-checked at checkout."
      );
      openCart();
    },
    [addSignaturePizza, addCustomPizza, openCart]
  );

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">My Orders</p>
              <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
                Live Order Tracking &amp; History
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-charcoal/65">
                Follow every order from the oven to your door. Updates arrive
                live as the kitchen moves each order forward.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-warmBorder bg-white px-3 py-1 text-[11px] font-medium text-charcoal/70"
                aria-live="polite"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-basil" : "bg-charcoal/25"
                  }`}
                  aria-hidden="true"
                />
                {connected ? "Live" : "Reconnecting"}
              </span>

              <button
                type="button"
                onClick={() => loadOrders({ silent: true })}
                disabled={refreshing}
                className="btn-outline h-10 px-4 py-0 text-[11px]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Refresh
              </button>

              <Link
                to="/menu"
                className="btn-primary h-10 px-4 py-0 text-[11px]"
              >
                Order Another Pizza
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          {isVerifying ? (
            <div
              role="status"
              className="mb-6 rounded-sm border border-warmBorder bg-white px-4 py-4 shadow-sm sm:px-5"
            >
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-warmBorder border-t-terracotta"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-charcoal">
                    Confirming payment for #{targetOrder?.orderNumber} with
                    PayHere...
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal/60">
                    Confirmation updates automatically the moment the webhook
                    arrives. You can leave this page open.
                  </p>
                  {pollExhausted ? (
                    <p className="mt-2 text-xs leading-relaxed text-terracotta">
                      Still waiting for PayHere confirmation. Click Refresh in
                      a moment, or check that PAYHERE_NOTIFY_URL is set on the
                      server.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-sm border border-warmBorder bg-white"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-6 text-center">
              <p className="text-sm text-terracotta">{error}</p>
              <button
                type="button"
                onClick={() => loadOrders()}
                className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
              >
                Retry
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="mx-auto max-w-md rounded-sm border border-warmBorder bg-white p-8 text-center shadow-sm">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-terracotta">
                <ShoppingBag
                  className="h-6 w-6"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </span>
              <h2 className="mt-4 font-serif text-2xl font-semibold text-charcoal">
                No orders yet
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal/60">
                Place your first order and track it here in real time.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link to="/menu" className="btn-primary h-11 px-5">
                  Browse Menu
                </Link>
                <Link to="/build" className="btn-outline h-11 px-5">
                  Build Custom Pizza
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter orders"
              >
                {FILTERS.map((tab) => {
                  const activeTab = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      aria-pressed={activeTab}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
                        activeTab
                          ? "bg-charcoal text-white"
                          : "border border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
                      }`}
                    >
                      {tab.label}
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          activeTab
                            ? "bg-white/15 text-white"
                            : "bg-cream text-charcoal/60"
                        }`}
                      >
                        {counts[tab.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="mt-6 rounded-sm border border-warmBorder bg-white px-6 py-10 text-center shadow-sm">
                  <p className="font-serif text-xl font-semibold text-charcoal">
                    No orders in this view
                  </p>
                  <p className="mt-1.5 text-sm text-charcoal/60">
                    Try another filter to see your full order history.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilter("all")}
                    className="btn-outline mt-4 h-10 px-4 py-0 text-[11px]"
                  >
                    Show All Orders
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-5">
                  {filteredOrders.map((order, index) => {
                    const orderId = String(getOrderId(order));
                    const isTargetOrder =
                      Boolean(targetOrderId) && orderId === targetOrderId;
                    const highlighted = orderId === highlightedOrderId;
                    const verifying =
                      isVerifying && orderId === targetOrderId;
                    const activePaid =
                      order.payment?.status === "paid" &&
                      order.status !== "Sent to Delivery";

                    return (
                      <OrderCard
                        key={orderId || order.orderNumber}
                        order={order}
                        highlighted={highlighted}
                        verifying={verifying}
                        defaultExpanded={
                          isTargetOrder || highlighted || activePaid || index === 0
                        }
                        onReorder={handleReorder}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
