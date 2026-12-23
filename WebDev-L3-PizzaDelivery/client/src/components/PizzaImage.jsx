import { useEffect, useState } from "react";
import { UtensilsCrossed } from "lucide-react";

export default function PizzaImage({
  src,
  alt = "",
  className = "",
  imgClassName = "",
  variant = "card",
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const loading = variant === "hero" ? "eager" : "lazy";

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-cream ${className}`}
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-warmBorder bg-white text-terracotta/70">
            <UtensilsCrossed className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          {alt ? (
            <span className="max-w-[80%] font-serif text-xs text-charcoal/60">
              {alt}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={`${imgClassName} ${className}`.trim()}
    />
  );
}
