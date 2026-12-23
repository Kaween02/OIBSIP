import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  RotateCcw,
  ShoppingBag,
} from "lucide-react";
import { useCart } from "../context/CartContext.jsx";
import { useInventoryOptions } from "../hooks/useInventoryOptions.js";
import { SIZE_MULTIPLIERS, formatLKR } from "../utils/formatters.js";

const MAX_VEGETABLES = 8;
const MAX_QTY = 20;

const STEPS = [
  { id: 1, key: "base", title: "Pizza Base", hint: "Choose one" },
  { id: 2, key: "sauce", title: "Sauce", hint: "Choose one" },
  { id: 3, key: "cheese", title: "Cheese Type", hint: "Choose one" },
  { id: 4, key: "vegetables", title: "Vegetables", hint: "Optional · choose up to 8" },
];

function firstInStockId(list = []) {
  return list.find((item) => item.inStock)?.id || "";
}

function OptionCard({ option, selected, disabled, multi = false, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      className={`flex w-full items-start gap-3 rounded-sm border p-3.5 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
        selected
          ? "border-terracotta bg-terracotta/[0.06] ring-1 ring-terracotta"
          : "border-warmBorder bg-white hover:border-charcoal/40"
      } ${
        disabled ? "cursor-not-allowed opacity-45 hover:border-warmBorder" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
          multi ? "rounded-[3px]" : "rounded-full"
        } ${
          selected
            ? "border-terracotta bg-terracotta text-white"
            : "border-charcoal/25 bg-white"
        }`}
      >
        {selected ? (
          multi ? (
            <Check className="h-3 w-3" strokeWidth={3} />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          )
        ) : null}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-medium text-charcoal">
            {option.name}
          </span>
          {!option.inStock ? (
            <span className="rounded-full border border-terracotta/30 bg-terracotta/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-terracotta">
              Out of Stock
            </span>
          ) : null}
        </span>
        {option.description ? (
          <span className="mt-1 block text-xs leading-relaxed text-charcoal/55">
            {option.description}
          </span>
        ) : null}
        <span className="mt-1.5 block text-xs font-semibold text-charcoal/75">
          {formatLKR(option.price)}
        </span>
      </span>
    </button>
  );
}

