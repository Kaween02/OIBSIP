import { AlertTriangle, ArrowRight, Clock } from "lucide-react";
import { formatLKR } from "../../utils/formatters.js";
import {
  formatOrderDateTime,
  ORDER_STAGES,
} from "../../utils/orderHelpers.js";
import PaymentStatusBadge from "../PaymentStatusBadge.jsx";
import AdminStatusBadge from "./AdminStatusBadge.jsx";

const PIPELINE_META = {
  "Order Received": {
    key: "orderReceived",
    barClass: "bg-charcoal/40",
  },
  "In Kitchen": {
    key: "inKitchen",
    barClass: "bg-terracotta",
  },
  "Sent to Delivery": {
    key: "sentToDelivery",
    barClass: "bg-basil",
  },
};

function KpiCard({ label, value, hint, tone = "default" }) {
  return (
    <div className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal/50">
        {label}
      </p>
      <p
        className={`mt-2 font-sans text-2xl font-semibold tabular-nums sm:text-3xl ${
          tone === "accent" ? "text-terracotta" : "text-charcoal"
        }`}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1.5 text-xs leading-relaxed text-charcoal/55">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function PanelHeading({ title, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-serif text-xl font-semibold text-charcoal">
        {title}
      </h2>
      {children}
    </div>
  );
}

