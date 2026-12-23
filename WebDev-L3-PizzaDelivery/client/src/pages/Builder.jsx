import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Minus, Plus, RotateCcw, ShoppingBag } from "lucide-react";
import CustomPizzaBuilder from "../components/CustomPizzaBuilder.jsx";
import {
  FREE_DELIVERY_THRESHOLD,
  SIZE_MULTIPLIERS,
  formatLKR,
} from "../utils/formatters.js";

const MAX_QTY = 20;

const STEP_LINKS = [
  { id: 1, label: "1. Base", key: "base" },
  { id: 2, label: "2. Sauce", key: "sauce" },
  { id: 3, label: "3. Cheese", key: "cheese" },
  { id: 4, label: "4. Vegetables", key: "vegetables" },
];

const SIZE_OPTIONS = [
  { value: "Small", sizeLabel: '9"', multiplier: "× 0.85" },
  { value: "Medium", sizeLabel: '12"', multiplier: "× 1" },
  { value: "Large", sizeLabel: '15"', multiplier: "× 1.25" },
];

function BreakdownRow({ label, item }) {
  return (
    <li className="flex items-start justify-between gap-3">
      <span className="text-charcoal/60">{label}</span>
      {item ? (
        <span className="flex items-baseline gap-2 text-right">
          <span className="text-charcoal">{item.name}</span>
          <span className="shrink-0 text-xs text-charcoal/55">
            {formatLKR(item.price)}
          </span>
        </span>
      ) : (
        <span className="text-charcoal/40">None selected</span>
      )}
    </li>
  );
}

