import { useState } from "react";
import toast from "react-hot-toast";
import { useCart } from "../context/CartContext.jsx";
import { SIZE_MULTIPLIERS, formatLKR } from "../utils/formatters.js";

const SIZE_OPTIONS = ["Small", "Medium", "Large"];

export default function PizzaCard({ pizza, showSizeSelector = false }) {
  const { addSignaturePizza } = useCart();
  const [size, setSize] = useState("Medium");

  if (!pizza) {
    return null;
  }

  const safeSize = SIZE_MULTIPLIERS[size] ? size : "Medium";
  const unitPrice = Math.round(Number(pizza.price || 0) * SIZE_MULTIPLIERS[safeSize]);

  const handleAdd = () => {
    addSignaturePizza({ pizza, size: safeSize, qty: 1 });
    toast.success(`${pizza.name} (${safeSize}) added to cart.`);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-warmBorder bg-white shadow-sm transition-shadow duration-200 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-cream">
        <img
          src={pizza.imageUrl || "/images/pizzas/margherita-reale.jpg"}
          alt={pizza.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {!pizza.inStock ? (
          <span className="absolute left-3 top-3 rounded-full bg-charcoal/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
            Sold Out
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold leading-snug text-charcoal">
            {pizza.name}
          </h3>
          <span className="shrink-0 text-sm font-semibold text-charcoal">
            {formatLKR(unitPrice)}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-charcoal/60">
          {pizza.description}
        </p>

        {showSizeSelector ? (
          <div className="mt-3 flex gap-1.5" role="group" aria-label={`Choose size for ${pizza.name}`}>
            {SIZE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setSize(option)}
                aria-pressed={size === option}
                className={`flex-1 rounded border px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors duration-200 ${
                  size === option
                    ? "border-terracotta bg-terracotta/10 text-terracotta"
                    : "border-warmBorder bg-white text-charcoal/60 hover:border-charcoal/40 hover:text-charcoal"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleAdd}
          disabled={!pizza.inStock}
          className="btn-outline mt-4 h-10 w-full px-3 py-0 text-[11px]"
        >
          {pizza.inStock ? "Add to Cart" : "Currently Unavailable"}
        </button>
      </div>
    </article>
  );
}
