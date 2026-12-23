import { useEffect, useId, useState } from "react";
import { ChevronDown, Clock, RotateCcw } from "lucide-react";
import { formatLKR } from "../utils/formatters.js";
import {
  formatCustomSummary,
  formatOrderDateTime,
  getOrderId,
} from "../utils/orderHelpers.js";
import PaymentStatusBadge from "./PaymentStatusBadge.jsx";
import OrderStatusStepper from "./OrderStatusStepper.jsx";

export default function OrderCard({
  order,
  highlighted = false,
  verifying = false,
  defaultExpanded = false,
  onReorder,
}) {
  const orderId = getOrderId(order);
  const payment = order?.payment || {};
  const paymentStatus = payment.status || "pending";
  const isPaid = paymentStatus === "paid";
  const items = Array.isArray(order?.items) ? order.items : [];
  const address = order?.deliveryAddress || {};
  const showStepper = isPaid || (paymentStatus === "pending" && verifying);

  const [expanded, setExpanded] = useState(
    Boolean(defaultExpanded || highlighted)
  );

  useEffect(() => {
    if (highlighted) {
      setExpanded(true);
    }
  }, [highlighted]);

  const rawId = useId();
  const detailsId = `order-details-${rawId.replace(/:/g, "")}`;

  return (
    <article
      className={`rounded-sm border bg-white p-5 shadow-sm sm:p-6 ${
        highlighted
          ? "border-terracotta ring-1 ring-terracotta/20"
          : "border-warmBorder"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-lg font-semibold text-charcoal">
              {order?.orderNumber || "Order"}
            </h2>
            <PaymentStatusBadge status={paymentStatus} verifying={verifying} />
            {isPaid ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warmBorder bg-white px-2.5 py-0.5 text-[11px] font-medium text-charcoal/70">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-basil"
                  aria-hidden="true"
                />
                {order?.status || "Order Received"}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-charcoal/55">
            <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            {formatOrderDateTime(order?.createdAt)}
          </p>
        </div>
        <p className="text-lg font-semibold text-charcoal">
          {formatLKR(order?.totalAmount)}
        </p>
      </div>

      {/* Live tracker */}
      {showStepper ? (
        <div className="mt-5 rounded-sm border border-warmBorder bg-cream/50 px-4 py-4">
          <OrderStatusStepper
            status={order?.status || "Order Received"}
            statusHistory={order?.statusHistory || []}
            paymentStatus={paymentStatus}
          />
        </div>
      ) : null}

      {/* Details toggle */}
      <div className="mt-4 flex justify-end border-t border-warmBorder pt-4">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-charcoal/65 transition-colors hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
        >
          {expanded ? "Hide Details" : "View Details"}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Expanded details */}
      {expanded ? (
        <div
          id={detailsId}
          className="mt-3 space-y-4 rounded-sm border border-warmBorder bg-cream/40 p-4"
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/55">
              Items
            </p>
            <ul className="mt-2 divide-y divide-warmBorder border-y border-warmBorder bg-white">
              {items.map((item, index) => {
                const summary =
                  item?.type === "custom"
                    ? formatCustomSummary(item.customSelection)
                    : "";
                const unitPrice = Number(item?.unitPrice) || 0;
                const qty = Number(item?.qty) || 0;

                return (
                  <li
                    key={`${orderId}-item-${index}`}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-charcoal">
                        {item?.name || "Pizza"}
                        <span className="font-normal text-charcoal/50">
                          {" "}
                          · {item?.size || "Medium"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-charcoal/55">
                        Qty {qty} × {formatLKR(unitPrice)}
                      </p>
                      {summary ? (
                        <p className="mt-1 text-xs leading-relaxed text-charcoal/55">
                          {summary}
                        </p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-sm font-medium text-charcoal">
                      {formatLKR(unitPrice * qty)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/55">
                Delivery Address
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-charcoal/70">
                {address.fullName || "—"}
                {address.phone ? ` · ${address.phone}` : ""}
                <br />
                {[address.street, address.city, address.postalCode]
                  .filter(Boolean)
                  .join(", ") || "—"}
                {address.notes ? (
                  <>
                    <br />
                    Note: {address.notes}
                  </>
                ) : null}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/55">
                Payment Details
              </p>
              <dl className="mt-1.5 space-y-1 text-xs leading-relaxed text-charcoal/65">
                <div className="flex justify-between gap-3">
                  <dt>Gateway</dt>
                  <dd className="text-charcoal/80">PayHere Sandbox</dd>
                </div>
                {payment.gatewayPaymentId ? (
                  <div className="flex justify-between gap-3">
                    <dt>Payment ID</dt>
                    <dd className="break-all text-right text-charcoal/80">
                      {payment.gatewayPaymentId}
                    </dd>
                  </div>
                ) : null}
                {payment.method ? (
                  <div className="flex justify-between gap-3">
                    <dt>Method</dt>
                    <dd className="text-charcoal/80">{payment.method}</dd>
                  </div>
                ) : null}
                {payment.paidAt ? (
                  <div className="flex justify-between gap-3">
                    <dt>Paid at</dt>
                    <dd className="text-right text-charcoal/80">
                      {formatOrderDateTime(payment.paidAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          </div>

          <dl className="space-y-1.5 border-t border-warmBorder pt-3 text-sm">
            <div className="flex justify-between text-charcoal/70">
              <dt>Subtotal</dt>
              <dd>{formatLKR(order?.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-charcoal/70">
              <dt>Tax (5%)</dt>
              <dd>{formatLKR(order?.tax)}</dd>
            </div>
            <div className="flex justify-between text-charcoal/70">
              <dt>Delivery</dt>
              <dd>
                {order?.deliveryFee === 0 ? (
                  <span className="font-semibold text-basil">FREE</span>
                ) : (
                  formatLKR(order?.deliveryFee)
                )}
              </dd>
            </div>
            <div className="flex justify-between border-t border-warmBorder pt-2 text-base font-semibold text-charcoal">
              <dt>Total</dt>
              <dd>{formatLKR(order?.totalAmount)}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {/* Footer action */}
      <div className="mt-4 flex flex-col gap-3 border-t border-warmBorder pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-relaxed text-charcoal/45">
          Live prices and stock are re-checked at checkout.
        </p>
        <button
          type="button"
          onClick={() => onReorder?.(order)}
          className="btn-outline h-9 shrink-0 px-4 py-0 text-[10px]"
        >
          <RotateCcw
            className="h-3.5 w-3.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Reorder Items
        </button>
      </div>
    </article>
  );
}