export default function BuilderPage() {
  const [builderState, setBuilderState] = useState(null);

  const size = builderState?.size || "Medium";
  const qty = builderState?.qty || 1;
  const vegetables = builderState?.vegetables || [];
  const showMultiplier = size === "Small" || size === "Large";

  const isStepDone = (key) => {
    if (!builderState) {
      return false;
    }
    if (key === "base") return Boolean(builderState.base);
    if (key === "sauce") return Boolean(builderState.sauce);
    if (key === "cheese") return Boolean(builderState.cheese);
    return vegetables.length > 0;
  };

  const jumpToStep = (id) => {
    const target = document.getElementById(`builder-step-${id}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal/55 transition-colors hover:text-terracotta"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Back to Menu
          </Link>

          <p className="eyebrow mt-5">CUSTOMIZE</p>
          <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
            Build Your Custom Wood-Fired Pizza
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">
            Choose a base, sauce, cheese, and up to eight vegetables. Prices
            update live in LKR, and every option reflects live kitchen stock.
          </p>
        </div>
      </section>

      <section className="bg-cream">
        <div className="container-editorial py-8 sm:py-10">
          {/* 4-step progress strip */}
          <nav
            aria-label="Builder steps"
            className="rounded-sm border border-warmBorder bg-white px-4 py-3 shadow-sm"
          >
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
              {STEP_LINKS.map((step, index) => {
                const done = isStepDone(step.key);
                return (
                  <li key={step.id} className="flex items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => jumpToStep(step.id)}
                      className="group inline-flex items-center gap-2 rounded-full px-1 py-1 text-xs font-semibold text-charcoal/75 transition-colors hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors ${
                          done
                            ? "border-basil bg-basil text-white"
                            : "border-warmBorder bg-cream text-charcoal/60 group-hover:border-terracotta"
                        }`}
                      >
                        {done ? (
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                        ) : (
                          step.id
                        )}
                      </span>
                      {step.label}
                    </button>
                    {index < STEP_LINKS.length - 1 ? (
                      <span aria-hidden="true" className="text-charcoal/25">
                        •
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left: full builder */}
            <div className="lg:col-span-8">
              <CustomPizzaBuilder
                variant="full"
                onSelectionChange={setBuilderState}
                showFooterActions={false}
              />
            </div>

            {/* Right: Your Creation receipt */}
            <aside className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm lg:sticky lg:top-28 lg:col-span-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                    Live Summary
                  </p>
                  <h2 className="mt-1 font-serif text-xl font-semibold text-charcoal">
                    Your Creation
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => builderState?.reset?.()}
                  disabled={!builderState}
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-charcoal/50 transition-colors hover:text-terracotta disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Reset Selections
                </button>
              </div>

              {/* Size selector */}
              <div className="mt-5">
                <p className="field-label">Size</p>
                <div
                  className="grid grid-cols-3 gap-1.5"
                  role="group"
                  aria-label="Choose pizza size"
                >
                  {SIZE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => builderState?.setSize?.(option.value)}
                      disabled={!builderState}
                      aria-pressed={size === option.value}
                      className={`rounded-md border px-2 py-2 text-center transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50 ${
                        size === option.value
                          ? "border-terracotta bg-terracotta/10 text-terracotta"
                          : "border-warmBorder bg-white text-charcoal/60 hover:border-charcoal/40 hover:text-charcoal"
                      }`}
                    >
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.1em]">
                        {option.value}
                      </span>
                      <span className="mt-0.5 block text-[10px] opacity-70">
                        {option.sizeLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Itemized breakdown */}
              <ul className="mt-5 space-y-2 border-t border-warmBorder pt-4 text-sm">
                <BreakdownRow label="Base" item={builderState?.base} />
                <BreakdownRow label="Sauce" item={builderState?.sauce} />
                <BreakdownRow label="Cheese" item={builderState?.cheese} />
                <li>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-charcoal/60">Vegetables</span>
                    {vegetables.length === 0 ? (
                      <span className="text-charcoal/40">None selected</span>
                    ) : (
                      <span className="text-xs text-charcoal/55">
                        {vegetables.length} of 8
                      </span>
                    )}
                  </div>
                  {vegetables.length > 0 ? (
                    <ul className="mt-1.5 space-y-1 pl-3 text-xs text-charcoal/70">
                      {vegetables.map((veg) => (
                        <li key={veg.id} className="flex justify-between gap-2">
                          <span>{veg.name}</span>
                          <span className="text-charcoal/55">
                            {formatLKR(veg.price)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              </ul>

              <dl className="mt-4 space-y-1.5 border-t border-warmBorder pt-3 text-sm">
                <div className="flex justify-between text-charcoal/70">
                  <dt>Unit Price</dt>
                  <dd>{formatLKR(builderState?.unitPrice || 0)}</dd>
                </div>
                {showMultiplier ? (
                  <div className="flex justify-between text-charcoal/70">
                    <dt>Size Multiplier</dt>
                    <dd>
                      {size === "Small"
                        ? `× ${SIZE_MULTIPLIERS.Small}`
                        : `× ${SIZE_MULTIPLIERS.Large}`}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {/* Quantity stepper */}
              <div className="mt-4 flex items-center justify-between border-t border-warmBorder pt-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal/65">
                  Quantity
                </span>
                <div className="flex items-center rounded-md border border-warmBorder">
                  <button
                    type="button"
                    onClick={() =>
                      builderState?.setQty?.((prev) => Math.max(1, prev - 1))
                    }
                    disabled={!builderState || qty <= 1}
                    className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <span className="w-8 text-center text-sm font-medium text-charcoal">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      builderState?.setQty?.((prev) => Math.min(MAX_QTY, prev + 1))
                    }
                    disabled={!builderState || qty >= MAX_QTY}
                    className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Line total */}
              <div className="mt-4 flex items-baseline justify-between border-t border-warmBorder pt-4">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                  Line Total
                </span>
                <span className="text-2xl font-semibold text-charcoal">
                  {formatLKR(builderState?.lineTotal || 0)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => builderState?.handleAddToCart?.()}
                disabled={!builderState?.isValid}
                className="btn-primary mt-4 h-11 w-full px-4 text-[11px]"
              >
                <ShoppingBag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Add Custom Pizza to Cart
              </button>
              <button
                type="button"
                onClick={() => builderState?.handleAddAndCheckout?.()}
                disabled={!builderState?.isValid}
                className="btn-dark mt-2 h-11 w-full px-4 text-[11px]"
              >
                Add &amp; Checkout
              </button>

              <p className="mt-3 text-center text-[11px] leading-relaxed text-charcoal/50">
                Free delivery on orders over {formatLKR(FREE_DELIVERY_THRESHOLD)}
              </p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
