// Client-side preview constants. These mirror server/src/utils/pricing.js.
// The backend stays authoritative for every final order total.

export const CURRENCY = "LKR";
export const SIZE_MULTIPLIERS = { Small: 0.85, Medium: 1, Large: 1.25 };
export const TAX_RATE = 0.05;
export const FREE_DELIVERY_THRESHOLD = 3000;
export const STANDARD_DELIVERY_FEE = 300;

const lkrNumberFormatter = new Intl.NumberFormat("en-LK", {
  maximumFractionDigits: 0,
});

/**
 * Format a money amount as "Rs. 1,450". Values are rounded to whole rupees.
 */
export function formatLKR(amount) {
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) ? Math.round(numeric) : 0;
  return `Rs. ${lkrNumberFormatter.format(safe)}`;
}

/**
 * Preview the order totals in LKR. The backend recalculates every line
 * and total from the database when the order is created.
 */
export function calculateCartTotals(items = []) {
  const list = Array.isArray(items) ? items : [];

  const rawSubtotal = list.reduce((sum, item) => {
    const unitPrice = Number(item?.unitPrice);
    const qty = Number(item?.qty);
    if (!Number.isFinite(unitPrice) || !Number.isFinite(qty)) {
      return sum;
    }
    return sum + unitPrice * qty;
  }, 0);

  const subtotal = Math.round(rawSubtotal);
  const tax = Math.round(subtotal * TAX_RATE);
  const deliveryFee =
    subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const totalAmount = subtotal + tax + deliveryFee;
  const amountToFreeDelivery =
    deliveryFee === 0 ? 0 : Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);

  return {
    subtotal,
    tax,
    deliveryFee,
    totalAmount,
    amountToFreeDelivery,
  };
}

/**
 * Safely read a human-friendly error message from an Axios error.
 */
export function getApiErrorMessage(
  err,
  fallback = "Something went wrong. Please try again."
) {
  const data = err?.response?.data;
  const message = typeof data?.message === "string" ? data.message.trim() : "";
  const errors = Array.isArray(data?.errors) ? data.errors : [];

  if (errors.length > 0) {
    const details = errors
      .map((entry) => (typeof entry?.message === "string" ? entry.message.trim() : ""))
      .filter(Boolean);

    if (details.length > 0) {
      if (message && message.toLowerCase() !== "validation failed") {
        return `${message}: ${details.join(" ")}`;
      }
      return details.join(" ");
    }
  }

  if (message) {
    return message;
  }

  if (err?.code === "ECONNABORTED") {
    return "The request timed out. Please try again.";
  }

  if (!err?.response) {
    return "Cannot reach the server. Check your connection and try again.";
  }

  return fallback;
}
