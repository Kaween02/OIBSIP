import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../context/CartContext.jsx";
import {
  FREE_DELIVERY_THRESHOLD,
  formatLKR,
} from "../utils/formatters.js";
import { describeCartItem } from "../utils/cart.js";
import PizzaImage from "./PizzaImage.jsx";

export default function CartDrawer() {
  const {
    items,
    totalItems,
    pricingPreview,
    isCartOpen,
    closeCart,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isCartOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event) => {
      if (event.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) return null;

  const goToCheckout = () => {
    closeCart();
    navigate("/checkout");
  };
  const goToMenu = () => {
    closeCart();
    navigate("/menu");
  };
  const goToBuild = () => {
    closeCart();
    navigate("/build");
  };

  const progressPct = Math.min(
    100,
    (pricingPreview.subtotal / FREE_DELIVERY_THRESHOLD) * 100
  );

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className="animate-fade-in absolute inset-0 bg-charcoal/40 backdrop-blur-[1px]"
      />

      <aside className="animate-drawer-in absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-warmBorder px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-[18px] w-[18px] text-terracotta" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Your Order
            </h2>
            {totalItems > 0 ? (
              <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-medium text-charcoal">
                {totalItems}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream text-terracotta">
              <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="mt-4 font-serif text-xl font-semibold text-charcoal">
              Your oven tray is empty
            </p>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/60">
              Add a signature pizza or build your own.
            </p>
            <div className="mt-6 flex flex-col gap-2 w-full">
              <button type="button" onClick={goToMenu} className="btn-primary h-11 px-6">
                Browse Menu
              </button>
              <button type="button" onClick={goToBuild} className="btn-outline h-11 px-6">
                Build Custom Pizza
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Free delivery progress */}
            <div className="border-b border-warmBorder px-5 py-3">
              {pricingPreview.amountToFreeDelivery > 0 ? (
                <>
                  <p className="text-xs text-charcoal/70">
                    Add {formatLKR(pricingPreview.amountToFreeDelivery)} more for free delivery
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-cream">
                    <div
                      className="h-full rounded-full bg-terracotta transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="text-xs font-semibold text-basil">
                  You&apos;ve unlocked free delivery!
                </p>
              )}
            </div>

            <ul className="flex-1 divide-y divide-warmBorder overflow-y-auto px-5">
              {items.map((item) => (
                <li key={item.lineId} className="flex gap-3 py-4">
                  {item.type === "signature" ? (
                    <PizzaImage
                      variant="thumb"
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-warmBorder"
                      imgClassName="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-warmBorder bg-cream text-terracotta">
                      <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-charcoal">{item.name}</p>
                      <p className="shrink-0 text-sm font-semibold text-charcoal">
                        {formatLKR(item.unitPrice * item.qty)}
                      </p>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-charcoal/55">
                      {describeCartItem(item)}
                    </p>
                    <p className="mt-0.5 text-xs text-charcoal/45">
                      {formatLKR(item.unitPrice)} each
                    </p>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-md border border-warmBorder">
                        <button
                          type="button"
                          onClick={() => updateQty(item.lineId, item.qty - 1)}
                          className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium text-charcoal">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.lineId, item.qty + 1)}
                          disabled={item.qty >= 20}
                          className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.lineId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-charcoal/50 transition-colors hover:text-terracotta"
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-warmBorder bg-cream px-5 py-4">
              <dl className="space-y-1.5 text-sm">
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
                  <dt>Total</dt>
                  <dd>{formatLKR(pricingPreview.totalAmount)}</dd>
                </div>
              </dl>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={closeCart}
                  className="btn-outline h-11 flex-1 px-3 py-0 text-[11px]"
                >
                  Keep Browsing
                </button>
                <button
                  type="button"
                  onClick={goToCheckout}
                  className="btn-primary h-11 flex-1 px-3 py-0 text-[11px]"
                >
                  Proceed to Checkout
                </button>
              </div>
              <button
                type="button"
                onClick={clearCart}
                className="mt-2 w-full text-center text-xs font-medium text-charcoal/45 transition-colors hover:text-terracotta"
              >
                Clear Cart
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
