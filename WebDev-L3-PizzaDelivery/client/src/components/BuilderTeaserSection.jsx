import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import OrderTracker from "./OrderTracker.jsx";

const STEPS = [
  { n: 1, label: "Base (5 options)" },
  { n: 2, label: "Sauce (5 options)" },
  { n: 3, label: "Cheese" },
  { n: 4, label: "Vegetables (Multi-select)" },
];

export default function BuilderTeaserSection() {
  return (
    <section
      id="builder"
      className="bg-cream py-20 lg:py-24 border-t border-warmBorder scroll-mt-20"
    >
      <div className="container-editorial">
        <div className="text-center">
          <h2 className="font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            Custom Pizza Builder
          </h2>
          <p className="mt-2 text-sm text-charcoal/60">
            Build your own pizza in four quick steps.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Left: steps */}
          <div className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm">
            <h3 className="font-serif text-lg font-semibold text-charcoal">
              4-Step Interactive Pizza Builder
            </h3>
            <ol className="mt-5 space-y-3">
              {STEPS.map((step) => (
                <li
                  key={step.n}
                  className="flex items-center gap-3 rounded-sm border border-warmBorder bg-cream/60 px-4 py-3"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-terracotta text-xs font-semibold text-white">
                    {step.n}
                  </span>
                  <span className="text-sm text-charcoal">{step.label}</span>
                  <Check
                    className="ml-auto h-4 w-4 text-basil"
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                </li>
              ))}
            </ol>
            <Link
              to="/build"
              className="btn-dark mt-6 h-11 w-full px-4 text-[11px]"
            >
              Open Custom Pizza Builder →
            </Link>
          </div>

          {/* Right: checkout/tracking teaser */}
          <div className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm">
            <h3 className="font-serif text-lg font-semibold text-charcoal">
              Order Summary &amp; Tracking
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-charcoal/75">
              <li className="flex items-center justify-between border-b border-warmBorder pb-3">
                <span>Free delivery over</span>
                <span className="font-semibold text-charcoal">Rs. 3,000</span>
              </li>
              <li className="flex items-center justify-between border-b border-warmBorder pb-3">
                <span>Secure checkout</span>
                <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal">
                  PayHere Sandbox
                </span>
              </li>
            </ul>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                Real-Time Tracker
              </p>
              <div className="mt-4">
                <OrderTracker status="In Kitchen" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
