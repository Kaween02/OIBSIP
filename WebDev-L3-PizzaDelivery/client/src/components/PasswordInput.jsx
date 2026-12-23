import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  disabled = false,
  describedBy,
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const describedByIds =
    [describedBy, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      {label ? (
        <label
          htmlFor={id}
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal/65"
        >
          {label}
        </label>
      ) : null}

      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedByIds}
          className={`w-full rounded-sm border bg-white px-3.5 py-2.5 pr-11 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60 ${
            error
              ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
              : "border-warmBorder focus:border-charcoal focus:ring-charcoal/15"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          disabled={disabled}
          className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-charcoal/50 transition-colors hover:bg-cream hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-charcoal/20 disabled:cursor-not-allowed"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-terracotta">
          {error}
        </p>
      ) : null}
    </div>
  );
}