export default function CustomPizzaBuilder({
  variant = "accordion",
  onSelectionChange,
  showFooterActions = true,
}) {
  const navigate = useNavigate();
  const { addCustomPizza, openCart } = useCart();
  const { options, loading, error, refetch } = useInventoryOptions();

  const isFull = variant === "full";

  const [size, setSize] = useState("Medium");
  const [qty, setQtyState] = useState(1);
  const [baseId, setBaseId] = useState("");
  const [sauceId, setSauceId] = useState("");
  const [cheeseId, setCheeseId] = useState("");
  const [vegetableIds, setVegetableIds] = useState([]);
  const [activeStep, setActiveStep] = useState(1);

  const setQty = useCallback((value) => {
    setQtyState((prev) => {
      const raw = typeof value === "function" ? value(prev) : value;
      const numeric = Math.trunc(Number(raw));
      if (!Number.isFinite(numeric)) {
        return prev;
      }
      return Math.min(MAX_QTY, Math.max(1, numeric));
    });
  }, []);

  // Keep selections valid whenever fresh options arrive.
  useEffect(() => {
    if (loading) {
      return;
    }

    const reconcileSingle = (list, setter) => {
      setter((prev) => {
        const current = list.find((item) => item.id === prev);
        if (current && current.inStock) {
          return prev;
        }
        return firstInStockId(list);
      });
    };

    reconcileSingle(options.bases, setBaseId);
    reconcileSingle(options.sauces, setSauceId);
    reconcileSingle(options.cheeses, setCheeseId);

    const availableVegetableIds = new Set(
      options.vegetables.filter((item) => item.inStock).map((item) => item.id)
    );
    setVegetableIds((prev) => {
      const next = prev
        .filter((id) => availableVegetableIds.has(id))
        .slice(0, MAX_VEGETABLES);
      if (next.length === prev.length && next.every((id, i) => id === prev[i])) {
        return prev;
      }
      return next;
    });
  }, [options, loading]);

  const base = useMemo(
    () => options.bases.find((item) => item.id === baseId) || null,
    [options.bases, baseId]
  );
  const sauce = useMemo(
    () => options.sauces.find((item) => item.id === sauceId) || null,
    [options.sauces, sauceId]
  );
  const cheese = useMemo(
    () => options.cheeses.find((item) => item.id === cheeseId) || null,
    [options.cheeses, cheeseId]
  );
  const vegetables = useMemo(
    () =>
      options.vegetables.filter((item) => vegetableIds.includes(item.id)),
    [options.vegetables, vegetableIds]
  );

  const rawUnitPrice =
    (base?.price || 0) +
    (sauce?.price || 0) +
    (cheese?.price || 0) +
    vegetables.reduce((sum, item) => sum + item.price, 0);
  const unitPrice = Math.round(
    rawUnitPrice * (SIZE_MULTIPLIERS[size] ?? 1)
  );
  const lineTotal = unitPrice * qty;

  const missingRequired = useMemo(() => {
    if (loading || error) {
      return [];
    }
    const missing = [];
    if (!options.bases.some((item) => item.inStock)) missing.push("bases");
    if (!options.sauces.some((item) => item.inStock)) missing.push("sauces");
    if (!options.cheeses.some((item) => item.inStock)) missing.push("cheeses");
    return missing;
  }, [options, loading, error]);

  const isValid = Boolean(
    !loading &&
      !error &&
      missingRequired.length === 0 &&
      base &&
      base.inStock &&
      sauce &&
      sauce.inStock &&
      cheese &&
      cheese.inStock &&
      vegetables.length <= MAX_VEGETABLES &&
      vegetables.every((item) => item.inStock)
  );

  const reset = useCallback(() => {
    setSize("Medium");
    setQtyState(1);
    setBaseId(firstInStockId(options.bases));
    setSauceId(firstInStockId(options.sauces));
    setCheeseId(firstInStockId(options.cheeses));
    setVegetableIds([]);
    setActiveStep(1);
  }, [options]);

  const addCurrentToCart = useCallback(() => {
    if (!isValid || !base || !sauce || !cheese) {
      toast.error("Choose a base, sauce, and cheese first.");
      return false;
    }

    addCustomPizza({
      customSelection: {
        baseId: base.id,
        sauceId: sauce.id,
        cheeseId: cheese.id,
        vegetableIds: vegetables.map((v) => v.id),
      },
      labels: {
        baseName: base.name,
        sauceName: sauce.name,
        cheeseName: cheese.name,
        vegetableNames: vegetables.map((v) => v.name),
      },
      size,
      unitPrice,
      qty,
    });

    return true;
  }, [isValid, base, sauce, cheese, vegetables, size, unitPrice, qty, addCustomPizza]);

  const handleAddToCart = useCallback(() => {
    if (!addCurrentToCart()) {
      return;
    }
    toast.success("Custom pizza added to your order");
    openCart();
  }, [addCurrentToCart, openCart]);

  const handleAddAndCheckout = useCallback(() => {
    if (!addCurrentToCart()) {
      return;
    }
    toast.success("Custom pizza added to your order");
    navigate("/checkout");
  }, [addCurrentToCart, navigate]);

  // Share live state with parent summary panels.
  useEffect(() => {
    if (typeof onSelectionChange !== "function") {
      return;
    }
    onSelectionChange({
      size,
      qty,
      base,
      sauce,
      cheese,
      vegetables,
      rawUnitPrice,
      unitPrice,
      lineTotal,
      isValid,
      reset,
      handleAddToCart,
      handleAddAndCheckout,
      setSize,
      setQty,
    });
  }, [
    onSelectionChange,
    size,
    qty,
    base,
    sauce,
    cheese,
    vegetables,
    rawUnitPrice,
    unitPrice,
    lineTotal,
    isValid,
    reset,
    handleAddToCart,
    handleAddAndCheckout,
    setQty,
  ]);

  const selectSingle = (list, setter) => (id) => {
    const item = list.find((entry) => entry.id === id);
    if (!item || !item.inStock) {
      return;
    }
    setter(item.id);
  };

  const toggleVegetable = (id) => {
    const item = options.vegetables.find((entry) => entry.id === id);
    if (!item || !item.inStock) {
      return;
    }

    setVegetableIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((entry) => entry !== id);
      }
      if (prev.length >= MAX_VEGETABLES) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const gridClass = () =>
    isFull
      ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      : "grid gap-2.5";

  const renderStepContent = (stepKey) => {
    if (stepKey === "base") {
      return (
        <div className={gridClass()}>
          {options.bases.map((option) => (
            <OptionCard
              key={option.id}
              option={option}
              selected={baseId === option.id}
              disabled={!option.inStock}
              onSelect={() => selectSingle(options.bases, setBaseId)(option.id)}
            />
          ))}
        </div>
      );
    }

    if (stepKey === "sauce") {
      return (
        <div className={gridClass()}>
          {options.sauces.map((option) => (
            <OptionCard
              key={option.id}
              option={option}
              selected={sauceId === option.id}
              disabled={!option.inStock}
              onSelect={() => selectSingle(options.sauces, setSauceId)(option.id)}
            />
          ))}
        </div>
      );
    }

    if (stepKey === "cheese") {
      return (
        <div className={gridClass()}>
          {options.cheeses.map((option) => (
            <OptionCard
              key={option.id}
              option={option}
              selected={cheeseId === option.id}
              disabled={!option.inStock}
              onSelect={() => selectSingle(options.cheeses, setCheeseId)(option.id)}
            />
          ))}
        </div>
      );
    }

    const atLimit = vegetableIds.length >= MAX_VEGETABLES;

    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal/65">
            {vegetableIds.length} / {MAX_VEGETABLES} selected
          </span>
          {atLimit ? (
            <span className="text-[11px] text-charcoal/50">
              Maximum {MAX_VEGETABLES} toppings per custom pizza
            </span>
          ) : null}
        </div>
        <div className={gridClass()}>
          {options.vegetables.map((option) => {
            const selected = vegetableIds.includes(option.id);
            return (
              <OptionCard
                key={option.id}
                option={option}
                multi
                selected={selected}
                disabled={!option.inStock || (!selected && atLimit)}
                onSelect={() => toggleVegetable(option.id)}
              />
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-charcoal/50">
          Optional. Add up to {MAX_VEGETABLES} unique toppings.
        </p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading builder options">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-sm border border-warmBorder bg-cream"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-6 text-center"
      >
        <p className="text-sm text-terracotta">{error}</p>
        <button
          type="button"
          onClick={refetch}
          className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
        >
          Retry
        </button>
      </div>
    );
  }

  const stepSummary = (stepKey) => {
    if (stepKey === "base") return base ? base.name : "Choose one";
    if (stepKey === "sauce") return sauce ? sauce.name : "Choose one";
    if (stepKey === "cheese") return cheese ? cheese.name : "Choose one";
    return `${vegetableIds.length} / ${MAX_VEGETABLES} selected`;
  };

  return (
    <div>
      {missingRequired.length > 0 ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
        >
          No {missingRequired.join(", ")} in stock right now. The custom pizza
          cannot be added until all required options are available.
        </div>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal/50">
          {isFull ? "Choose your options" : "Build your pizza"}
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-charcoal/50 transition-colors hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Reset Choices
        </button>
      </div>

      {isFull ? (
        <div className="space-y-5">
          {STEPS.map((step) => (
            <section
              key={step.id}
              id={`builder-step-${step.id}`}
              className="scroll-mt-28 rounded-sm border border-warmBorder bg-white p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-serif text-lg font-semibold text-charcoal">
                  <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-terracotta font-sans text-[11px] font-semibold text-white align-middle">
                    {step.id}
                  </span>
                  {step.title}
                </h3>
                <span className="text-xs text-charcoal/50">{step.hint}</span>
              </div>
              <div className="mt-4">{renderStepContent(step.key)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-warmBorder rounded-sm border border-warmBorder bg-white">
          {STEPS.map((step) => {
            const open = activeStep === step.id;
            const panelId = `builder-accordion-panel-${step.id}`;
            const headerId = `builder-accordion-header-${step.id}`;

            return (
              <div key={step.id}>
                <h4 className="m-0">
                  <button
                    type="button"
                    id={headerId}
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setActiveStep(open ? 0 : step.id)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-cream/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta/40"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        open
                          ? "bg-terracotta text-white"
                          : "bg-cream text-charcoal/70"
                      }`}
                    >
                      {step.id}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-base font-semibold text-charcoal">
                        {step.title}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-charcoal/50">
                        {stepSummary(step.key)}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-charcoal/40 transition-transform duration-200 ${
                        open ? "rotate-180" : ""
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </h4>

                {open ? (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={headerId}
                    className="px-4 pb-4"
                  >
                    {renderStepContent(step.key)}

                    <div className="mt-4 flex items-center justify-between border-t border-warmBorder pt-3">
                      <button
                        type="button"
                        onClick={() => setActiveStep((prev) => Math.max(1, prev - 1))}
                        disabled={step.id === 1}
                        className="btn-outline h-9 px-3 py-0 text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveStep((prev) => Math.min(STEPS.length, prev + 1))}
                        disabled={step.id === STEPS.length}
                        className="btn-dark h-9 px-3 py-0 text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next Step
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {showFooterActions ? (
        <div className="mt-5 flex flex-col gap-2 border-t border-warmBorder pt-4 sm:flex-row">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!isValid}
            className="btn-primary h-11 flex-1 px-4 text-[11px]"
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Add Custom Pizza to Cart
          </button>
          <button
            type="button"
            onClick={handleAddAndCheckout}
            disabled={!isValid}
            className="btn-dark h-11 flex-1 px-4 text-[11px]"
          >
            Add &amp; Checkout
          </button>
        </div>
      ) : null}
    </div>
  );
}
