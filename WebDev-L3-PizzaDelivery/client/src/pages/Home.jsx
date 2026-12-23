import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChefHat,
  CreditCard,
  Leaf,
  Wheat,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useCart } from "../context/CartContext.jsx";
import {
  SIZE_MULTIPLIERS,
  calculateCartTotals,
  formatLKR,
  getApiErrorMessage,
} from "../utils/formatters.js";
import HeroCarousel from "../components/HeroCarousel.jsx";
import PizzaCard from "../components/PizzaCard.jsx";
import OrderTracker from "../components/OrderTracker.jsx";

const CATEGORY_PILLS = [
  "All Pizzas",
  "Best Sellers",
  "Vegetarian",
  "Meat Lovers",
  "Custom Built",
];

const HOME_PIZZA_ORDER = [
  "margherita-reale",
  "four-cheese-formaggio",
  "garden-pesto-supreme",
  "smoky-bbq-chicken",
];

const CRAFT_CARDS = [
  {
    icon: Wheat,
    title: "Artisan Crusts",
    text: "Slow-fermented 48-hour dough, 5 base options.",
  },
  {
    icon: Leaf,
    title: "Fresh Toppings",
    text: "Daily sourced garden vegetables & cheeses.",
  },
  {
    icon: ChefHat,
    title: "Custom Pizza Builder",
    text: "Select your exact base, sauce, cheese & veggies.",
  },
];

const pillClass = (active) =>
  `rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
    active
      ? "bg-charcoal text-white"
      : "border border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
  }`;

