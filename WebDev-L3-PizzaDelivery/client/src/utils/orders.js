export const ORDER_STATUS_STEPS = [
  "Order Received",
  "In Kitchen",
  "Sent to Delivery",
];

export function getOrderStepIndex(status) {
  const index = ORDER_STATUS_STEPS.indexOf(status);
  return index === -1 ? 0 : index;
}

export const PAYMENT_STATUS_META = {
  pending: {
    label: "Payment Pending",
    className: "border-amber-300/70 bg-amber-50 text-amber-800",
  },
  paid: {
    label: "Paid",
    className: "border-basil/30 bg-basil/10 text-basil",
  },
  failed: {
    label: "Payment Failed",
    className: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-warmBorder bg-cream text-charcoal/60",
  },
  chargedback: {
    label: "Charged Back",
    className: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  },
};

export function getPaymentMeta(status) {
  return (
    PAYMENT_STATUS_META[status] || {
      label: status || "Unknown",
      className: "border-warmBorder bg-cream text-charcoal/60",
    }
  );
}

export function formatDateTime(value) {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
