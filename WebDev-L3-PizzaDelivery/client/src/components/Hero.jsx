import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import api from "../services/api.js";
import { formatLKR, getApiErrorMessage } from "../utils/formatters.js";
import PizzaImage from "./PizzaImage.jsx";

const FALLBACK_SLIDES = [
  { name: "Margherita Reale", price: 1450, imageUrl: "/images/pizzas/margherita-reale.jpg" },
  { name: "Four Cheese Formaggio", price: 1950, imageUrl: "/images/pizzas/four-cheese-formaggio.jpg" },
  { name: "Smoky BBQ Chicken", price: 2350, imageUrl: "/images/pizzas/smoky-bbq-chicken.jpg" },
];

export default function Hero() {
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [current, setCurrent] = useState(0);
  const [fading, setFading] = useState(false);
  const sectionRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get("/pizzas", { params: { featured: "true" } })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data?.pizzas) ? res.data.pizzas : [];
        if (list.length > 0) {
          setSlides(
            list.map((p) => ({
              name: p.name,
              price: p.price,
              imageUrl: p.imageUrl,
            }))
          );
          setCurrent(0);
        }
      })
      .catch(() => {
        /* keep fallback slides */
      });
    return () => {
      active = false;
    };
  }, []);

  const safeIndex = slides.length ? Math.min(current, slides.length - 1) : 0;
  const slide = slides[safeIndex] || FALLBACK_SLIDES[0];

  const goTo = useCallback(
    (index) => {
      if (slides.length === 0) return;
      const next = ((index % slides.length) + slides.length) % slides.length;
      if (next === safeIndex) return;
      setFading(true);
      window.setTimeout(() => {
        setCurrent(next);
        setFading(false);
      }, 150);
    },
    [slides.length, safeIndex]
  );

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(safeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(safeIndex + 1);
    }
  };

  const scrollToIntro = () => {
    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      ref={sectionRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="relative flex min-h-[calc(100vh-5rem)] max-h-[880px] flex-col items-center justify-center overflow-hidden bg-white px-4 py-12 outline-none sm:px-6"
    >
      <div
        className={`flex flex-col items-center transition-opacity duration-300 ${
          fading ? "opacity-0" : "opacity-100"
        }`}
      >
        <h1 className="select-none text-center font-serif text-[4.5rem] leading-none tracking-[0.06em] text-charcoal sm:text-[7rem] md:text-[9rem] lg:text-[11rem]">
          <span className="inline-block">P</span>
          <span className="inline-block">I</span>
          <span className="relative mx-1 inline-flex items-center align-middle sm:mx-2">
            <span className="relative inline-block h-[0.78em] w-[0.78em]">
              <PizzaImage
                variant="hero"
                src={slide.imageUrl}
                alt={slide.name}
                className="h-full w-full rounded-full object-cover shadow-[0_18px_40px_-12px_rgba(29,28,26,0.25)]"
                imgClassName="h-full w-full rounded-full object-cover"
              />
              {/* warm-wood peel handle silhouette */}
              <span
                aria-hidden="true"
                className="absolute left-1/2 top-full -translate-x-1/2 mt-1 h-10 w-2 rounded-sm bg-[#8B6F47]/80 shadow-sm"
              />
            </span>
          </span>
          <span className="inline-block">Z</span>
          <span className="inline-block">A</span>
        </h1>

        <p className="mt-4 text-center font-sans text-sm font-medium text-charcoal/80 sm:text-base">
          {slide.name}{" "}
          <span className="text-charcoal/40">•</span>{" "}
          <span className="tabular-nums">{formatLKR(slide.price)}</span>
        </p>

        <p className="mt-3 text-center text-[11px] tracking-[0.22em] text-charcoal/70 sm:text-xs">
          HANDCRAFTED WOOD-FIRED PIZZAS • CUSTOM ORDERING &amp; LIVE TRACKING
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={scrollToIntro} className="btn-primary h-12 px-7">
            ORDER NOW
          </button>
          <Link to="/build" className="btn-outline h-12 px-7">
            BUILD CUSTOM PIZZA →
          </Link>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Go to slide ${index + 1}`}
              aria-current={index === safeIndex}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                index === safeIndex ? "w-6 bg-terracotta" : "w-1.5 bg-warmBorder hover:bg-charcoal/40"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Controls */}
      <button
        type="button"
        onClick={() => goTo(safeIndex - 1)}
        aria-label="Previous featured pizza"
        className="absolute left-3 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full border border-warmBorder bg-white/90 p-2.5 text-charcoal transition-colors hover:border-charcoal md:flex lg:left-6"
      >
        <ChevronLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => goTo(safeIndex + 1)}
        aria-label="Next featured pizza"
        className="absolute right-3 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full border border-warmBorder bg-white/90 p-2.5 text-charcoal transition-colors hover:border-charcoal md:flex lg:right-6"
      >
        <ChevronRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {/* Mobile controls */}
      <div className="mt-4 flex items-center gap-3 md:hidden">
        <button
          type="button"
          onClick={() => goTo(safeIndex - 1)}
          aria-label="Previous featured pizza"
          className="inline-flex items-center justify-center rounded-full border border-warmBorder bg-white/90 p-2 text-charcoal transition-colors hover:border-charcoal"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => goTo(safeIndex + 1)}
          aria-label="Next featured pizza"
          className="inline-flex items-center justify-center rounded-full border border-warmBorder bg-white/90 p-2 text-charcoal transition-colors hover:border-charcoal"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
