import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useSocket } from "../context/SocketContext.jsx";
import { formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import { formatDateTime, getPaymentMeta } from "../utils/orders.js";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "inventory", label: "Inventory", icon: Package },
];

const ORDER_STATUSES = ["Order Received", "In Kitchen", "Sent to Delivery"];
const ORDER_FILTERS = ["All", ...ORDER_STATUSES];

const STOCK_BADGE = {
  "In Stock": "border-basil/30 bg-basil/10 text-basil",
  "Low Stock": "border-amber-300/70 bg-amber-50 text-amber-800",
  "Out of Stock": "border-terracotta/30 bg-terracotta/10 text-terracotta",
};

function pillClass(active) {
  return `rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
    active
      ? "bg-charcoal text-white"
      : "border border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
  }`;
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal/50">
        {label}
      </p>
      <p className="mt-2 font-serif text-2xl font-semibold text-charcoal sm:text-3xl">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-charcoal/55">{hint}</p> : null}
    </div>
  );
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [tab, setTab] = useState("overview");
  const [analytics, setAnalytics] = useState(null);
  const [orders, setOrders] = useState([]);
  const [orderCounts, setOrderCounts] = useState(null);
  const [orderFilter, setOrderFilter] = useState("All");
  const [inventory, setInventory] = useState([]);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [stockDrafts, setStockDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [analyticsRes, ordersRes, inventoryRes] = await Promise.all([
          api.get("/admin/ops/analytics"),
          api.get("/admin/orders", {
            params: orderFilter !== "All" ? { status: orderFilter } : {},
          }),
          api.get("/admin/inventory"),
        ]);

        setAnalytics(analyticsRes.data?.analytics || null);
        setOrders(Array.isArray(ordersRes.data?.orders) ? ordersRes.data.orders : []);
        setOrderCounts(ordersRes.data?.counts || null);

        const items = Array.isArray(inventoryRes.data?.items)
          ? inventoryRes.data.items
          : [];
        setInventory(items);
        setInventorySummary(inventoryRes.data?.summary || null);
        setStockDrafts((prev) => {
          const next = {};
          items.forEach((item) => {
            next[item.id] =
              prev[item.id] !== undefined ? prev[item.id] : String(item.stock);
          });
          return next;
        });
        setError("");
      } catch (err) {
        if (!silent) {
          setError(
            getApiErrorMessage(err, "Could not load the admin dashboard.")
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderFilter]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Keep the dashboard fresh when new orders or alerts arrive.
  useEffect(() => {
    if (!socket) {
      return undefined;
    }

    let timer = null;
    const refreshSoon = () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => loadAll({ silent: true }), 400);
    };

    socket.on("new-order-received", refreshSoon);
    socket.on("order-payment-updated", refreshSoon);
    socket.on("order-status-updated", refreshSoon);
    socket.on("low-stock-alert", refreshSoon);

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      socket.off("new-order-received", refreshSoon);
      socket.off("order-payment-updated", refreshSoon);
      socket.off("order-status-updated", refreshSoon);
      socket.off("low-stock-alert", refreshSoon);
    };
  }, [socket, loadAll]);

  const applyOrderFilter = async (nextFilter) => {
    if (nextFilter === orderFilter) {
      return;
    }
    setOrderFilter(nextFilter);

    try {
      const { data } = await api.get("/admin/orders", {
        params: nextFilter !== "All" ? { status: nextFilter } : {},
      });
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
      setOrderCounts(data?.counts || null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not filter orders."));
    }
  };

  const handleStatusChange = async (order, nextStatus) => {
    if (nextStatus === order.status || busyId) {
      return;
    }

    setBusyId(order._id);

    try {
      await api.patch(`/admin/orders/${order._id}/status`, {
        status: nextStatus,
      });
      toast.success(`${order.orderNumber} moved to ${nextStatus}.`);
      setOrders((prev) =>
        prev.map((item) =>
          item._id === order._id ? { ...item, status: nextStatus } : item
        )
      );
      const { data } = await api.get("/admin/ops/analytics");
      setAnalytics(data?.analytics || null);
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Could not update the order status.")
      );
    } finally {
      setBusyId("");
    }
  };

  const handleStockSave = async (item) => {
    const draft = stockDrafts[item.id];
    const nextStock = Number(draft);

    if (
      draft === undefined ||
      draft === "" ||
      !Number.isInteger(nextStock) ||
      nextStock < 0
    ) {
      toast.error("Stock must be a whole number of 0 or more.");
      return;
    }

    if (nextStock === item.stock) {
      return;
    }

    setBusyId(item.id);

    try {
      const { data } = await api.patch(`/admin/inventory/${item.id}`, {
        stock: nextStock,
      });
      const updated = data?.item;
      if (updated) {
        setInventory((prev) =>
          prev.map((entry) => (entry.id === updated.id ? updated : entry))
        );
        setStockDrafts((prev) => ({ ...prev, [item.id]: String(updated.stock) }));
      }
      toast.success(`${item.name} stock set to ${nextStock}.`);
      const { data: inventoryData } = await api.get("/admin/inventory");
      setInventory(
        Array.isArray(inventoryData?.items) ? inventoryData.items : []
      );
      setInventorySummary(inventoryData?.summary || null);
      const { data: analyticsData } = await api.get("/admin/ops/analytics");
      setAnalytics(analyticsData?.analytics || null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update stock."));
    } finally {
      setBusyId("");
    }
  };

  const handleToggleAvailable = async (item) => {
    if (busyId) {
      return;
    }

    setBusyId(item.id);

    try {
      const { data } = await api.patch(`/admin/inventory/${item.id}`, {
        available: !item.available,
      });
      const updated = data?.item;
      if (updated) {
        setInventory((prev) =>
          prev.map((entry) => (entry.id === updated.id ? updated : entry))
        );
      }
      toast.success(
        `${item.name} is now ${updated?.available ? "available" : "unavailable"}.`
      );
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Could not update availability.")
      );
    } finally {
      setBusyId("");
    }
  };

  const handleSignOut = () => {
    logout();
    toast.success("Signed out of the admin console.");
    navigate("/admin/login", { replace: true });
  };

  const insights = [
    {
      label: "Order Received",
      value: analytics?.ordersByStatus?.orderReceived ?? 0,
    },
    {
      label: "In Kitchen",
      value: analytics?.ordersByStatus?.inKitchen ?? 0,
    },
    {
      label: "Sent to Delivery",
      value: analytics?.ordersByStatus?.sentToDelivery ?? 0,
    },
  ];

  return (
    <div className="bg-cream">
      <div className="container-editorial py-8 sm:py-10">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Admin Console</p>
            <h1 className="mt-2 font-serif text-3xl font-bold uppercase tracking-tight text-charcoal sm:text-4xl">
              Operations Dashboard
            </h1>
            <p className="mt-2 text-sm text-charcoal/60">
              Signed in as{" "}
              <span className="font-medium text-charcoal">
                {user?.name || "Admin"}
              </span>
              {user?.email ? ` (${user.email})` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadAll({ silent: true })}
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
            <Link to="/" className="btn-outline h-10 px-4 py-0 text-[11px]">
              View Store
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="btn-dark h-10 px-4 py-0 text-[11px]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-5 text-center">
            <p className="text-sm text-terracotta">{error}</p>
            <button
              type="button"
              onClick={() => loadAll()}
              className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
            >
              Try Again
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="mt-8 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-lg border border-warmBorder bg-white"
                />
              ))}
            </div>
            <div className="h-72 animate-pulse rounded-lg border border-warmBorder bg-white" />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Orders"
                value={analytics?.totalOrders ?? 0}
                hint={`Orders today: ${analytics?.ordersToday ?? 0}`}
              />
              <StatCard
                label="Paid Revenue"
                value={formatLKR(analytics?.revenue ?? 0)}
                hint={`Today: ${formatLKR(analytics?.revenueToday ?? 0)}`}
              />
              <StatCard
                label="In Kitchen"
                value={analytics?.ordersByStatus?.inKitchen ?? 0}
                hint={`${analytics?.ordersByStatus?.orderReceived ?? 0} waiting to start`}
              />
              <StatCard
                label="Stock Alerts"
                value={(analytics?.lowStockCount ?? 0) + (analytics?.outOfStockCount ?? 0)}
                hint={`${analytics?.lowStockCount ?? 0} low · ${analytics?.outOfStockCount ?? 0} out of stock`}
              />
            </div>

            {/* Tabs */}
            <div
              className="mt-8 flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Admin sections"
            >
              {TABS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 ${
                      active
                        ? "bg-charcoal text-white"
                        : "border border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Overview */}
            {tab === "overview" ? (
              <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
                <section className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-serif text-xl font-semibold text-charcoal">
                      Recent Orders
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab("orders")}
                      className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta transition-colors hover:text-terracottaDark"
                    >
                      View All Orders
                    </button>
                  </div>

                  {(analytics?.recentOrders || []).length === 0 ? (
                    <p className="mt-4 text-sm text-charcoal/55">
                      No orders yet. New orders will appear here.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-warmBorder">
                      {analytics.recentOrders.map((order) => {
                        const paymentMeta = getPaymentMeta(order.payment?.status);
                        return (
                          <li key={order._id} className="py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-charcoal">
                                  {order.orderNumber}
                                  <span className="ml-2 font-normal text-charcoal/55">
                                    {order.user?.name || "Customer"}
                                  </span>
                                </p>
                                <p className="mt-0.5 text-xs text-charcoal/50">
                                  {formatDateTime(order.createdAt)} · {order.status}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${paymentMeta.className}`}
                                >
                                  {paymentMeta.label}
                                </span>
                                <span className="text-sm font-semibold text-charcoal">
                                  {formatLKR(order.totalAmount)}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <div className="space-y-5">
                  <section className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
                    <h2 className="font-serif text-xl font-semibold text-charcoal">
                      Kitchen Pipeline
                    </h2>
                    <dl className="mt-3 grid grid-cols-3 gap-3">
                      {insights.map((row) => (
                        <div
                          key={row.label}
                          className="rounded-md border border-warmBorder bg-cream/70 px-3 py-3 text-center"
                        >
                          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal/55">
                            {row.label}
                          </dt>
                          <dd className="mt-1 text-2xl font-semibold text-charcoal">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  <section className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
                    <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-charcoal">
                      <AlertTriangle
                        className="h-[18px] w-[18px] text-terracotta"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      Stock Watch
                    </h2>

                    {(analytics?.outOfStockItems || []).length === 0 &&
                    (analytics?.lowStockItems || []).length === 0 ? (
                      <p className="mt-3 text-sm text-charcoal/55">
                        Every ingredient is above its low-stock threshold.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {(analytics?.outOfStockItems || []).map((item) => (
                          <li
                            key={`out-${item.id}`}
                            className="flex items-center justify-between gap-3 rounded-md border border-terracotta/25 bg-terracotta/5 px-3 py-2 text-sm"
                          >
                            <span className="font-medium text-charcoal">
                              {item.name}
                              <span className="ml-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta">
                                Out of Stock
                              </span>
                            </span>
                            <span className="text-xs text-charcoal/60">
                              0 / {item.threshold}
                            </span>
                          </li>
                        ))}
                        {(analytics?.lowStockItems || []).map((item) => (
                          <li
                            key={`low-${item.id}`}
                            className="flex items-center justify-between gap-3 rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm"
                          >
                            <span className="font-medium text-charcoal">
                              {item.name}
                              <span className="ml-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                                Low Stock
                              </span>
                            </span>
                            <span className="text-xs text-charcoal/60">
                              {item.stock} / {item.threshold}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {(analytics?.topItems || []).length > 0 ? (
                    <section className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
                      <h2 className="font-serif text-xl font-semibold text-charcoal">
                        Top Sellers
                      </h2>
                      <ul className="mt-3 space-y-2 text-sm">
                        {analytics.topItems.map((item) => (
                          <li
                            key={`${item.name}-${item.size}`}
                            className="flex items-center justify-between gap-3"
                          >
                            <span className="text-charcoal/75">
                              {item.name}{" "}
                              <span className="text-charcoal/45">· {item.size}</span>
                            </span>
                            <span className="text-xs text-charcoal/60">
                              {item.qtySold} sold · {formatLKR(item.revenue)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Orders */}
            {tab === "orders" ? (
              <div className="mt-5">
                <div className="flex flex-wrap items-center gap-2">
                  {ORDER_FILTERS.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => applyOrderFilter(filter)}
                      aria-pressed={orderFilter === filter}
                      className={pillClass(orderFilter === filter)}
                    >
                      {filter}
                      {filter === "Order Received" && orderCounts
                        ? ` (${orderCounts.orderReceived})`
                        : ""}
                      {filter === "In Kitchen" && orderCounts
                        ? ` (${orderCounts.inKitchen})`
                        : ""}
                      {filter === "Sent to Delivery" && orderCounts
                        ? ` (${orderCounts.sentToDelivery})`
                        : ""}
                    </button>
                  ))}
                </div>

                {orders.length === 0 ? (
                  <p className="mt-6 rounded-lg border border-warmBorder bg-white px-6 py-10 text-center text-sm text-charcoal/55">
                    No orders match this filter.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {orders.map((order) => {
                      const paymentMeta = getPaymentMeta(order.payment?.status);
                      const paid = order.payment?.status === "paid";
                      return (
                        <article
                          key={order._id}
                          className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-serif text-xl font-semibold text-charcoal">
                                  {order.orderNumber}
                                </h3>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${paymentMeta.className}`}
                                >
                                  {paymentMeta.label}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-charcoal/55">
                                {formatDateTime(order.createdAt)}
                                {order.payment?.method
                                  ? ` · ${order.payment.method}`
                                  : ""}
                              </p>
                            </div>
                            <p className="text-lg font-semibold text-charcoal">
                              {formatLKR(order.totalAmount)}
                            </p>
                          </div>

                          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
                            <div>
                              <ul className="divide-y divide-warmBorder border-y border-warmBorder">
                                {order.items.map((item, index) => (
                                  <li
                                    key={`${order._id}-${index}`}
                                    className="flex items-start justify-between gap-3 py-2 text-sm"
                                  >
                                    <span className="text-charcoal/80">
                                      <span className="font-medium text-charcoal">
                                        {item.name}
                                      </span>{" "}
                                      · {item.size} · Qty {item.qty}
                                    </span>
                                    <span className="shrink-0 text-charcoal/75">
                                      {formatLKR(item.unitPrice * item.qty)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              <div className="mt-3 text-xs leading-relaxed text-charcoal/60">
                                <p>
                                  <span className="font-semibold text-charcoal/75">
                                    {order.deliveryAddress?.fullName}
                                  </span>{" "}
                                  · {order.deliveryAddress?.phone}
                                  {order.user?.email
                                    ? ` · ${order.user.email}`
                                    : ""}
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
                            </div>

                            <div className="rounded-md border border-warmBorder bg-cream/60 p-3.5">
                              <label
                                htmlFor={`status-${order._id}`}
                                className="field-label"
                              >
                                Kitchen Status
                              </label>
                              <select
                                id={`status-${order._id}`}
                                value={order.status}
                                onChange={(event) =>
                                  handleStatusChange(order, event.target.value)
                                }
                                disabled={!paid || busyId === order._id}
                                className="field-input py-2.5 text-sm disabled:cursor-not-allowed disabled:bg-cream disabled:text-charcoal/50"
                              >
                                {ORDER_STATUSES.map((status) => (
                                  <option key={status} value={status}>
                                    {status}
                                  </option>
                                ))}
                              </select>
                              <p className="mt-2 text-[11px] leading-relaxed text-charcoal/50">
                                {paid
                                  ? "Changes reach the customer tracker instantly."
                                  : "Status changes unlock after the payment is confirmed."}
                              </p>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {/* Inventory */}
            {tab === "inventory" ? (
              <div className="mt-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-charcoal/65">
                  <span className="rounded-full border border-warmBorder bg-white px-3 py-1.5">
                    Total: <span className="font-semibold text-charcoal">{inventorySummary?.totalItems ?? inventory.length}</span>
                  </span>
                  <span className="rounded-full border border-basil/30 bg-basil/10 px-3 py-1.5 text-basil">
                    In Stock: <span className="font-semibold">{inventorySummary?.inStockCount ?? 0}</span>
                  </span>
                  <span className="rounded-full border border-amber-300/70 bg-amber-50 px-3 py-1.5 text-amber-800">
                    Low Stock: <span className="font-semibold">{inventorySummary?.lowStockCount ?? 0}</span>
                  </span>
                  <span className="rounded-full border border-terracotta/30 bg-terracotta/10 px-3 py-1.5 text-terracotta">
                    Out of Stock: <span className="font-semibold">{inventorySummary?.outOfStockCount ?? 0}</span>
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {inventory.map((item) => {
                    const draft = stockDrafts[item.id] ?? String(item.stock);
                    const stockDirty = draft !== String(item.stock);
                    const busy = busyId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-lg border border-warmBorder bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="min-w-[180px] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-charcoal">
                                {item.name}
                              </h3>
                              <span className="rounded-full border border-warmBorder bg-cream px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal/60">
                                {item.category}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${STOCK_BADGE[item.status] || STOCK_BADGE["In Stock"]}`}
                              >
                                {item.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-charcoal/55">
                              {formatLKR(item.price)} · Stock {item.stock} · Low-stock
                              threshold {item.lowStockThreshold}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label htmlFor={`stock-${item.id}`} className="sr-only">
                              Stock for {item.name}
                            </label>
                            <input
                              id={`stock-${item.id}`}
                              type="number"
                              min="0"
                              step="1"
                              value={draft}
                              onChange={(event) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: event.target.value,
                                }))
                              }
                              className="field-input h-10 w-24 py-0 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => handleStockSave(item)}
                              disabled={!stockDirty || busy}
                              className="btn-primary h-10 px-4 py-0 text-[11px]"
                            >
                              {busy ? "Saving..." : "Save Stock"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAvailable(item)}
                              disabled={busy}
                              className={`btn-outline h-10 px-4 py-0 text-[11px] ${
                                item.available ? "" : "border-terracotta/40 text-terracotta"
                              }`}
                            >
                              {item.available ? "Available" : "Unavailable"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
