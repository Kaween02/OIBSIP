import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Minus, Plus, RotateCcw, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useCart } from "../context/CartContext.jsx";
import {
  SIZE_MULTIPLIERS,
  formatLKR,
  getApiErrorMessage,
} from "../utils/formatters.js";

const SIZES = ["Small", "Medium", "Large"];
const MAX_VEGETABLES = 8;

function StepSection({ step, title, hint, children }) {
  return (
    <section className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal">
          <span className="mr-2 font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta">
            Step {step}
          </span>
          {title}
        </h2>
        {hint ? <span className="text-xs text-charcoal/50">{hint}</span> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function OptionButton({ option, selected, disabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-3 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
        selected
          ? "border-terracotta bg-terracotta/5"
          : "border-warmBorder bg-white hover:border-charcoal/40"
      } ${disabled ? "cursor-not-allowed opacity-45" : ""}`}
    >
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="text-sm font-medium text-charcoal">
            {option.name}
          </span>
          {selected ? (
            <Check className="h-3.5 w-3.5 text-terracotta" strokeWidth={2.5} aria-hidden="true" />
          ) : null}
        </span>
        {option.description ? (
          <span className="mt-0.5 line-clamp-1 block text-xs text-charcoal/55">
            {option.description}
          </span>
        ) : null}
        {!option.inStock ? (
          <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta">
            Unavailable
          </span>
        ) : null}
      </span>
      <span className="shrink-0 text-xs font-semibold text-charcoal/70">
        {formatLKR(option.price)}
      </span>
    </button>
  );
}

export default function BuildPage() {
  const navigate = useNavigate();
  const { addCustomPizza } = useCart();

  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [size, setSize] = useState("Medium");
  const [qty, setQty] = useState(1);
  const [baseId, setBaseId] = useState("");
  const [sauceId, setSauceId] = useState("");
  const [cheeseId, setCheeseId] = useState("");
  const [vegetableIds, setVegetableIds] = useState([]);

  const loadOptions = () => {
    setLoading(true);
    setError("");

    api
      .get("/inventory/options")
      .then(({ data }) => {
        setOptions(data || null);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, "Could not load the builder options."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOptions();
  }, []);

  const pickDefault = (list = []) =>
    list.find((item) => item.inStock) || list[0] || null;

  // Pick sensible defaults when the options arrive.
  useEffect(() => {
    if (!options) {
      return;
    }
    setBaseId((prev) => prev || pickDefault(options.bases)?.id || "");
    setSauceId((prev) => prev || pickDefault(options.sauces)?.id || "");
    setCheeseId((prev) => prev || pickDefault(options.cheeses)?.id || "");
    setVegetableIds((prev) =>
      prev.length > 0
        ? prev
        : (options.vegetables || [])
            .filter((item) => item.inStock)
            .slice(0, 4)
            .map((item) => item.id)
    );
  }, [options]);

  const findSelected = (list, id) =>
    (list || []).find((item) => item.id === id) || null;

  const base = findSelected(options?.bases, baseId);
  const sauce = findSelected(options?.sauces, sauceId);
  const cheese = findSelected(options?.cheeses, cheeseId);
  const selectedVegetables = useMemo(
    () =>
      (options?.vegetables || []).filter((item) =>
        vegetableIds.includes(item.id)
      ),
    [options, vegetableIds]
  );

  const rawPrice =
    (base?.price || 0) +
    (sauce?.price || 0) +
    (cheese?.price || 0) +
    selectedVegetables.reduce((sum, item) => sum + item.price, 0);
  const unitPrice = Math.round(rawPrice * SIZE_MULTIPLIERS[size]);
  const totalPrice = unitPrice * qty;

  const canAdd = Boolean(
    base &&
      sauce &&
      cheese &&
      base.inStock &&
      sauce.inStock &&
      cheese.inStock
  );

  const toggleVegetable = (id, inStock) => {
    if (!inStock) {
      return;
    }
    setVegetableIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_VEGETABLES) {
        toast.error(`Choose at most ${MAX_VEGETABLES} vegetables.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleAddToCart = () => {
    if (!canAdd) {
      toast.error("Choose a base, sauce, and cheese first.");
      return;
    }
    addCustomPizza({
      customSelection: { baseId, sauceId, cheeseId, vegetableIds },
      labels: {
        baseName: base.name,
        sauceName: sauce.name,
        cheeseName: cheese.name,
        vegetableNames: selectedVegetables.map((item) => item.name),
      },
      size,
      unitPrice,
      qty,
    });
    toast.success("Custom pizza added to cart.");
  };

  const handleReset = () => {
    if (!options) {
      return;
    }
    setSize("Medium");
    setQty(1);
    setBaseId(pickDefault(options.bases)?.id || "");
    setSauceId(pickDefault(options.sauces)?.id || "");
    setCheeseId(pickDefault(options.cheeses)?.id || "");
    setVegetableIds(
      (options.vegetables || [])
        .filter((item) => item.inStock)
        .slice(0, 4)
        .map((item) => item.id)
    );
  };

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-12 sm:py-14">
          <p className="eyebrow">Build Your Own</p>
          <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
            Custom Pizza Builder
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">
            Four simple steps: choose a base, sauce, cheese, and as many
            vegetables as you like. Prices update live and the kitchen confirms
            every line when you check out.
          </p>
        </div>
      </section>

      <section className="bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          {loading ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <div className="space-y-4">
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-36 animate-pulse rounded-lg border border-warmBorder bg-white"
                  />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-lg border border-warmBorder bg-white" />
            </div>
          ) : error ? (
            <div className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-6 text-center">
              <p className="text-sm text-terracotta">{error}</p>
              <button
                type="button"
                onClick={loadOptions}
                className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
              <div className="space-y-4">
                <StepSection step={1} title="Base" hint={base ? base.name : "Choose one"}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(options?.bases || []).map((option) => (
                      <OptionButton
                        key={option.id}
                        option={option}
                        selected={baseId === option.id}
                        disabled={!option.inStock && baseId !== option.id}
                        onClick={() => setBaseId(option.id)}
                      />
                    ))}
                  </div>
                </StepSection>

                <StepSection step={2} title="Sauce" hint={sauce ? sauce.name : "Choose one"}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(options?.sauces || []).map((option) => (
                      <OptionButton
                        key={option.id}
                        option={option}
                        selected={sauceId === option.id}
                        disabled={!option.inStock && sauceId !== option.id}
                        onClick={() => setSauceId(option.id)}
                      />
                    ))}
                  </div>
                </StepSection>

                <StepSection step={3} title="Cheese" hint={cheese ? cheese.name : "Choose one"}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(options?.cheeses || []).map((option) => (
                      <OptionButton
                        key={option.id}
                        option={option}
                        selected={cheeseId === option.id}
                        disabled={!option.inStock && cheeseId !== option.id}
                        onClick={() => setCheeseId(option.id)}
                      />
                    ))}
                  </div>
                </StepSection>

                <StepSection
                  step={4}
                  title="Vegetables"
                  hint={`${vegetableIds.length}/${MAX_VEGETABLES} selected`}
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(options?.vegetables || []).map((option) => {
                      const selected = vegetableIds.includes(option.id);
                      const disabled =
                        !option.inStock ||
                        (!selected && vegetableIds.length >= MAX_VEGETABLES);
                      return (
                        <OptionButton
                          key={option.id}
                          option={option}
                          selected={selected}
                          disabled={disabled}
                          onClick={() => toggleVegetable(option.id, option.inStock)}
                        />
                      );
                    })}
                  </div>
                </StepSection>
              </div>

              {/* Summary */}
              <aside className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm lg:sticky lg:top-36">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold text-charcoal">
                    Your Custom Pizza
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-charcoal/50 transition-colors hover:text-terracotta"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Reset
                  </button>
                </div>

                <div className="mt-4">
                  <p className="field-label">Size</p>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Choose pizza size">
                    {SIZES.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSize(option)}
                        aria-pressed={size === option}
                        className={`rounded-md border px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors duration-200 ${
                          size === option
                            ? "border-terracotta bg-terracotta/10 text-terracotta"
                            : "border-warmBorder bg-white text-charcoal/60 hover:border-charcoal/40 hover:text-charcoal"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-warmBorder pt-4 text-sm">
                  <div className="flex justify-between gap-3 text-charcoal/70">
                    <dt>Base</dt>
                    <dd className="text-right">{base ? base.name : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-charcoal/70">
                    <dt>Sauce</dt>
                    <dd className="text-right">{sauce ? sauce.name : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-charcoal/70">
                    <dt>Cheese</dt>
                    <dd className="text-right">{cheese ? cheese.name : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-charcoal/70">
                    <dt>Veggies</dt>
                    <dd className="text-right">
                      {selectedVegetables.length > 0
                        ? selectedVegetables.map((item) => item.name).join(", ")
                        : "None"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between border-t border-warmBorder pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal/60">
                    Unit Price
                  </span>
                  <span className="text-sm font-semibold text-charcoal">
                    {formatLKR(unitPrice)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal/60">
                    Quantity
                  </span>
                  <div className="flex items-center rounded-md border border-warmBorder">
                    <button
                      type="button"
                      onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                      disabled={qty <= 1}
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
                      onClick={() => setQty((prev) => Math.min(20, prev + 1))}
                      disabled={qty >= 20}
                      className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between border-t border-warmBorder pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                    Total
                  </span>
                  <span className="text-xl font-semibold text-charcoal">
                    {formatLKR(totalPrice)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!canAdd}
                  className="btn-primary mt-4 h-11 w-full px-4"
                >
                  <ShoppingBag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/checkout")}
                  className="btn-outline mt-2 h-11 w-full px-4"
                >
                  Go to Checkout
                </button>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-charcoal/50">
                  Final prices and availability are confirmed by the kitchen on
                  checkout.
                </p>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
