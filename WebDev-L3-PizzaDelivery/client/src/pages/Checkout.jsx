import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CreditCard, Lock, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import { loadPayHereScript } from "../utils/payhere.js";
import { describeCartItem, toOrderItemsPayload } from "../utils/cart.js";

const INITIAL_FORM = {
  fullName: "",
  phone: "",
  street: "",
  city: "",
  postalCode: "",
  notes: "",
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, totalItems, pricingPreview, clearCart } = useCart();

  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    fullName: user?.name || "",
  }));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    if (
      !form.fullName.trim() ||
      !form.phone.trim() ||
      !form.street.trim() ||
      !form.city.trim() ||
      !form.postalCode.trim()
    ) {
      setFormError("Please fill in the delivery details.");
      return;
    }

    if (items.length === 0) {
      return;
    }

    setSubmitting(true);
    setFormError("");
    setNotice("");

    try {
      const { data } = await api.post("/payment/create-order", {
        items: toOrderItemsPayload(items),
        deliveryAddress: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          street: form.street.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
          notes: form.notes.trim(),
        },
      });

      const createdOrder = data.order;
      const payhere = await loadPayHereScript();

      setSubmitting(false);
      setNotice(
        `Order ${createdOrder.orderNumber} created. Complete the payment in the PayHere window.`
      );

      payhere.onCompleted = () => {
        clearCart();
        toast.success("Payment received. We are firing your order.");
        navigate("/orders", { replace: true });
      };

      payhere.onDismissed = async () => {
        setNotice("Payment was cancelled. Your cart is saved. You can try again.");
        try {
          await api.post("/payment/mark-failed", {
            orderId: createdOrder.id,
            status: "cancelled",
            reason: "Payment cancelled by customer",
          });
        } catch {
          // The order stays pending if the status update fails. It is harmless.
        }
      };

      payhere.onError = async (error) => {
        if (import.meta.env.DEV) {
          console.warn("PayHere checkout error:", error);
        }
        setNotice("Payment failed. Your cart is saved. Please try again.");
        toast.error("PayHere could not complete the payment. Please try again.");
        try {
          await api.post("/payment/mark-failed", {
            orderId: createdOrder.id,
            status: "failed",
            reason: "PayHere checkout error",
          });
        } catch {
          // Ignore; the order stays pending.
        }
      };

      payhere.startPayment(data.payherePayload);
    } catch (error) {
      setSubmitting(false);
      const message = getApiErrorMessage(
        error,
        "Could not start the payment. Please try again."
      );
      setFormError(message);
      toast.error(message);
    }
  };

  if (items.length === 0) {
    return (
      <section className="bg-cream">
        <div className="container-editorial py-16">
          <div className="mx-auto max-w-md rounded-lg border border-warmBorder bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-terracotta">
              <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-serif text-3xl font-semibold text-charcoal">
              Your cart is empty
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/60">
              Add a signature pizza or build a custom one before checkout.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link to="/menu" className="btn-primary h-11 px-5">
                Browse the Menu
              </Link>
              <Link to="/build" className="btn-outline h-11 px-5">
                Build Custom Pizza
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-10 sm:py-12">
          <p className="eyebrow">Checkout</p>
          <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
            Secure Checkout
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">
            Enter your delivery details and pay with PayHere Sandbox in LKR.
            Your order goes to the kitchen as soon as the payment is confirmed.
          </p>
        </div>
      </section>

      <section className="bg-cream">
        <div className="container-editorial grid items-start gap-6 py-10 sm:py-12 lg:grid-cols-[1fr_380px]">
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm sm:p-6"
            noValidate
          >
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Delivery Details
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="fullName" className="field-label">
                  Full Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={updateField("fullName")}
                  placeholder="Your name"
                  className="field-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="phone" className="field-label">
                  Phone
                </label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={updateField("phone")}
                  placeholder="07X XXX XXXX"
                  className="field-input"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="street" className="field-label">
                  Street Address
                </label>
                <input
                  id="street"
                  type="text"
                  autoComplete="street-address"
                  value={form.street}
                  onChange={updateField("street")}
                  placeholder="House number and street"
                  className="field-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="city" className="field-label">
                  City
                </label>
                <input
                  id="city"
                  type="text"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={updateField("city")}
                  placeholder="Colombo"
                  className="field-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="postalCode" className="field-label">
                  Postal Code
                </label>
                <input
                  id="postalCode"
                  type="text"
                  autoComplete="postal-code"
                  value={form.postalCode}
                  onChange={updateField("postalCode")}
                  placeholder="00100"
                  className="field-input"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="notes" className="field-label">
                  Delivery Notes (optional)
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  value={form.notes}
                  onChange={updateField("notes")}
                  placeholder="Gate code, landmark, or special instructions"
                  className="field-input resize-none"
                />
              </div>
            </div>

            {formError ? (
              <p
                className="mt-4 rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
                role="alert"
              >
                {formError}
              </p>
            ) : null}

            {notice ? (
              <p
                className="mt-4 rounded-md border border-warmBorder bg-cream px-4 py-3 text-sm text-charcoal/75"
                role="status"
              >
                {notice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="btn-dark mt-6 h-12 w-full px-5"
            >
              {submitting ? (
                "Starting PayHere checkout..."
              ) : (
                <>
                  <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Pay {formatLKR(pricingPreview.totalAmount)} with PayHere
                </>
              )}
            </button>

            <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] leading-relaxed text-charcoal/50">
              <CreditCard className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Sandbox mode: use Visa 4916 2175 0161 1292 with any future expiry
              and CVV. No real money moves.
            </p>
          </form>

          {/* Order summary */}
          <aside className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm lg:sticky lg:top-36">
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Order Summary
            </h2>
            <p className="mt-1 text-xs text-charcoal/55">
              {totalItems} {totalItems === 1 ? "item" : "items"} in your cart
            </p>

            <ul className="mt-4 divide-y divide-warmBorder border-y border-warmBorder">
              {items.map((item) => (
                <li key={item.lineId} className="flex gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-charcoal">
                      {item.name}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-charcoal/55">
                      {describeCartItem(item)}
                    </p>
                    <p className="mt-0.5 text-xs text-charcoal/45">
                      Qty {item.qty} × {formatLKR(item.unitPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-charcoal">
                    {formatLKR(item.unitPrice * item.qty)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 text-sm">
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
              {pricingPreview.amountToFreeDelivery > 0 ? (
                <p className="text-xs text-charcoal/55">
                  Add {formatLKR(pricingPreview.amountToFreeDelivery)} more for
                  free delivery.
                </p>
              ) : null}
              <div className="flex justify-between border-t border-warmBorder pt-2 text-base font-semibold text-charcoal">
                <dt>Total</dt>
                <dd>{formatLKR(pricingPreview.totalAmount)}</dd>
              </div>
            </dl>

            <p className="mt-3 text-[11px] leading-relaxed text-charcoal/45">
              Totals shown here are a preview. The server recalculates every
              line from the live menu before payment.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
