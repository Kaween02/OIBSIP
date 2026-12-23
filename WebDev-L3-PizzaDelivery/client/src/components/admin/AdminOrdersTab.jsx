import { Fragment, useEffect, useState } from "react";
import {
  ChevronDown,
  Loader2,
  Lock,
  RefreshCw,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatLKR, getApiErrorMessage } from "../../utils/formatters.js";
import {
  formatCustomSummary,
  formatOrderDateTime,
  getOrderId,
  ORDER_STAGES,
} from "../../utils/orderHelpers.js";
import PaymentStatusBadge from "../PaymentStatusBadge.jsx";
import AdminStatusBadge from "./AdminStatusBadge.jsx";

const STATUS_FILTERS = ["All", ...ORDER_STAGES];

const PAYMENT_FILTER_OPTIONS = [
  { value: "", label: "All Payments" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "chargedback", label: "Chargedback" },
];

function statusCount(counts, status) {
  if (status === "All") {
    return (
      (counts?.orderReceived ?? 0) +
      (counts?.inKitchen ?? 0) +
      (counts?.sentToDelivery ?? 0)
    );
  }
  if (status === "Order Received") return counts?.orderReceived ?? 0;
  if (status === "In Kitchen") return counts?.inKitchen ?? 0;
  if (status === "Sent to Delivery") return counts?.sentToDelivery ?? 0;
  return 0;
}