export default function HomePage() {
  const navigate = useNavigate();
  const { totalItems } = useCart();

  const [pizzas, setPizzas] = useState([]);
  const [builderOptions, setBuilderOptions] = useState(null);
  const [loadingPizzas, setLoadingPizzas] = useState(true);
  const [menuError, setMenuError] = useState("");
  const [category, setCategory] = useState("All Pizzas");

  useEffect(() => {
    let active = true;

    Promise.all([api.get("/pizzas"), api.get("/inventory/options")])
      .then(([pizzaRes, optionsRes]) => {
        if (!active) {
          return;
        }
        setPizzas(Array.isArray(pizzaRes.data?.pizzas) ? pizzaRes.data.pizzas : []);
        setBuilderOptions(optionsRes.data || null);
      })
      .catch((error) => {
        if (active) {
          setMenuError(
            getApiErrorMessage(error, "Could not load the menu right now.")
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoadingPizzas(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const orderedPizzas = useMemo(() => {
    const priority = new Map(
      HOME_PIZZA_ORDER.map((slug, index) => [slug, index])
    );
    return [...pizzas].sort((a, b) => {
      const aRank = priority.has(a.slug) ? priority.get(a.slug) : HOME_PIZZA_ORDER.length;
      const bRank = priority.has(b.slug) ? priority.get(b.slug) : HOME_PIZZA_ORDER.length;
      return aRank - bRank;
    });
  }, [pizzas]);

  const visiblePizzas = useMemo(() => {
    const list =
      category === "All Pizzas"
        ? orderedPizzas
        : orderedPizzas.filter((pizza) => pizza.category === category);
    return list.slice(0, 4);
  }, [orderedPizzas, category]);

  const builderDefault = useMemo(() => {
    if (!builderOptions) {
      return null;
    }

    const pick = (list = []) => list.find((item) => item.inStock) || list[0] || null;
    const base = pick(builderOptions.bases);
    const sauce = pick(builderOptions.sauces);
    const cheese = pick(builderOptions.cheeses);
    const vegetables = (builderOptions.vegetables || [])
      .filter((item) => item.inStock)
      .slice(0, 3);

    if (!base || !sauce || !cheese) {
      return null;
    }

    const rawPrice =
      base.price +
      sauce.price +
      cheese.price +
      vegetables.reduce((sum, item) => sum + item.price, 0);
    const unitPrice = Math.round(rawPrice * SIZE_MULTIPLIERS.Medium);
    const totals = calculateCartTotals([{ unitPrice, qty: 1 }]);

    return { base, sauce, cheese, vegetables, unitPrice, totals };
  }, [builderOptions]);

  const handlePreviewPay = () => {
    if (totalItems > 0) {
      navigate("/checkout");
      return;
    }
    toast("Build your pizza first, then pay with PayHere.");
    navigate("/build");
  };

  const steps = builderDefault
    ? [
        { label: "Step 1: Base", value: builderDefault.base.name },
        { label: "Step 2: Sauce", value: builderDefault.sauce.name },
        { label: "Step 3: Cheese", value: builderDefault.cheese.name },
        {
          label: "Step 4: Veggies",
          value:
            builderDefault.vegetables.map((item) => item.name).join(", ") ||
            "No vegetables",
        },
      ]
    : [];

  return (
    <>
      {/* Hero carousel */}
      <HeroCarousel pizzas={pizzas} />

      {/* About Our Craft */}
      <section
        id="about"
        className="scroll-mt-32 border-y border-warmBorder bg-cream"
      >
        <span id="story" aria-hidden="true" />
        <div className="container-editorial py-14 sm:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-charcoal/55">
              About Our Craft
            </p>
            <h2 className="mt-3 font-serif text-3xl font-bold leading-tight text-charcoal sm:text-4xl">
              Wood-Fired Tradition, Crafted by Hand
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-charcoal/70">
              At Slice &amp; Craft, pizza making is an art. We use 48-hour
              slow-fermented dough, house-simmered San Marzano tomato sauces,
              and fresh local ingredients, baked at 800&deg;F in authentic stone
              ovens.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {CRAFT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="flex items-center gap-3 rounded-md border border-warmBorder bg-white px-4 py-4 shadow-sm"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream text-terracotta">
                    <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-charcoal">
                      {card.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-charcoal/60">
                      {card.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Our Pizza Catalogue */}
      <section className="bg-white">
        <div className="container-editorial py-14 sm:py-16">
          <div className="text-center">
            <h2 className="font-serif text-3xl font-bold uppercase tracking-tight text-charcoal sm:text-4xl">
              Our Pizza Catalogue
            </h2>
            <p className="mt-2 text-sm text-charcoal/60">
              Explore Our Signature Wood-Fired Varieties
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {CATEGORY_PILLS.map((item) =>
              item === "Custom Built" ? (
                <Link key={item} to="/build" className={pillClass(false)}>
                  {item}
                </Link>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  aria-pressed={category === item}
                  className={pillClass(category === item)}
                >
                  {item}
                </button>
              )
            )}
          </div>

          {loadingPizzas ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse overflow-hidden rounded-lg border border-warmBorder bg-white"
                >
                  <div className="aspect-[4/3] bg-cream" />
                  <div className="space-y-2 p-4">
                    <div className="h-4 w-3/4 rounded bg-cream" />
                    <div className="h-3 w-full rounded bg-cream" />
                    <div className="h-10 w-full rounded bg-cream" />
                  </div>
                </div>
              ))}
            </div>
          ) : menuError ? (
            <p className="mt-8 rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-center text-sm text-terracotta">
              {menuError}
            </p>
          ) : visiblePizzas.length === 0 ? (
            <p className="mt-8 text-center text-sm text-charcoal/60">
              No pizzas in this category right now. Try another filter.
            </p>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visiblePizzas.map((pizza) => (
                <PizzaCard key={pizza.id || pizza.slug} pizza={pizza} />
              ))}
            </div>
          )}

          <p className="mt-8 text-center text-xs text-charcoal/60">
            Looking for your own creation?{" "}
            <Link
              to="/build"
              className="inline-flex items-center gap-1 font-semibold text-terracotta transition-colors hover:text-terracottaDark"
            >
              Try Our 4-Step Custom Pizza Builder
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      {/* Custom Pizza Builder & Checkout preview */}
      <section
        id="builder"
        className="scroll-mt-32 border-y border-warmBorder bg-cream"
      >
        <div className="container-editorial py-14 sm:py-16">
          <div className="text-center">
            <h2 className="font-serif text-3xl font-bold uppercase tracking-tight text-charcoal sm:text-4xl">
              Custom Pizza Builder &amp; Checkout
            </h2>
            <p className="mt-2 text-sm text-charcoal/60">
              Interactive Customizer, PayHere Sandbox Checkout &amp; Real-Time
              Tracking
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* Builder steps card */}
            <div className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-serif text-lg font-semibold text-charcoal">
                  4-Step Interactive Pizza Builder
                </h3>
                <Link
                  to="/build"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta transition-colors hover:text-terracottaDark"
                >
                  Customize
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>

              {steps.length > 0 ? (
                <>
                  <ol className="mt-4 space-y-2.5">
                    {steps.map((step) => (
                      <li
                        key={step.label}
                        className="flex items-center justify-between gap-3 rounded-md border border-warmBorder bg-cream/60 px-3.5 py-3"
                      >
                        <p className="text-xs leading-relaxed text-charcoal/75">
                          <span className="font-semibold text-charcoal">
                            {step.label}:
                          </span>{" "}
                          {step.value}
                        </p>
                        <Check
                          className="h-4 w-4 shrink-0 text-basil"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                      </li>
                    ))}
                  </ol>

                  <div className="mt-4 flex items-center justify-between border-t border-warmBorder pt-4">
                    <p className="font-serif text-sm font-semibold text-charcoal">
                      Custom Medium Pizza
                    </p>
                    <p className="text-sm font-semibold text-charcoal">
                      {formatLKR(builderDefault.unitPrice)}
                    </p>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-sm text-charcoal/60">
                  Loading builder options...
                </p>
              )}
            </div>

            {/* Order summary + checkout preview card */}
            <div className="rounded-lg border border-warmBorder bg-white p-5 shadow-sm sm:p-6">
              <h3 className="font-serif text-lg font-semibold text-charcoal">
                Order Summary &amp; PayHere Checkout{" "}
                <span className="font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-terracotta">
                  [Test Mode]
                </span>
              </h3>

              {builderDefault ? (
                <>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between gap-3 text-charcoal/75">
                      <dt>Custom Medium Pizza</dt>
                      <dd>{formatLKR(builderDefault.totals.subtotal)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 text-charcoal/75">
                      <dt>Tax (5%)</dt>
                      <dd>{formatLKR(builderDefault.totals.tax)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 text-charcoal/75">
                      <dt>Delivery Fee</dt>
                      <dd>
                        {builderDefault.totals.deliveryFee === 0 ? (
                          <span className="font-semibold text-basil">FREE</span>
                        ) : (
                          formatLKR(builderDefault.totals.deliveryFee)
                        )}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 border-t border-warmBorder pt-3">
                      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                        Total
                      </dt>
                      <dd className="text-xl font-semibold text-charcoal">
                        {formatLKR(builderDefault.totals.totalAmount)}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={handlePreviewPay}
                    className="btn-dark mt-4 h-11 w-full px-4 text-[11px]"
                  >
                    <CreditCard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Pay with PayHere
                    <span className="text-white/60">[Test Mode]</span>
                  </button>
                  <p className="mt-2 text-center text-[11px] leading-relaxed text-charcoal/50">
                    Sandbox checkout: use test card 4916 2175 0161 1292 with any
                    future expiry and CVV.
                  </p>
                </>
              ) : (
                <p className="mt-4 text-sm text-charcoal/60">
                  Loading order preview...
                </p>
              )}

              <div className="mt-5 border-t border-warmBorder pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal/70">
                    Real-Time Tracker
                  </p>
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-charcoal/45">
                    Est. 15 Mins
                  </span>
                </div>
                <div className="mt-4">
                  <OrderTracker status="In Kitchen" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
