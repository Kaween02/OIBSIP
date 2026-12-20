import { useEffect, useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(
  /\/+$/,
  ""
);

export default function App() {
  const [health, setHealth] = useState({ state: "loading", message: "Checking API…" });

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    fetch(`${API_URL}/health`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.status === "ok") {
          setHealth({ state: "online", message: "API online" });
        } else {
          setHealth({ state: "offline", message: "API returned an unexpected response" });
        }
      })
      .catch(() => {
        setHealth({ state: "offline", message: "API offline" });
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const badgeStyles = {
    loading: "border-warmBorder bg-white text-charcoal/70",
    online: "border-basil/30 bg-basil/10 text-basil",
    offline: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  }[health.state];

  const dotStyles = {
    loading: "bg-charcoal/40 animate-pulse",
    online: "bg-basil",
    offline: "bg-terracotta",
  }[health.state];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
        Wood-Fired · Handcrafted · Delivered
      </p>

      <h1 className="font-serif text-5xl font-semibold leading-tight text-charcoal sm:text-7xl">
        Slice &amp; Craft
      </h1>

      <p className="mt-5 max-w-md text-base leading-relaxed text-charcoal/70">
        Build your pizza from base to finishing touch. We fire it fresh and bring it
        to your door.
      </p>

      <div
        className={`mt-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium ${badgeStyles}`}
        role="status"
        aria-live="polite"
      >
        <span className={`h-2 w-2 rounded-full ${dotStyles}`} aria-hidden="true" />
        {health.message}
      </div>
    </main>
  );
}
