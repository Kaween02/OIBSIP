import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChefHat,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { MAX_QTY_PER_ITEM, useCart } from "../context/CartContext.jsx";
import { formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import {
  buildCartPayloadItems,
  getOrderId,
} from "../utils/orderHelpers.js";
import {
  launchPayHerePayment,
  loadPayHereScript,
} from "../utils/payhere.js";
import PizzaImage from "../components/PizzaImage.jsx";

const MAX_DELIVERY_NOTE_LENGTH = 500;

function mapFieldErrors(err) {
  const errors = err?.response?.data?.errors;
  if (!Array.isArray(errors)) {
    return {};
  }

  const allowed = new Set([
    "fullName",
    "phone",
    "street",
    "city",
    "postalCode",
    "notes",
  ]);

  return errors.reduce((acc, entry) => {
    const rawField = typeof entry?.field === "string" ? entry.field : "";
    const field = rawField.split(".").pop() || "";
    const message =
      typeof entry?.message === "string" ? entry.message.trim() : "";
    if (allowed.has(field) && message && !acc[field]) {
      acc[field] = message;
    }
    return acc;
  }, {});
}

function describeItemIngredients(item) {
  if (!item) {
    return "";
  }
  if (item.type === "signature") {
    return `${item.size || "Medium"} · Signature`;
  }
  const labels = item.labels || {};
  const parts = [
    labels.baseName,
    labels.sauceName,
    labels.cheeseName,
    ...(Array.isArray(labels.vegetableNames) ? labels.vegetableNames : []),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Custom Wood-Fired Pizza";
}

const emptyStateSection = (
  <section className="bg-cream">
    <div className="container-editorial py-16">
      <div className="mx-auto max-w-md rounded-sm border border-warmBorder bg-white p-8 text-center shadow-sm">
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
            Browse Menu
          </Link>
          <Link to="/build" className="btn-outline h-11 px-5">
            Build Custom Pizza
          </Link>
        </div>
        <Link
          to="/orders"
          className="mt-4 inline-block text-xs font-semibold text-terracotta transition-colors hover:text-terracottaDark"
        >
          View My Orders →
        </Link>
      </div>
    </div>
  </section>
);

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, pricingPreview, clearCart, updateQty, removeItem } = useCart();

  const [form, setForm] = useState({
    fullName: user?.name || "",
    phone: "",
    street: "",
    city: "",
    postalCode: "",
    notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState("idle");

  const completingRef = useRef(false);

  // Pre-fill the name when the user session loads after mount.
  useEffect(() => {
    if (user?.name) {
      setForm((prev) =>
        prev.fullName ? prev : { ...prev, fullName: user.name }
      );
    }
  }, [user?.name]);

  // Warm the SDK gently on mount so the Pay button feels instant.
  useEffect(() => {
    loadPayHereScript().catch(() => {});
  }, []);

  const updateField = (field) => (event) => {
    const { value } = event.target;
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateForm = () => {
    const errors = {};
    const phoneDigits = (form.phone.match(/\d/g) || []).length;

    if (!form.fullName.trim()) {
      errors.fullName = "Full name is required.";
    }
    if (!form.phone.trim()) {
      errors.phone = "Phone number is required.";
    } else if (phoneDigits < 7) {
      errors.phone = "Enter a valid phone number with at least 7 digits.";
    }
    if (!form.street.trim()) {
      errors.street = "Street address is required.";
    }
    if (!form.city.trim()) {
      errors.city = "City is required.";
    }
    if (!form.postalCode.trim()) {
      errors.postalCode = "Postal code is required.";
    }
    if (form.notes.trim().length > MAX_DELIVERY_NOTE_LENGTH) {
      errors.notes = `Delivery notes must be ${MAX_DELIVERY_NOTE_LENGTH} characters or fewer.`;
    }

    return errors;
  };

  const markFailed = (orderId, status, reason) => {
    api
      .post("/payment/mark-failed", {
        orderId,
        status,
        reason: String(reason || "").slice(0, 300),
      })
      .catch(() => {});
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting || items.length === 0) {
      return;
    }

    setBanner(null);
    setFieldErrors({});

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setBanner({
        tone: "error",
        message: "Please check the highlighted delivery details.",
      });
      return;
    }

    const payloadItems = buildCartPayloadItems(items);
    if (payloadItems.length === 0) {
      setBanner({
        tone: "error",
        message: "Your cart items could not be prepared. Please review your cart.",
      });
      return;
    }

    setSubmitting(true);
    setPhase("preparing");

    let order;
    let createdOrderId;
    let payherePayload;

    try {
      const { data } = await api.post("/payment/create-order", {
        items: payloadItems,
        deliveryAddress: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          street: form.street.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
          notes: form.notes.trim(),
        },
      });

      order = data?.order;
      payherePayload = data?.payherePayload;
      createdOrderId = getOrderId(order);

      if (!order || !createdOrderId || !payherePayload) {
        setSubmitting(false);
        setPhase("idle");
        setBanner({
          tone: "error",
          message:
            "The server returned an incomplete checkout response. Please try again.",
        });
        return;
      }

      if (data?.notifyUrlConfigured === false) {
        setBanner({
          tone: "warning",
          message:
            "Payment can still open, but automatic confirmation needs a public HTTPS webhook URL (PAYHERE_NOTIFY_URL) on the server.",
        });
        toast(
          "PayHere webhook URL is not configured yet. Payment confirmation may be delayed.",
          { duration: 6000 }
        );
      }
    } catch (error) {
      setSubmitting(false);
      setPhase("idle");

      const status = error?.response?.status;
      const data = error?.response?.data;

      const mapped = mapFieldErrors(error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      }

      if (status === 503) {
        setBanner({
          tone: "warning",
          message:
            "PayHere is not fully configured on the server yet. Add your PayHere Sandbox keys to server/.env and restart the API, then try again.",
        });
        toast.error("PayHere checkout is not configured on the server yet.");
      } else if (status === 409) {
        const message =
          typeof data?.message === "string" && data.message.trim()
            ? data.message.trim()
            : "Some items in your cart are out of stock. Please adjust your cart and try again.";
        setBanner({ tone: "error", message });
        toast.error(message);
      } else {
        const message = getApiErrorMessage(
          error,
          "Could not start the payment. Please try again."
        );
        setBanner({ tone: "error", message });
        toast.error(message);
      }
      return;
    }

    setPhase("opening");

    try {
      await launchPayHerePayment({
        payload: payherePayload,
        onCompleted: () => {
          completingRef.current = true;
          clearCart();
          toast.success("Payment submitted! Confirming with PayHere...");
          navigate(
            `/orders?order=${encodeURIComponent(createdOrderId)}&payment=verifying`,
            {
              replace: true,
              state: {
                justCompletedOrderId: createdOrderId,
                orderNumber: order.orderNumber,
              },
            }
          );
        },
        onDismissed: () => {
          setSubmitting(false);
          setPhase("idle");
          markFailed(
            createdOrderId,
            "cancelled",
            "Customer dismissed PayHere checkout"
          );
          setBanner({
            tone: "info",
            message:
              "Payment was cancelled. Your cart is saved — you can try again whenever you're ready.",
          });
          toast("Payment cancelled. Your cart is saved.");
        },
        onError: (errMsg) => {
          setSubmitting(false);
          setPhase("idle");
          markFailed(
            createdOrderId,
            "failed",
            String(errMsg || "PayHere checkout error")
          );
          setBanner({
            tone: "error",
            message:
              "PayHere could not complete the payment. Your cart is saved — you can try again.",
          });
          toast.error("PayHere could not complete the payment. Please try again.");
        },
      });
    } catch (launchError) {
      setSubmitting(false);
      setPhase("idle");
      markFailed(
        createdOrderId,
        "failed",
        "PayHere checkout script failed to load"
      );
      const message =
        launchError?.message ||
        "Could not load the PayHere checkout. Check your connection or disable any ad-blocker, then try again.";
      setBanner({ tone: "error", message });
      toast.error(message);
    }
  };

  const inputClass = (field) =>
    `w-full rounded-md border bg-white px-4 py-3 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors duration-200 focus:outline-none focus:ring-2 ${
      fieldErrors[field]
        ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
        : "border-warmBorder focus:border-terracotta focus:ring-terracotta/15"
    }`;

  const fieldError = (field) =>
    fieldErrors[field] ? (
      <p
        id={`checkout-${field}-error`}
        role="alert"
        className="mt-1.5 text-xs text-terracotta"
      >
        {fieldErrors[field]}
      </p>
    ) : null;

  const header = (
    <section className="border-b border-warmBorder bg-cream">
      <div className="container-editorial py-10 sm:py-12">
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal/55 transition-colors hover:text-terracotta"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Back to Menu
        </Link>
        <p className="eyebrow mt-5">Checkout</p>
        <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
          Review &amp; Complete Your Order
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal/65">
          Confirm your delivery details, then pay securely in LKR through
          PayHere Sandbox.
        </p>
      </div>
    </section>
  );

  if (items.length === 0) {
    if (completingRef.current) {
      return (
        <>
          {header}
          <section className="bg-cream">
            <div className="container-editorial py-16">
              <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-sm border border-warmBorder bg-white p-8 text-center shadow-sm">
                <span
                  className="h-7 w-7 animate-spin rounded-full border-2 border-warmBorder border-t-terracotta"
                  aria-hidden="true"
                />
                <p
                  role="status"
                  className="text-sm text-charcoal/65"
                >
                  Payment submitted. Taking you to your order tracker...
                </p>
              </div>
            </div>
          </section>
        </>
      );
    }

    return (
      <>
        {header}
        {emptyStateSection}
      </>
    );
  }

  const bannerClasses =
    banner?.tone === "error"
      ? "border-terracotta/25 bg-terracotta/5 text-terracotta"
      : banner?.tone === "warning"
        ? "border-terracotta/30 bg-cream text-terracottaDark"
        : "border-warmBorder bg-cream text-charcoal/75";

  return (
    <>
      {header}

      <section className="bg-cream">
        <div className="container-editorial grid grid-cols-1 items-start gap-8 py-10 sm:py-12 lg:grid-cols-12">
          {/* Left: delivery details + review items */}
          <div className="space-y-6 lg:col-span-7">
            <form
              id="checkout-form"
              onSubmit={handleSubmit}
              noValidate
              className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm"
            >
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Delivery Address
              </h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Where should we send your wood-fired order?
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="checkout-fullName" className="field-label">
                    Full Name
                  </label>
                  <input
                    id="checkout-fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={updateField("fullName")}
                    placeholder="Your name"
                    disabled={submitting}
                    aria-invalid={fieldErrors.fullName ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.fullName
                        ? "checkout-fullName-error"
                        : undefined
                    }
                    className={inputClass("fullName")}
                  />
                  {fieldError("fullName")}
                </div>

                <div>
                  <label htmlFor="checkout-phone" className="field-label">
                    Phone Number
                  </label>
                  <input
                    id="checkout-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={updateField("phone")}
                    placeholder="+94 77 123 4567"
                    disabled={submitting}
                    aria-invalid={fieldErrors.phone ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.phone ? "checkout-phone-error" : undefined
                    }
                    className={inputClass("phone")}
                  />
                  {fieldError("phone")}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-street" className="field-label">
                    Street Address
                  </label>
                  <input
                    id="checkout-street"
                    name="street"
                    type="text"
                    autoComplete="street-address"
                    value={form.street}
                    onChange={updateField("street")}
                    placeholder="House number and street"
                    disabled={submitting}
                    aria-invalid={fieldErrors.street ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.street ? "checkout-street-error" : undefined
                    }
                    className={inputClass("street")}
                  />
                  {fieldError("street")}
                </div>

                <div>
                  <label htmlFor="checkout-city" className="field-label">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    name="city"
                    type="text"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={updateField("city")}
                    placeholder="Colombo 03"
                    disabled={submitting}
                    aria-invalid={fieldErrors.city ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.city ? "checkout-city-error" : undefined
                    }
                    className={inputClass("city")}
                  />
                  {fieldError("city")}
                </div>

                <div>
                  <label htmlFor="checkout-postalCode" className="field-label">
                    Postal Code
                  </label>
                  <input
                    id="checkout-postalCode"
                    name="postalCode"
                    type="text"
                    autoComplete="postal-code"
                    value={form.postalCode}
                    onChange={updateField("postalCode")}
                    placeholder="00300"
                    disabled={submitting}
                    aria-invalid={fieldErrors.postalCode ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.postalCode
                        ? "checkout-postalCode-error"
                        : undefined
                    }
                    className={inputClass("postalCode")}
                  />
                  {fieldError("postalCode")}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-notes" className="field-label">
                    Delivery Notes (optional)
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="notes"
                    rows={3}
                    value={form.notes}
                    onChange={updateField("notes")}
                    placeholder="Gate code, landmark, or spice preference"
                    disabled={submitting}
                    aria-invalid={fieldErrors.notes ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.notes ? "checkout-notes-error" : undefined
                    }
                    className={`${inputClass("notes")} resize-none`}
                  />
                  {fieldError("notes")}
                </div>
              </div>
            </form>

            <section className="rounded-sm border border-warmBorder bg-white p-6 shadow-sm">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-charcoal">
                  Review Items
                </h2>
                <span className="text-xs text-charcoal/50">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              </div>

              <ul className="mt-4 divide-y divide-warmBorder">
                {items.map((item) => (
                  <li key={item.lineId} className="flex gap-3 py-4 first:pt-0">
                    {item.type === "signature" ? (
                      <PizzaImage
                        variant="thumb"
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-sm border border-warmBorder"
                        imgClassName="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm border border-warmBorder bg-cream text-terracotta">
                        <ChefHat
                          className="h-6 w-6"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-charcoal">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-charcoal/55">
                            {describeItemIngredients(item)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-charcoal">
                          {formatLKR(item.unitPrice * item.qty)}
                        </p>
                      </div>

                      <p className="mt-1 text-xs text-charcoal/45">
                        {formatLKR(item.unitPrice)} each
                      </p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center rounded-md border border-warmBorder">
                          <button
                            type="button"
                            onClick={() =>
                              updateQty(item.lineId, item.qty - 1)
                            }
                            disabled={submitting || item.qty <= 1}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus
                              className="h-3.5 w-3.5"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </button>
                          <span className="w-8 text-center text-sm font-medium text-charcoal">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQty(item.lineId, item.qty + 1)
                            }
                            disabled={submitting || item.qty >= MAX_QTY_PER_ITEM}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-charcoal/70 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus
                              className="h-3.5 w-3.5"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.lineId)}
                          disabled={submitting}
                          aria-label={`Remove ${item.name} from cart`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-charcoal/50 transition-colors hover:text-terracotta disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right: order summary + PayHere trigger */}
          <aside className="lg:sticky lg:top-28 lg:col-span-5">
            <div className="space-y-5 rounded-sm border border-warmBorder bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold text-charcoal">
                  Order Summary
                </h2>
                <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-charcoal/60">
                  PAYHERE SANDBOX
                </span>
              </div>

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
                {pricingPreview.amountToFreeDelivery > 0 ? (
                  <p className="text-xs text-charcoal/50">
                    Add {formatLKR(pricingPreview.amountToFreeDelivery)} more for
                    free delivery.
                  </p>
                ) : null}
                <div className="flex justify-between border-t border-warmBorder pt-2 text-base font-semibold text-charcoal">
                  <dt>Total</dt>
                  <dd>{formatLKR(pricingPreview.totalAmount)}</dd>
                </div>
              </dl>

              <p className="text-[11px] leading-relaxed text-charcoal/50">
                Final price &amp; live ingredient stock are verified on the
                server before payment opens.
              </p>

              {banner ? (
                <p
                  role={banner.tone === "info" ? "status" : "alert"}
                  className={`rounded-md border px-4 py-3 text-sm leading-relaxed ${bannerClasses}`}
                >
                  {banner.message}
                </p>
              ) : null}

              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || items.length === 0}
                className="btn-primary h-12 w-full px-5"
              >
                {submitting ? (
                  <>
                    <span
                      className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                      aria-hidden="true"
                    />
                    {phase === "preparing"
                      ? "Preparing Checkout..."
                      : "Opening PayHere..."}
                  </>
                ) : (
                  <>
                    <Lock
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Pay {formatLKR(pricingPreview.totalAmount)} with PayHere
                  </>
                )}
              </button>

              <div className="rounded-sm border border-warmBorder bg-cream px-4 py-3">
                <p className="flex items-start gap-2 text-xs leading-relaxed text-charcoal/60">
                  <CreditCard
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Card details are entered securely in the PayHere Sandbox
                  popup. No real money is charged.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
