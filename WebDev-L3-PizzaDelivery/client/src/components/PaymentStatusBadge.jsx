import { PAYMENT_STATUS_META } from "../utils/orderHelpers.js";

const FALLBACK_META = {
  label: "Unknown",
  className: "border-warmBorder bg-cream text-charcoal/60",
};

export default function PaymentStatusBadge({
  status = "pending",
  verifying = false,
}) {
  const meta = PAYMENT_STATUS_META[status] || FALLBACK_META;
  const showSpinner = status === "pending" && verifying;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.className}`}
    >
      {showSpinner ? (
        <span
          className="h-2 w-2 animate-spin rounded-full border border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      {meta.label}
    </span>
  );
}
