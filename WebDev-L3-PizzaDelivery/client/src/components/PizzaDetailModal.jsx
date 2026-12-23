import { useEffect, useState } from "react";
import { X, Minus, Plus } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useCart } from "../context/CartContext.jsx";
import { SIZE_MULTIPLIERS, formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import PizzaImage from "./PizzaImage.jsx";

const SIZES = ["Small", "Medium", "Large"];

export default function PizzaDetailModal({ pizza, onClose }) {
  const { addSignaturePizza, openCart } = useCart();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [size, setSize] = useState("Medium");
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!pizza) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [pizza]);

  useEffect(() => {
    if (!pizza) return;
    let active = true;
    setLoading(true);
    setError("");
    const key = pizza.slug || pizza.id || pizza._id;
    api
      .get(`/pizzas/${key}`)
      .then((res) => {
        if (active) setDetail(res.data?.pizza || null);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, "Could not load pizza details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pizza]);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  if (!pizza) return null;

  const data = detail || pizza;
  const unitPrice = Math.round(Number(data.price || 0) * SIZE_MULTIPLIERS[size]);
  const total = unitPrice * qty;

  const handleAdd = () => {
    addSignaturePizza({ pizza: data, size, qty });
    toast.success(`${data.name} (${size}) added to cart.`);
    onClose();
    openCart();
  };

  const ingredients = Array.isArray(data.ingredients) ? data.ingredients : [];
  const grouped = ingredients.reduce((acc, ing) => {
    const key = ing.category || "other";
    if (!acc[key]) acc[key] = [];
    acc[key].push(ing.name);
    return acc;
  }, {});

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <PizzaImage
            variant="card"
            src={data.imageUrl}
            alt={data.name}
            className="aspect-[16/9] w-full"
            imgClassName="h-full w-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-charcoal shadow hover:bg-white"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {data.category}
          </p>
          <h2 className="mt-1 font-serif text-2xl text-charcoal">{data.name}</h2>
          <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
            {data.description}
          </p>

          {loading ? (
            <p className="mt-4 text-sm text-charcoal/50">Loading ingredients…</p>
          ) : error ? (
            <p className="mt-4 text-sm text-terracotta">{error}</p>
          ) : ingredients.length > 0 ? (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                Ingredients
              </p>
              <div className="mt-2 space-y-2">
                {Object.entries(grouped).map(([cat, names]) => (
                  <div key={cat}>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-charcoal/45">
                      {cat}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {names.map((n) => (
                        <span
                          key={n}
                          className="rounded-full border border-warmBorder bg-cream px-2.5 py-1 text-xs text-charcoal"
                        >
                          {n}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Size selector */}
          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal/70">
              Size
            </p>
            <div className="mt-2 flex gap-2">
              {SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  aria-pressed={size === s}
                  className={`rounded-md border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                    size === s
                      ? "border-terracotta bg-terracotta/10 text-terracotta"
                      : "border-warmBorder bg-white text-charcoal/70 hover:border-charcoal"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Qty stepper */}
          <div className="mt-5 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal/70">
              Quantity
            </p>
            <div className="flex items-center rounded-md border border-warmBorder">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="inline-flex h-9 w-9 items-center justify-center text-charcoal/70 hover:bg-cream"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="w-10 text-center text-sm font-medium text-charcoal">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                disabled={qty >= 20}
                className="inline-flex h-9 w-9 items-center justify-center text-charcoal/70 hover:bg-cream disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-warmBorder pt-4">
            <div>
              <p className="text-xs text-charcoal/60">Total</p>
              <p className="text-xl font-semibold text-charcoal">
                {formatLKR(total)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!data.inStock}
              className="btn-primary h-11 px-6 text-[11px]"
            >
              {data.inStock ? "Add to Cart" : "Currently Unavailable"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
