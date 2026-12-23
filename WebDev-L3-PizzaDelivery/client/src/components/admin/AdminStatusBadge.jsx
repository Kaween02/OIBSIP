const STOCK_META = {
  "In Stock": "border-basil/30 bg-basil/10 text-basil",
  "Low Stock": "border-amber-300/80 bg-amber-50 text-amber-800",
  "Out of Stock": "border-terracotta bg-terracotta text-white",
};

const ALERT_LOG_META = {
  sent: {
    label: "Email Sent",
    className: "border-basil/30 bg-basil/10 text-basil",
  },
  logged_dev: {
    label: "Logged (Dev Console)",
    className: "border-amber-300/80 bg-amber-50 text-amber-800",
  },
  failed: {
    label: "Failed",
    className: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  },
};

const STAGE_META = {
  "Order Received": "border-charcoal/15 bg-charcoal/[0.06] text-charcoal/75",
  "In Kitchen": "border-terracotta/30 bg-terracotta/10 text-terracottaDark",
  "Sent to Delivery": "border-basil/30 bg-basil/10 text-basil",
};

const FALLBACK_META = "border-warmBorder bg-cream text-charcoal/60";

/**
 * Shared admin pill for stock statuses, alert log statuses, and order stages.
 * kind: "stock" | "alert" | "stage" (auto-detected when omitted).
 */
export default function AdminStatusBadge({ kind, value, className = "" }) {
  let label = value || "Unknown";
  let tone = FALLBACK_META;

  if (kind === "alert" || (!kind && ALERT_LOG_META[value])) {
    const meta = ALERT_LOG_META[value];
    if (meta) {
      label = meta.label;
      tone = meta.className;
    }
  } else if (kind === "stage" || (!kind && STAGE_META[value])) {
    tone = STAGE_META[value] || FALLBACK_META;
  } else if (kind === "stock" || (!kind && STOCK_META[value])) {
    tone = STOCK_META[value] || FALLBACK_META;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 ${tone} ${className}`}
    >
      {label}
    </span>
  );
}
