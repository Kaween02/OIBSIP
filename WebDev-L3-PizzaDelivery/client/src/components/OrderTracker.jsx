import { Check } from "lucide-react";
import { ORDER_STATUS_STEPS, getOrderStepIndex } from "../utils/orders.js";

export default function OrderTracker({ status = "Order Received" }) {
  const activeIndex = getOrderStepIndex(status);

  return (
    <ol
      className="grid w-full grid-cols-3 items-start"
      aria-label="Order progress"
    >
      {ORDER_STATUS_STEPS.map((step, index) => {
        const reached = index <= activeIndex;
        const current = index === activeIndex;
        const isLast = index === ORDER_STATUS_STEPS.length - 1;

        return (
          <li
            key={step}
            className="relative flex flex-col items-center text-center"
            aria-current={current ? "step" : undefined}
          >
            {!isLast ? (
              <span
                aria-hidden="true"
                className={`absolute left-1/2 top-[7px] h-[2px] w-full ${
                  index < activeIndex ? "bg-terracotta" : "bg-warmBorder"
                }`}
              />
            ) : null}
            <span
              className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                reached
                  ? "border-terracotta bg-terracotta text-white"
                  : "border-warmBorder bg-white"
              }`}
            >
              {reached ? (
                <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              ) : null}
            </span>
            <span
              className={`mt-2 px-1 text-[10px] font-semibold uppercase leading-tight tracking-[0.12em] ${
                current
                  ? "text-charcoal"
                  : index < activeIndex
                    ? "text-charcoal/55"
                    : "text-charcoal/35"
              }`}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
