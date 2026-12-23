import { useState } from "react";
import { Link } from "react-router-dom";
import { Bike, CheckCircle2, ChefHat, ShoppingBag } from "lucide-react";
import { useCart } from "../context/CartContext.jsx";
import { describeCartItem } from "../utils/cart.js";
import {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  TAX_RATE,
  formatLKR,
} from "../utils/formatters.js";
import CustomPizzaBuilder from "./CustomPizzaBuilder.jsx";

const SIZE_LABELS = { Small: '9"', Medium: '12"', Large: '15"' };

const TRACKER_STAGES = [
  { label: "Order Received", Icon: CheckCircle2 },
  { label: "In Kitchen", Icon: ChefHat },
  { label: "Sent to Delivery", Icon: Bike },
];

export default function BuilderSection() {
  const { items, pricingPreview } = useCart();
  const [builderState, setBuilderState] = useState(null);

  const hasCartItems = items.length > 0;
  const visibleItems = items.slice(0, 4);
  const extraCount = items.length - visibleItems.length;

  const previewSubtotal = builderState?.lineTotal || 0;
  const previewTax = Math.round(previewSubtotal * TAX_RATE);
  const previewDelivery =
    previewSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const previewTotal = previewSubtotal + previewTax + previewDelivery;

  const selectedVegetables = builderState?.vegetables || [];

  return (
    <section
      id="builder"
      className="bg-cream py-20 lg:py-24 border-t border-warmBorder scroll-mt-20"
    >
      <div className="container-editorial">
        <div className="text-center">
          <h2 className="font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            CUSTOM PIZZA BUILDER &amp; CHECKOUT
          </h2>
          <p className="mt-2 text-sm text-charcoal/60">
            Build Your Own Pizza, Secure PayHere Checkout &amp; Live Order
            Tracking
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: 4-step accordion builder */}
          <div className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm lg:col-span-7">
            <h3 className="font-serif text-lg font-semibold text-charcoal">
              4-Step Interactive Pizza Builder
            </h3>

            <div className="mt-4">
              <CustomPizzaBuilder
                variant="accordion"
                onSelectionChange={setBuilderState}
                showFooterActions={false}
              />
            </div>

            <div className="mt-5 flex flex-col gap-3 border-t border-warmBorder pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/45">
                  Your build
                </p>
                <p className="mt-0.5 text-sm font-semibold text-charcoal">
                  {builderState
                    ? `Custom ${builderState.size} ${SIZE_LABELS[builderState.size] || ""} • ${formatLKR(builderState.unitPrice)}`
                    : "Loading builder options..."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => builderState?.handleAddToCart()}
                disabled={!builderState?.isValid}
                className="btn-primary h-11 shrink-0 px-5 text-[11px]"
              >
                <ShoppingBag
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Add Custom Pizza to Order
              </button>
            </div>
          </div>

          {/* Right: checkout summary + tracker preview */}
          <div className="lg:col-span-5">
            <div className="space-y-5 rounded-sm border border-warmBorder bg-white p-6 shadow-sm">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-charcoal">
                    Order Summary &amp; PayHere Checkout
                  </h3>
                  <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-charcoal/60">
                    SANDBOX MODE
                  </span>
                </div>

                {hasCartItems ? (
                  <>
                    <ul className="mt-3 max-h-52 divide-y divide-warmBorder overflow-y-auto border-y border-warmBorder">
                      {visibleItems.map((item) => (
                        <li
                          key={item.lineId}
                          className="flex items-start justify-between gap-3 py-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-charcoal">
                              {item.name}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-charcoal/55">
                              {describeCartItem(item)}
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-semibold text-charcoal">
                            {formatLKR(item.unitPrice * item.qty)}
                          </p>
                        </li>
                      ))}
                    </ul>
                    {extraCount > 0 ? (
                      <p className="mt-2 text-xs text-charcoal/50">
                        +{extraCount} more {extraCount === 1 ? "item" : "items"}{" "}
                        in your cart
                      </p>
                    ) : null}

                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Subtotal</dt>
                        <dd>{formatLKR(pricingPreview.subtotal)}</dd>
                      </div>
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Tax (5%)</dt>
                        <dd>{formatLKR(pricingPreview.tax)}</dd>
                      </div>
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Delivery</dt>
                        <dd>
                          {pricingPreview.deliveryFee === 0 ? (
                            <span className="font-semibold text-basil">FREE</span>
                          ) : (
                            formatLKR(pricingPreview.deliveryFee)
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between border-t border-warmBorder pt-2 text-base font-semibold text-charcoal">
                        <dt>TOTAL</dt>
                        <dd>{formatLKR(pricingPreview.totalAmount)}</dd>
                      </div>
                    </dl>

                    <Link
                      to="/checkout"
                      className="btn-dark mt-4 h-11 w-full px-4 text-[11px]"
                    >
                      Pay {formatLKR(pricingPreview.totalAmount)} with PayHere
                      [SANDBOX]
                    </Link>
                  </>
                ) : (
                  <>
                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-3 text-charcoal/70">
                        <dt>Base</dt>
                        <dd className="text-right">
                          {builderState?.base?.name || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 text-charcoal/70">
                        <dt>Sauce</dt>
                        <dd className="text-right">
                          {builderState?.sauce?.name || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 text-charcoal/70">
                        <dt>Cheese</dt>
                        <dd className="text-right">
                          {builderState?.cheese?.name || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 text-charcoal/70">
                        <dt>Vegetables</dt>
                        <dd className="text-right">
                          {selectedVegetables.length > 0
                            ? selectedVegetables.map((v) => v.name).join(", ")
                            : "None selected"}
                        </dd>
                      </div>
                    </dl>

                    <dl className="mt-3 space-y-1.5 border-t border-warmBorder pt-3 text-sm">
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Subtotal</dt>
                        <dd>{formatLKR(previewSubtotal)}</dd>
                      </div>
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Tax (5%)</dt>
                        <dd>{formatLKR(previewTax)}</dd>
                      </div>
                      <div className="flex justify-between text-charcoal/70">
                        <dt>Delivery</dt>
                        <dd>
                          {previewDelivery === 0 ? (
                            <span className="font-semibold text-basil">FREE</span>
                          ) : (
                            formatLKR(previewDelivery)
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between border-t border-warmBorder pt-2 text-base font-semibold text-charcoal">
                        <dt>Estimated Total</dt>
                        <dd>{formatLKR(previewTotal)}</dd>
                      </div>
                    </dl>

                    <p className="mt-2 text-[11px] text-charcoal/50">
                      Free delivery over {formatLKR(FREE_DELIVERY_THRESHOLD)}
                    </p>

                    <button
                      type="button"
                      onClick={() => builderState?.handleAddAndCheckout()}
                      disabled={!builderState?.isValid}
                      className="btn-primary mt-4 h-11 w-full px-4 text-[11px]"
                    >
                      Add &amp; Proceed to Checkout
                    </button>
                  </>
                )}

                <p className="mt-3 text-center text-[11px] leading-relaxed text-charcoal/50">
                  Secure card test checkout powered by PayHere Sandbox (LKR)
                </p>
              </div>

              <div className="border-t border-warmBorder pt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal/60">
                  REAL-TIME ORDER TRACKER
                </p>

                <ol className="mt-4 grid grid-cols-3 gap-2">
                  {TRACKER_STAGES.map(({ label, Icon }, index) => (
                    <li
                      key={label}
                      className="relative flex flex-col items-center text-center"
                    >
                      {index < TRACKER_STAGES.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-4 h-px w-full bg-warmBorder"
                        />
                      ) : null}
                      <span
                        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border ${
                          index === 0
                            ? "border-terracotta bg-terracotta text-white"
                            : "border-warmBorder bg-white text-charcoal/45"
                        }`}
                      >
                        <Icon
                          className="h-4 w-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-1.5 text-[10px] font-semibold uppercase leading-tight tracking-[0.08em] text-charcoal/60">
                        {label}
                      </span>
                    </li>
                  ))}
                </ol>

                <p className="mt-3 text-[11px] leading-relaxed text-charcoal/50">
                  Updates live via Socket.io once your order is confirmed.
                </p>
                <Link
                  to="/orders"
                  className="mt-2 inline-flex text-xs font-semibold text-terracotta transition-colors hover:text-terracottaDark"
                >
                  Track my orders →
                </Link>
              </div>
            </div>

            <Link
              to="/build"
              className="mt-4 inline-flex text-xs font-semibold text-terracotta transition-colors hover:text-terracottaDark"
            >
              Want more space to customize? Open Full Pizza Builder →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
