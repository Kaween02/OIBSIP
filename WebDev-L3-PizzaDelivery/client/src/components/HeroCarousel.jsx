import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export default function HeroCarousel({ pizzas = [] }) {
  const slides = useMemo(() => {
    const featured = pizzas.filter((pizza) => pizza.isFeaturedHero);
    const chosen = featured.length > 0 ? featured : pizzas.slice(0, 3);

    return [
      {
        id: "hero",
        image: "/images/hero-pizza.jpg",
        name: "Margherita Reale",
        alt: "Wood-fired Margherita pizza on a wooden pizza peel with fresh basil",
      },
      ...chosen.map((pizza) => ({
        id: pizza.id || pizza._id,
        image: pizza.imageUrl,
        name: pizza.name,
        alt: `${pizza.name} pizza`,
      })),
    ];
  }, [pizzas]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) {
      return undefined;
    }

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      return undefined;
    }

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6500);

    return () => clearInterval(timer);
  }, [slides.length]);

  const safeIndex = slides.length > 0 ? index % slides.length : 0;
  const active = slides[safeIndex];

  if (!active) {
    return null;
  }

  const goPrev = () =>
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  const arrowClass =
    "absolute top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-warmBorder bg-white/90 text-charcoal shadow-sm transition-colors duration-200 hover:border-charcoal hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40";

  return (
    <section className="relative overflow-hidden bg-white">
      <div className="container-editorial py-6 sm:py-10">
        <div className="relative mx-auto flex max-w-5xl flex-col items-center">
          <div className="relative flex w-full items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex select-none items-center justify-center font-serif text-[29vw] font-medium leading-none tracking-[0.08em] text-charcoal sm:text-[20vw] lg:text-[16rem]"
            >
              PIZZA
            </span>

            <img
              key={active.id}
              src={active.image}
              alt={active.alt}
              className="animate-hero-in relative z-10 w-[68vw] max-w-[300px] mix-blend-multiply brightness-105 contrast-[1.08] motion-reduce:animate-none sm:max-w-[400px] lg:max-w-[430px]"
            />

            <button
              type="button"
              onClick={goPrev}
              className={`${arrowClass} left-0 sm:left-4`}
              aria-label="Previous pizza"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className={`${arrowClass} right-0 sm:right-4`}
              aria-label="Next pizza"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            Slide {safeIndex + 1} of {slides.length}: {active.name}
          </p>

          <p className="mt-2 text-center font-serif text-[11px] font-medium uppercase tracking-[0.2em] text-charcoal/80 sm:text-xs">
            Handcrafted Wood-Fired Pizzas &bull; Live Veg Customizer &amp; Ordering
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/menu" className="btn-primary h-11 px-7">
              Order Now
            </Link>
            <Link to="/build" className="btn-outline h-11 px-7">
              Build Custom Pizza
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
