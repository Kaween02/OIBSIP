import { useState } from "react";
import toast from "react-hot-toast";
import { useCart } from "../context/CartContext.jsx";
import { SIZE_MULTIPLIERS, formatLKR } from "../utils/formatters.js";
import PizzaImage from "./PizzaImage.jsx";

const SIZE_OPTIONS = ["Small", "Medium", "Large"];

export default function PizzaCard({ pizza, onOpenDetails }) {
  const { addSignaturePizza, openCart } = useCart();
  const [size, setSize] = useState("Medium");

  if (!pizza) return null;

  const safeSize = SIZE_MULTIPLIERS[size] ? size : "Medium";
  const unitPrice = Math.round(Number(pizza.price || 0) * SIZE_MULTIPLIERS[safeSize]);

  const handleImageClick = () => {
    if (typeof onOpenDetails === "function") onOpenDetails(pizza);
  };

  const handleAdd = () => {
    addSignaturePizza({ pizza, size: safeSize, qty: 1 });
    toast.success(`${pizza.name} (${safeSize}) added to cart.`);
    openCart();
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-sm border border-warmBorder bg-white transition-colors hover:border-charcoal/30">
      <div
        className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-cream"
        onClick={handleImageClick}
      >
        <PizzaImage
          variant="card"
          src={pizza.imageUrl}
          alt={pizza.name}
          className="h-full w-full"
          imgClassName="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-sm border border-warmBorder bg-white/95 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-charcoal">
          {pizza.category}
        </span>
        {!pizza.inStock ? (
          <span className="absolute inset-0 flex items-center justify-center bg-charcoal/55 text-xs font-semibold uppercase tracking-[0.16em] text-white">
            Out of Stock
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="cursor-pointer font-serif text-lg text-charcoal hover:text-terracotta"
            onClick={handleImageClick}
          >
            {pizza.name}
          </h3>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-charcoal">
            {formatLKR(unitPrice)}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs text-charcoal/65">
          {pizza.description}
        </p>

        <div
          className="mt-3 flex gap-1.5"
          role="group"
          aria-label={`Choose size for ${pizza.name}`}
        >
          {SIZE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSize(option)}
              aria-pressed={size === option}
              className={`flex-1 rounded-sm border px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                size === option
                  ? "border-terracotta bg-terracotta/10 text-terracotta"
                  : "border-warmBorder bg-white text-charcoal/60 hover:border-charcoal/40 hover:text-charcoal"
              }`}
            >
              {option.charAt(0)}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!pizza.inStock}
          className="btn-primary mt-4 h-10 w-full px-3 py-0 text-[11px]"
        >
          {pizza.inStock ? "Add to Cart" : "Currently Unavailable"}
        </button>
      </div>
    </article>
  );
}
