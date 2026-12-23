import { Bike, CheckCircle2, ChefHat } from "lucide-react";
import {
  formatOrderDateTime,
  getStageIndex,
} from "../utils/orderHelpers.js";

const STAGES = [
  { label: "Order Received", Icon: CheckCircle2 },
  { label: "In Kitchen", Icon: ChefHat },
  { label: "Sent to Delivery", Icon: Bike },
];

export default function OrderStatusStepper({
  status = "Order Received",
  statusHistory = [],
  paymentStatus = "paid",
  compact = false,
}) {
  const activeIndex = getStageIndex(status);
  const isPaid = paymentStatus === "paid";
  const history = Array.isArray(statusHistory) ? statusHistory : [];

  return (
    <div>
      <ol
        className={`grid w-full grid-cols-1 sm:grid-cols-3 ${
          compact ? "gap-3 sm:gap-2" : "gap-4 sm:gap-3"
        }`}
        aria-label="Order progress"
      >
        {STAGES.map((stage, index) => {
          const reached = isPaid && index <= activeIndex;
          const active = isPaid && index === activeIndex;
          const complete = isPaid && index < activeIndex;
          const isLast = index === STAGES.length - 1;
          const Icon = stage.Icon;

          const historyEntry = reached
            ? history.find((entry) => entry?.status === stage.label)
            : null;

          const iconBox = compact ? "h-7 w-7" : "h-8 w-8";
          const iconSize = compact ? "h-3.5 w-3.5" : "h-4 w-4";
          const iconTone = active
            ? "border-terracotta bg-terracotta text-white ring-4 ring-terracotta/15"
            : complete
              ? "border-basil bg-basil text-white"
              : isPaid
                ? "border-warmBorder bg-white text-charcoal/35"
                : "border-warmBorder bg-cream text-charcoal/30";

          const labelTone = active
            ? "text-charcoal"
            : complete
              ? "text-charcoal/75"
              : isPaid
                ? "text-charcoal/40"
                : "text-charcoal/35";

          const connectorTone =
            isPaid && index < activeIndex ? "bg-basil" : "bg-warmBorder";

          const verticalLineOffset = compact
            ? "left-[13px] top-7"
            : "left-[15px] top-8";
          const horizontalLineOffset = compact ? "top-[13px]" : "top-[15px]";

          return (
            <li
              key={stage.label}
              aria-current={active ? "step" : undefined}
              className={`relative flex items-start gap-3 sm:flex-col sm:items-center sm:gap-0 sm:text-center ${
                isLast ? "" : compact ? "pb-4 sm:pb-0" : "pb-5 sm:pb-0"
              }`}
            >
              {!isLast ? (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 w-[2px] sm:hidden ${verticalLineOffset} ${connectorTone}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 hidden h-[2px] w-full sm:block ${horizontalLineOffset} ${connectorTone}`}
                  />
                </>
              ) : null}

              <span
                className={`relative z-10 flex shrink-0 items-center justify-center rounded-full border transition-colors ${iconBox} ${iconTone}`}
              >
                <Icon
                  className={iconSize}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>

              <div className="min-w-0 sm:mt-2">
                <p
                  className={`text-[11px] font-semibold uppercase leading-tight tracking-[0.12em] ${labelTone}`}
                >
                  {stage.label}
                </p>
                {historyEntry?.updatedAt ? (
                  <p className="mt-0.5 text-[10px] leading-snug text-charcoal/45">
                    {formatOrderDateTime(historyEntry.updatedAt)}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {!isPaid ? (
        <p className="mt-3 text-[11px] leading-relaxed text-charcoal/50">
          Kitchen tracking starts once PayHere confirms payment.
        </p>
      ) : null}
    </div>
  );
}
