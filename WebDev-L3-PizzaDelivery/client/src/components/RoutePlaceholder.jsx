import { useEffect, useState } from "react";
import api from "../services/api.js";

function ApiStatus() {
  const [status, setStatus] = useState({ state: "loading", data: null });

  useEffect(() => {
    let active = true;

    api
      .get("/health")
      .then(({ data }) => {
        if (active) {
          setStatus({ state: "online", data });
        }
      })
      .catch(() => {
        if (active) {
          setStatus({ state: "offline", data: null });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  if (status.state === "loading") {
    return (
      <div className="mt-8" role="status" aria-live="polite">
        <span className="inline-flex items-center gap-2 rounded-full border border-warmBorder bg-white px-4 py-1.5 text-xs font-medium text-charcoal/65">
          <span className="h-2 w-2 animate-pulse rounded-full bg-charcoal/40" aria-hidden="true" />
          Checking live API...
        </span>
      </div>
    );
  }

  if (status.state === "offline") {
    return (
      <div className="mt-8" role="status" aria-live="polite">
        <span className="inline-flex items-center gap-2 rounded-full border border-terracotta/30 bg-terracotta/10 px-4 py-1.5 text-xs font-medium text-terracotta">
          <span className="h-2 w-2 rounded-full bg-terracotta" aria-hidden="true" />
          API offline — start the server on port 5000.
        </span>
      </div>
    );
  }

  const data = status.data || {};
  const chips = [
    `DB: ${data.db || "unknown"}`,
    `Socket: ${data.socket || "unknown"}`,
    `Currency: ${data.currency || "LKR"}`,
    `Payments: ${data.paymentProvider || "payhere"}`,
    `PayHere: ${data.payhereConfigured ? "configured" : "not configured"}`,
  ];

  return (
    <div
      className="mt-8 flex flex-wrap items-center gap-2"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-2 rounded-full border border-basil/30 bg-basil/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-basil">
        <span className="h-1.5 w-1.5 rounded-full bg-basil" aria-hidden="true" />
        API online
      </span>
      {chips.map((chip) => (
        <span
          key={chip}
          className="rounded-full border border-warmBorder bg-white px-3 py-1 text-[11px] font-medium text-charcoal/70"
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

export default function RoutePlaceholder({
  eyebrow,
  title,
  description,
  showApiStatus = false,
  children,
}) {
  return (
    <section className="bg-cream">
      <div className="container-editorial py-20 sm:py-24">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-4 max-w-3xl font-serif text-4xl font-semibold leading-tight text-charcoal sm:text-5xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-charcoal/70">
            {description}
          </p>
        ) : null}
        {showApiStatus ? <ApiStatus /> : null}
        {children ? <div className="mt-10">{children}</div> : null}
      </div>
    </section>
  );
}
