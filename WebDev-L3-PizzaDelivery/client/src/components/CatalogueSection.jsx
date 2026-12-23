import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";
import PizzaCard from "./PizzaCard.jsx";

const CATEGORIES = ["All Pizzas", "Best Sellers", "Vegetarian", "Meat Lovers", "Signature"];

const pillClass = (active) =>
  `rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
    active
      ? "bg-charcoal text-white"
      : "bg-cream text-charcoal hover:bg-warmBorder/60"
  }`;

export default function CatalogueSection() {
  const [category, setCategory] = useState("All Pizzas");
  const [pizzas, setPizzas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (category !== "All Pizzas") params.category = category;
      const { data } = await api.get("/pizzas", { params });
      setPizzas(Array.isArray(data?.pizzas) ? data.pizzas : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not load the catalogue right now."));
      setPizzas([]);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section id="menu" className="bg-white py-20 lg:py-24 scroll-mt-20">
      <div className="container-editorial">
        <div className="text-center">
          <h2 className="font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            OUR PIZZA CATALOGUE
          </h2>
          <p className="mt-2 text-sm text-charcoal/60">
            Explore Our Signature Wood-Fired Varieties
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={pillClass(category === item)}
            >
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="animate-pulse overflow-hidden rounded-sm border border-warmBorder bg-white"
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
        ) : error ? (
          <div className="mt-8 rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-5 text-center">
            <p className="text-sm text-terracotta">{error}</p>
            <button
              type="button"
              onClick={load}
              className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
            >
              Retry
            </button>
          </div>
        ) : pizzas.length === 0 ? (
          <p className="mt-8 text-center text-sm text-charcoal/60">
            No pizzas in this category right now.
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {pizzas.map((pizza) => (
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
            Try Our 4-Step Custom Pizza Builder →
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
        </p>
      </div>
    </section>
  );
}