export default function AdminOverviewTab({
  analytics,
  loading = false,
  cronActive = false,
  settings = null,
  logs = [],
  onJumpToOrders,
  onJumpToInventoryLow,
  onJumpToAlerts,
}) {
  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-sm border border-warmBorder bg-white"
            />
          ))}
        </div>
        <div className="h-36 animate-pulse rounded-sm border border-warmBorder bg-white" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-sm border border-warmBorder bg-white lg:col-span-7" />
          <div className="h-72 animate-pulse rounded-sm border border-warmBorder bg-white lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="rounded-sm border border-warmBorder bg-white px-6 py-12 text-center shadow-sm">
        <p className="text-sm text-charcoal/55">
          Overview data is not available right now. Use Refresh to try again.
        </p>
      </div>
    );
  }

  const ordersByStatus = analytics.ordersByStatus || {};
  const ordersByPaymentStatus = analytics.ordersByPaymentStatus || {};
  const orderReceived = ordersByStatus.orderReceived ?? 0;
  const inKitchen = ordersByStatus.inKitchen ?? 0;
  const sentToDelivery = ordersByStatus.sentToDelivery ?? 0;
  const activeKitchen = orderReceived + inKitchen;
  const pipelineTotal = orderReceived + inKitchen + sentToDelivery;

  const lowStockCount = analytics.lowStockCount ?? 0;
  const outOfStockCount = analytics.outOfStockCount ?? 0;
  const lowStockItems = Array.isArray(analytics.lowStockItems)
    ? analytics.lowStockItems
    : [];
  const outOfStockItems = Array.isArray(analytics.outOfStockItems)
    ? analytics.outOfStockItems
    : [];
  const recentOrders = Array.isArray(analytics.recentOrders)
    ? analytics.recentOrders
    : [];
  const paidOrdersCount = ordersByPaymentStatus.paid ?? 0;
  const totalOrders = analytics.totalOrders ?? 0;

  const restockItems = [
    ...outOfStockItems.map((item) => ({
      ...item,
      stockState: "Out of Stock",
    })),
    ...lowStockItems.map((item) => ({ ...item, stockState: "Low Stock" })),
  ];

  const latestLog = Array.isArray(logs) && logs.length > 0 ? logs[0] : null;
  const cronSchedule = settings?.cronSchedule || "—";

  const pipelineStages = ORDER_STAGES.map((stage) => {
    const meta = PIPELINE_META[stage];
    const count = ordersByStatus[meta.key] ?? 0;
    const percent =
      pipelineTotal > 0 ? Math.round((count / pipelineTotal) * 100) : 0;
    return { stage, count, percent, barClass: meta.barClass };
  });

  return (
    <div className="space-y-6">
      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Today's Revenue"
          value={formatLKR(analytics.revenueToday ?? 0)}
          hint={`${analytics.ordersToday ?? 0} order${
            (analytics.ordersToday ?? 0) === 1 ? "" : "s"
          } placed today`}
        />
        <KpiCard
          label="Total Revenue"
          value={formatLKR(analytics.revenue ?? 0)}
          hint={`${paidOrdersCount} paid order${
            paidOrdersCount === 1 ? "" : "s"
          } all time`}
        />
        <KpiCard
          label="Active Kitchen Orders"
          value={activeKitchen}
          hint={`${orderReceived} waiting to start · ${inKitchen} in kitchen`}
        />
        <KpiCard
          label="Low-Stock Alerts"
          value={lowStockCount}
          tone={lowStockCount > 0 ? "accent" : "default"}
          hint={`${outOfStockCount} out of stock · ${totalOrders} total order${
            totalOrders === 1 ? "" : "s"
          }`}
        />
      </div>

      {/* Order pipeline strip */}
      <section className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm">
        <PanelHeading title="Order Pipeline">
          <span className="font-sans text-[11px] tabular-nums text-charcoal/50">
            {pipelineTotal} order{pipelineTotal === 1 ? "" : "s"} across all
            stages
          </span>
        </PanelHeading>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {pipelineStages.map(({ stage, count, percent, barClass }) => (
            <button
              key={stage}
              type="button"
              onClick={() => onJumpToOrders?.(stage)}
              className="group flex flex-col gap-2.5 rounded-sm border border-warmBorder bg-cream/40 p-4 text-left transition-colors hover:border-terracotta/50 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
              aria-label={`View ${stage} orders`}
            >
              <div className="flex items-center justify-between gap-2">
                <AdminStatusBadge kind="stage" value={stage} />
                <span className="font-sans text-xl font-semibold tabular-nums text-charcoal">
                  {count}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-warmBorder/70">
                <div
                  className={`h-full rounded-full transition-all ${barClass}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-charcoal/50 transition-colors group-hover:text-terracotta">
                {percent}% of orders · View orders
                <ArrowRight
                  className="h-3 w-3"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Lower two-column grid */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <section className="rounded-sm border border-warmBorder bg-white shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warmBorder px-5 py-4">
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Recent Orders
            </h2>
            <button
              type="button"
              onClick={() => onJumpToOrders?.(null)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta transition-colors hover:text-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
            >
              View All Orders
              <ArrowRight
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-charcoal/55">
              No orders yet. New paid orders will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-warmBorder bg-cream/60 text-[10px] uppercase tracking-[0.14em] text-charcoal/50">
                    <th className="px-4 py-2.5 font-semibold">Order #</th>
                    <th className="px-4 py-2.5 font-semibold">Customer</th>
                    <th className="px-4 py-2.5 font-semibold">Items</th>
                    <th className="px-4 py-2.5 font-semibold">Total</th>
                    <th className="px-4 py-2.5 font-semibold">Payment</th>
                    <th className="px-4 py-2.5 font-semibold">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warmBorder/70">
                  {recentOrders.map((order) => {
                    const items = Array.isArray(order.items)
                      ? order.items
                      : [];
                    const itemsSummary = items
                      .map((item) => `${item.name} ×${item.qty}`)
                      .join(", ");
                    const customer =
                      order.deliveryAddress?.fullName ||
                      order.user?.name ||
                      "Customer";
                    return (
                      <tr key={order._id} className="align-top">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-charcoal">
                          {order.orderNumber}
                        </td>
                        <td className="px-4 py-3 text-charcoal/75">
                          {customer}
                        </td>
                        <td className="max-w-[170px] px-4 py-3 text-charcoal/60">
                          <span
                            className="line-clamp-2"
                            title={itemsSummary}
                          >
                            {itemsSummary || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-charcoal">
                          {formatLKR(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <PaymentStatusBadge
                            status={order.payment?.status || "pending"}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge
                            kind="stage"
                            value={order.status}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Needs Restock + Cron Monitor */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm">
            <PanelHeading title="Needs Restock">
              {restockItems.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/30 bg-terracotta/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-terracotta">
                  <AlertTriangle
                    className="h-3 w-3"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  {restockItems.length} item
                  {restockItems.length === 1 ? "" : "s"}
                </span>
              ) : null}
            </PanelHeading>

            {restockItems.length === 0 ? (
              <p className="mt-3 text-sm text-charcoal/55">
                Every ingredient is above its low-stock threshold.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {restockItems.map((item) => {
                  const threshold = Number(item.threshold) || 0;
                  const stock = Number(item.stock) || 0;
                  const percent =
                    threshold > 0
                      ? Math.min(100, Math.round((stock / threshold) * 100))
                      : 0;
                  return (
                    <li
                      key={item.id}
                      className="rounded-sm border border-warmBorder bg-cream/30 p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-charcoal">
                            {item.name}
                          </p>
                          <p className="text-[11px] capitalize text-charcoal/45">
                            {item.category}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <AdminStatusBadge
                            kind="stock"
                            value={item.stockState}
                          />
                          <span className="font-sans text-[11px] tabular-nums text-charcoal/60">
                            {stock} / {threshold}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-warmBorder/70">
                        <div
                          className={`h-full rounded-full ${
                            stock <= 0 ? "bg-terracotta" : "bg-terracotta/70"
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              onClick={() => onJumpToInventoryLow?.()}
              className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta transition-colors hover:text-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
            >
              Manage Stock
              <ArrowRight
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </section>

          <section className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-serif text-xl font-semibold text-charcoal">
                <Clock
                  className="h-4 w-4 text-terracotta"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Cron Monitor
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  cronActive
                    ? "border-basil/30 bg-basil/10 text-basil"
                    : "border-warmBorder bg-cream text-charcoal/55"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    cronActive ? "bg-basil" : "bg-charcoal/30"
                  }`}
                  aria-hidden="true"
                />
                {cronActive ? "Scheduler Active" : "Scheduler Inactive"}
              </span>
            </div>

            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-charcoal/55">Schedule</dt>
                <dd>
                  <code className="rounded bg-cream px-2 py-0.5 font-mono text-[11px] text-charcoal">
                    {cronSchedule}
                  </code>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="pt-0.5 text-charcoal/55">Latest alert run</dt>
                <dd className="text-right">
                  {latestLog ? (
                    <div className="flex flex-col items-end gap-1">
                      <AdminStatusBadge
                        kind="alert"
                        value={latestLog.status}
                      />
                      <span className="font-sans text-[11px] tabular-nums text-charcoal/55">
                        {formatOrderDateTime(latestLog.createdAt)} ·{" "}
                        {Array.isArray(latestLog.items)
                          ? latestLog.items.length
                          : 0}{" "}
                        item
                        {(Array.isArray(latestLog.items)
                          ? latestLog.items.length
                          : 0) === 1
                          ? ""
                          : "s"}
                      </span>
                    </div>
                  ) : (
                    <span className="text-charcoal/55">
                      No alert runs recorded yet
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => onJumpToAlerts?.()}
              className="btn-outline mt-4 h-9 px-4 py-0 text-[11px]"
            >
              Open Alerts &amp; Settings
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
