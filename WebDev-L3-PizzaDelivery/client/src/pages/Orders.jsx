import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, RefreshCw, ShoppingBag } from "lucide-react";
import api from "../services/api.js";
import { useSocket } from "../context/SocketContext.jsx";
import { formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import { formatDateTime, getPaymentMeta } from "../utils/orders.js";
import OrderTracker from "../components/OrderTracker.jsx";

function describeCustomSelection(selection) {
  if (!selection) {
    return "";
  }
  const parts = [
    selection.base?.name,
    selection.sauce?.name,
    selection.cheese?.name,
    ...(Array.isArray(selection.vegetables)
      ? selection.vegetables.map((item) => item.name)
      : []),
  ].filter(Boolean);
  return parts.join(" · ");
}

export default function OrdersPage() {
  const { socket, connected, joinOrderRoom, leaveOrderRoom } = useSocket();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const joinedRef = useRef(new Set());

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

  // Reset joined rooms when the socket client changes.
  useEffect(() => {
    joinedRef.current = new Set();
  }, [socket]);

  // Join a live room for every visible order.
  useEffect(() => {
    if (!socket || !connected) {
      return undefined;
    }

    const joined = joinedRef.current;
    const ids = orders.map((order) => order._id).filter(Boolean);

    ids.forEach((id) => {
      if (!joined.has(id)) {
        joinOrderRoom(id);
        joined.add(id);
      }
    });

    return () => {
      ids.forEach((id) => {
        if (joined.has(id)) {
          leaveOrderRoom(id);
          joined.delete(id);
        }
      });
    };
  }, [socket, connected, orders, joinOrderRoom, leaveOrderRoom]);

  // Refresh the list when the kitchen updates a status or payment.
  useEffect(() => {
    if (!socket) {
      return undefined;
    }

    let timer = null;
    const handleUpdate = () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => loadOrders({ silent: true }), 350);
    };

    socket.on("order-status-updated", handleUpdate);
    socket.on("order-payment-updated", handleUpdate);

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      socket.off("order-status-updated", handleUpdate);
      socket.off("order-payment-updated", handleUpdate);
    };
  }, [socket, loadOrders]);

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">My Orders</p>
              <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
                Order Tracker
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-charcoal/65">
                Live kitchen updates appear here. Track payment and delivery
                progress for every order.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-charcoal/55">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-basil" : "bg-warmBorder"
                  }`}
                  aria-hidden="true"
                />
                {connected ? "Live updates on" : "Live updates paused"}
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
            </div>
          </div>
        </div>
      </section>

      <section className="bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-lg border border-warmBorder bg-white"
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
                Try Again
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="mx-auto max-w-md rounded-lg border border-warmBorder bg-white p-8 text-center shadow-sm">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-terracotta">
                <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-serif text-2xl font-semibold text-charcoal">
                No orders yet
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal/60">
                Place your first order and track it here in real time.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link to="/menu" className="btn-primary h-11 px-5">
                  Browse the Menu
                </Link>
                <Link to="/build" className="btn-outline h-11 px-5">
                  Build Custom Pizza
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order) => {
                const paymentMeta = getPaymentMeta(order.payment?.status);
                return (
                  <article
                    key={order._id}
                    className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-serif text-xl font-semibold text-charcoal">
                            {order.orderNumber}
                          </h2>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${paymentMeta.className}`}
                          >
                            {paymentMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-charcoal/55">
                          <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {formatDateTime(order.createdAt)}
                          {order.payment?.status === "paid" && order.payment?.method
                            ? ` · Paid with ${order.payment.method}`
                            : ""}
                        </p>
                      </div>
                      <p className="text-lg font-semibold text-charcoal">
                        {formatLKR(order.totalAmount)}
                      </p>
                    </div>

                    <div className="mt-5 rounded-md border border-warmBorder bg-cream/60 px-4 py-4">
                      <OrderTracker status={order.status} />
                    </div>

                    <ul className="mt-5 divide-y divide-warmBorder border-y border-warmBorder">
                      {order.items.map((item, index) => {
                        const detail =
                          item.type === "custom"
                            ? describeCustomSelection(item.customSelection)
                            : "";
                        return (
                          <li
                            key={`${order._id}-${index}`}
                            className="flex items-start justify-between gap-3 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-charcoal">
                                {item.name}
                                <span className="font-normal text-charcoal/50">
                                  {" "}
                                  · {item.size}
                                </span>
                              </p>
                              <p className="text-xs text-charcoal/55">
                                Qty {item.qty} × {formatLKR(item.unitPrice)}
                              </p>
                              {detail ? (
                                <p className="mt-1 text-xs leading-relaxed text-charcoal/50">
                                  {detail}
                                </p>
                              ) : null}
                            </div>
                            <p className="shrink-0 font-medium text-charcoal">
                              {formatLKR(item.unitPrice * item.qty)}
                            </p>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                      <div className="text-xs leading-relaxed text-charcoal/60">
                        <p className="font-semibold uppercase tracking-[0.14em] text-charcoal/70">
                          Delivering To
                        </p>
                        <p className="mt-1">
                          {order.deliveryAddress?.fullName} ·{" "}
                          {order.deliveryAddress?.phone}
                        </p>
                        <p>
                          {order.deliveryAddress?.street},{" "}
                          {order.deliveryAddress?.city}{" "}
                          {order.deliveryAddress?.postalCode}
                        </p>
                        {order.deliveryAddress?.notes ? (
                          <p>Note: {order.deliveryAddress.notes}</p>
                        ) : null}
                      </div>

                      <dl className="shrink-0 text-xs text-charcoal/65">
                        <div className="flex justify-between gap-8">
                          <dt>Subtotal</dt>
                          <dd>{formatLKR(order.subtotal)}</dd>
                        </div>
                        <div className="flex justify-between gap-8">
                          <dt>Tax</dt>
                          <dd>{formatLKR(order.tax)}</dd>
                        </div>
                        <div className="flex justify-between gap-8">
                          <dt>Delivery</dt>
                          <dd>
                            {order.deliveryFee === 0
                              ? "FREE"
                              : formatLKR(order.deliveryFee)}
                          </dd>
                        </div>
                        <div className="mt-1 flex justify-between gap-8 border-t border-warmBorder pt-1 text-sm font-semibold text-charcoal">
                          <dt>Total</dt>
                          <dd>{formatLKR(order.totalAmount)}</dd>
                        </div>
                      </dl>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