export default function AdminOrdersTab({
  orders = [],
  counts = null,
  loading = false,
  error = "",
  filters = { status: "All", paymentStatus: "", search: "" },
  onFiltersChange,
  onStatusUpdate,
  onRefreshOrders,
}) {
  const [searchInput, setSearchInput] = useState(filters.search || "");
  const [statusBusy, setStatusBusy] = useState({});
  const [expandedId, setExpandedId] = useState(null);

  // Keep the search box in sync when the parent resets filters.
  useEffect(() => {
    const parentSearch = filters.search || "";
    setSearchInput((prev) => (prev.trim() === parentSearch ? prev : parentSearch));
  }, [filters.search]);

  // Debounced search: notify the parent after the user stops typing.
  useEffect(() => {
    const trimmed = searchInput.trim();
    const timer = window.setTimeout(() => {
      if (trimmed !== (filters.search || "")) {
        onFiltersChange?.({ ...filters, search: trimmed });
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters, onFiltersChange]);

  const handleStatusChange = async (order, nextStatus) => {
    const orderId = getOrderId(order);
    if (!orderId || order.payment?.status !== "paid") {
      return;
    }
    if (nextStatus === order.status || statusBusy[orderId] !== undefined) {
      return;
    }

    setStatusBusy((prev) => ({ ...prev, [orderId]: nextStatus }));

    try {
      await onStatusUpdate?.(order, nextStatus);
      toast.success(
        `${order.orderNumber} moved to ${nextStatus}. The customer tracker was updated live.`
      );
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Could not update the order status.")
      );
    } finally {
      setStatusBusy((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setExpandedId(null);
    onFiltersChange?.({ status: "All", paymentStatus: "", search: "" });
  };

  const activeFilters =
    (filters.status && filters.status !== "All") ||
    Boolean(filters.paymentStatus) ||
    Boolean(filters.search);

  return (
    <div className="space-y-4">
      {/* Header controls */}
      <section className="rounded-sm border border-warmBorder bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter orders by status"
          >
            {STATUS_FILTERS.map((status) => {
              const active = (filters.status || "All") === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFiltersChange?.({ ...filters, status })}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
                    active
                      ? "border-charcoal bg-charcoal text-white"
                      : "border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
                  }`}
                >
                  {status}
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-sans text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-cream text-charcoal/55"
                    }`}
                  >
                    {statusCount(counts, status)}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onRefreshOrders?.()}
            disabled={loading}
            className="btn-outline h-9 px-3.5 py-0 text-[11px]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="sm:w-56">
            <label htmlFor="orders-payment-filter" className="sr-only">
              Filter orders by payment status
            </label>
            <select
              id="orders-payment-filter"
              value={filters.paymentStatus || ""}
              onChange={(event) =>
                onFiltersChange?.({
                  ...filters,
                  paymentStatus: event.target.value,
                })
              }
              className="h-10 w-full rounded-md border border-warmBorder bg-white px-3 text-sm text-charcoal focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/15"
            >
              {PAYMENT_FILTER_OPTIONS.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/35"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <label htmlFor="orders-search" className="sr-only">
              Search orders
            </label>
            <input
              id="orders-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search order number or customer name..."
              className="h-10 w-full rounded-md border border-warmBorder bg-white pl-9 pr-3 text-sm text-charcoal placeholder:text-charcoal/40 focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          {activeFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 shrink-0 rounded-md px-3 text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
            >
              Clear Filters
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => onRefreshOrders?.()}
            className="btn-outline h-8 px-3 py-0 text-[10px]"
          >
            Try Again
          </button>
        </div>
      ) : null}

      {/* Orders table */}
      <section className="overflow-hidden rounded-sm border border-warmBorder bg-white shadow-sm">
        {loading && orders.length === 0 ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-12 animate-pulse rounded-sm bg-cream"
              />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-charcoal/55">
              No orders match these filters.
            </p>
            {activeFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-outline mt-4 h-9 px-4 py-0 text-[11px]"
              >
                Clear Filters
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-xs">
              <thead>
                <tr className="border-b border-warmBorder bg-cream/60 text-[10px] uppercase tracking-[0.14em] text-charcoal/50">
                  <th className="px-4 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Placed</th>
                  <th className="px-4 py-3 font-semibold">Items Summary</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Status Control</th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmBorder/70">
                {orders.map((order) => {
                  const orderId = getOrderId(order);
                  const items = Array.isArray(order.items) ? order.items : [];
                  const itemsSummary = items
                    .map((item) => `${item.name} ×${item.qty}`)
                    .join(", ");
                  const customerName =
                    order.deliveryAddress?.fullName ||
                    order.user?.name ||
                    "Customer";
                  const customerEmail = order.user?.email || "";
                  const paid = order.payment?.status === "paid";
                  const paymentStatus = order.payment?.status || "pending";
                  const busyNext = statusBusy[orderId];
                  const isBusy = busyNext !== undefined;
                  const expanded = expandedId === orderId;
                  const history = Array.isArray(order.statusHistory)
                    ? order.statusHistory
                    : [];
                  const address = order.deliveryAddress || {};
                  const payment = order.payment || {};
                  const detailsId = `order-details-${orderId}`;

                  return (
                    <Fragment key={orderId}>
                      <tr
                        className={`align-top transition-colors ${
                          expanded ? "bg-cream/40" : "hover:bg-cream/25"
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="font-semibold tabular-nums text-charcoal">
                            {order.orderNumber}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-charcoal">
                            {customerName}
                          </p>
                          {customerEmail ? (
                            <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-charcoal/45">
                              {customerEmail}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-sans tabular-nums text-charcoal/65">
                          {formatOrderDateTime(order.createdAt)}
                        </td>
                        <td className="max-w-[210px] px-4 py-3.5 text-charcoal/65">
                          <span
                            className="line-clamp-2"
                            title={itemsSummary}
                          >
                            {itemsSummary || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold tabular-nums text-charcoal">
                          {formatLKR(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <PaymentStatusBadge status={paymentStatus} />
                        </td>
                        <td className="px-4 py-3.5">
                          {paid ? (
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`order-status-${orderId}`}
                                className="sr-only"
                              >
                                Kitchen status for {order.orderNumber}
                              </label>
                              <select
                                id={`order-status-${orderId}`}
                                value={isBusy ? busyNext : order.status}
                                onChange={(event) =>
                                  handleStatusChange(order, event.target.value)
                                }
                                disabled={isBusy}
                                className="h-9 rounded-md border border-warmBorder bg-white px-2.5 text-xs text-charcoal focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/15 disabled:cursor-wait disabled:bg-cream disabled:text-charcoal/60"
                              >
                                {ORDER_STAGES.map((stage) => (
                                  <option key={stage} value={stage}>
                                    {stage}
                                  </option>
                                ))}
                              </select>
                              {isBusy ? (
                                <Loader2
                                  className="h-4 w-4 animate-spin text-terracotta"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                              ) : null}
                            </div>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warmBorder bg-cream px-2.5 py-1 text-[11px] font-medium text-charcoal/55"
                              title="Payment must be confirmed before the kitchen can start."
                            >
                              <Lock
                                className="h-3 w-3"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                              {paymentStatus === "pending"
                                ? "Awaiting payment"
                                : "Unpaid"}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId((prev) =>
                                prev === orderId ? null : orderId
                              )
                            }
                            aria-expanded={expanded}
                            aria-controls={detailsId}
                            className="inline-flex items-center gap-1 rounded-md border border-warmBorder bg-white px-2.5 py-1.5 text-[11px] font-semibold text-charcoal/70 transition-colors hover:border-charcoal hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
                          >
                            {expanded ? "Hide Details" : "Details"}
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                expanded ? "rotate-180" : ""
                              }`}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </button>
                        </td>
                      </tr>

                      {expanded ? (
                        <tr className="bg-cream/70">
                          <td
                            colSpan={8}
                            id={detailsId}
                            className="px-4 py-5 sm:px-5"
                          >
                            <div className="grid gap-5 lg:grid-cols-12">
                              {/* Items + totals */}
                              <div className="lg:col-span-6">
                                <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
                                  Order Items
                                </h3>
                                <ul className="mt-2 divide-y divide-warmBorder rounded-sm border border-warmBorder bg-white">
                                  {items.map((item, index) => (
                                    <li
                                      key={`${orderId}-item-${index}`}
                                      className="px-3 py-2.5"
                                    >
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-charcoal">
                                            {item.name}
                                            <span className="font-normal text-charcoal/50">
                                              {" "}
                                              · {item.size} · Qty {item.qty}
                                            </span>
                                          </p>
                                          {item.type === "custom" ? (
                                            <p className="mt-1 text-[11px] leading-relaxed text-charcoal/55">
                                              {formatCustomSummary(
                                                item.customSelection
                                              ) || "Custom build"}
                                            </p>
                                          ) : (
                                            <p className="mt-1 text-[11px] text-charcoal/45">
                                              Signature ·{" "}
                                              {formatLKR(item.unitPrice)} each
                                            </p>
                                          )}
                                        </div>
                                        <span className="shrink-0 text-xs font-semibold tabular-nums text-charcoal">
                                          {formatLKR(
                                            (item.unitPrice || 0) *
                                              (item.qty || 0)
                                          )}
                                        </span>
                                      </div>
                                    </li>
                                  ))}
                                </ul>

                                <dl className="mt-2.5 space-y-1 rounded-sm border border-warmBorder bg-white px-3 py-2.5 text-xs">
                                  <div className="flex justify-between text-charcoal/60">
                                    <dt>Subtotal</dt>
                                    <dd className="tabular-nums">
                                      {formatLKR(order.subtotal ?? 0)}
                                    </dd>
                                  </div>
                                  <div className="flex justify-between text-charcoal/60">
                                    <dt>Tax (5%)</dt>
                                    <dd className="tabular-nums">
                                      {formatLKR(order.tax ?? 0)}
                                    </dd>
                                  </div>
                                  <div className="flex justify-between text-charcoal/60">
                                    <dt>Delivery</dt>
                                    <dd className="tabular-nums">
                                      {(order.deliveryFee ?? 0) === 0
                                        ? "FREE"
                                        : formatLKR(order.deliveryFee)}
                                    </dd>
                                  </div>
                                  <div className="flex justify-between border-t border-warmBorder pt-1.5 font-semibold text-charcoal">
                                    <dt>Total</dt>
                                    <dd className="tabular-nums">
                                      {formatLKR(order.totalAmount ?? 0)}
                                    </dd>
                                  </div>
                                </dl>
                              </div>

                              {/* Address, payment, timeline */}
                              <div className="space-y-4 lg:col-span-6">
                                <div>
                                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
                                    Delivery Address
                                  </h3>
                                  <div className="mt-2 rounded-sm border border-warmBorder bg-white p-3 text-xs leading-relaxed text-charcoal/70">
                                    <p className="font-semibold text-charcoal">
                                      {address.fullName || customerName}
                                      <span className="font-normal text-charcoal/60">
                                        {address.phone
                                          ? ` · ${address.phone}`
                                          : ""}
                                      </span>
                                    </p>
                                    {customerEmail ? (
                                      <p className="break-all">
                                        {customerEmail}
                                      </p>
                                    ) : null}
                                    <p>
                                      {[address.street, address.city]
                                        .filter(Boolean)
                                        .join(", ")}
                                      {address.postalCode
                                        ? ` ${address.postalCode}`
                                        : ""}
                                    </p>
                                    {address.notes ? (
                                      <p className="mt-1">
                                        <span className="font-semibold text-charcoal/75">
                                          Note:
                                        </span>{" "}
                                        {address.notes}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                <div>
                                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
                                    Payment Details
                                  </h3>
                                  <dl className="mt-2 grid grid-cols-2 gap-2.5 rounded-sm border border-warmBorder bg-white p-3 text-xs">
                                    <div>
                                      <dt className="text-[10px] uppercase tracking-[0.12em] text-charcoal/45">
                                        Gateway
                                      </dt>
                                      <dd className="mt-0.5 font-medium text-charcoal">
                                        PayHere Sandbox
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] uppercase tracking-[0.12em] text-charcoal/45">
                                        Status
                                      </dt>
                                      <dd className="mt-1">
                                        <PaymentStatusBadge
                                          status={paymentStatus}
                                        />
                                      </dd>
                                    </div>
                                    <div className="min-w-0">
                                      <dt className="text-[10px] uppercase tracking-[0.12em] text-charcoal/45">
                                        Gateway Payment ID
                                      </dt>
                                      <dd className="mt-0.5 break-all font-mono text-[11px] text-charcoal/75">
                                        {payment.gatewayPaymentId || "—"}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] uppercase tracking-[0.12em] text-charcoal/45">
                                        Method
                                      </dt>
                                      <dd className="mt-0.5 font-medium text-charcoal">
                                        {payment.method || "—"}
                                      </dd>
                                    </div>
                                    <div className="col-span-2">
                                      <dt className="text-[10px] uppercase tracking-[0.12em] text-charcoal/45">
                                        Paid At
                                      </dt>
                                      <dd className="mt-0.5 font-sans tabular-nums text-charcoal/75">
                                        {payment.paidAt
                                          ? formatOrderDateTime(payment.paidAt)
                                          : "—"}
                                      </dd>
                                    </div>
                                  </dl>
                                </div>

                                <div>
                                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
                                    Status History
                                  </h3>
                                  {history.length > 0 ? (
                                    <ol className="ml-1 mt-2 space-y-0 border-l-2 border-warmBorder pl-4">
                                      {history.map((entry, index) => (
                                        <li
                                          key={`${orderId}-history-${index}`}
                                          className="relative pb-3 last:pb-0"
                                        >
                                          <span
                                            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-cream bg-terracotta"
                                            aria-hidden="true"
                                          />
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <AdminStatusBadge
                                              kind="stage"
                                              value={entry.status}
                                            />
                                            <span className="font-sans text-[11px] tabular-nums text-charcoal/55">
                                              {formatOrderDateTime(
                                                entry.updatedAt
                                              )}
                                            </span>
                                          </div>
                                        </li>
                                      ))}
                                    </ol>
                                  ) : (
                                    <p className="mt-2 text-xs text-charcoal/55">
                                      No status updates yet. Placed{" "}
                                      {formatOrderDateTime(order.createdAt)}.
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[11px] text-charcoal/45">
        Showing {orders.length} order{orders.length === 1 ? "" : "s"} · Status
        counts reflect all orders. Paid orders only can move through the kitchen
        pipeline.
      </p>
    </div>
  );
}
