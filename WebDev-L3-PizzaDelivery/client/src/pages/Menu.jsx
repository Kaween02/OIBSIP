import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Search, X } from "lucide-react";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";
import PizzaCard from "../components/PizzaCard.jsx";

const CATEGORIES = [
  "All Pizzas",
  "Best Sellers",
  "Vegetarian",
  "Meat Lovers",
  "Signature",
];

const pillClass = (active) =>
  `rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
    active
      ? "bg-charcoal text-white"
      : "border border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
  }`;

export default function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedSearch = searchParams.get("search") || "";

  const [query, setQuery] = useState(appliedSearch);
  const [category, setCategory] = useState("All Pizzas");
  const [pizzas, setPizzas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setQuery(appliedSearch);
  }, [appliedSearch]);

  const loadPizzas = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {};
      if (category !== "All Pizzas") {
        params.category = category;
      }
      if (appliedSearch.trim()) {
        params.search = appliedSearch.trim();
      }
      const { data } = await api.get("/pizzas", { params });
      setPizzas(Array.isArray(data?.pizzas) ? data.pizzas : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not load the menu right now."));
      setPizzas([]);
    } finally {
      setLoading(false);
    }
  }, [category, appliedSearch]);

  useEffect(() => {
    loadPizzas();
  }, [loadPizzas]);

  const submitSearch = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const nextQuery = query.trim();
    if (nextQuery) {
      next.set("search", nextQuery);
    } else {
      next.delete("search");
    }
    setSearchParams(next, { replace: true });
  };

  const clearSearch = () => {
    setQuery("");
    const next = new URLSearchParams(searchParams);
    next.delete("search");
    setSearchParams(next, { replace: true });
  };

  const hasFilters = category !== "All Pizzas" || Boolean(appliedSearch);

  const resetFilters = () => {
    setCategory("All Pizzas");
    clearSearch();
  };

  return (
    <>
      <section className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-12 sm:py-14">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">Our Menu</p>
              <h1 className="mt-3 font-serif text-4xl font-bold uppercase tracking-tight text-charcoal sm:text-5xl">
                Pizza Catalogue
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-charcoal/65">
                Signature pizzas and wood-fired favourites, baked fresh in
                LKR. Choose a size and add to your cart.
              </p>
            </div>

            <form
              onSubmit={submitSearch}
              role="search"
              className="flex w-full max-w-md items-center gap-2 rounded-md border border-warmBorder bg-white px-3"
            >
              <Search
                className="h-4 w-4 shrink-0 text-charcoal/45"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search pizzas..."
                aria-label="Search pizzas"
                className="h-11 min-w-0 flex-1 bg-transparent text-sm text-charcoal placeholder:text-charcoal/40 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-charcoal/50 transition-colors hover:bg-cream hover:text-charcoal"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}
              <button type="submit" className="btn-primary h-9 px-4 py-0 text-[10px]">
                Search
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="container-editorial py-10 sm:py-12">
          <div className="flex flex-wrap items-center gap-2">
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
            <Link to="/build" className={pillClass(false)}>
              Custom Built
            </Link>
          </div>

          {appliedSearch ? (
            <p className="mt-4 text-sm text-charcoal/60">
              Results for{" "}
              <span className="font-semibold text-charcoal">
                &ldquo;{appliedSearch}&rdquo;
              </span>
              {category !== "All Pizzas" ? ` in ${category}` : ""}.
            </p>
          ) : null}

          {loading ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
                <div
                  key={item}
                  className="animate-pulse overflow-hidden rounded-lg border border-warmBorder bg-white"
                >
                  <div className="aspect-[4/3] bg-cream" />
                  <div className="space-y-2 p-4">
                    <div className="h-4 w-3/4 rounded bg-cream" />
                    <div className="h-3 w-full rounded bg-cream" />
                    <div className="h-8 w-full rounded bg-cream" />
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
                onClick={loadPizzas}
                className="btn-outline mt-3 h-9 px-4 py-0 text-[11px]"
              >
                Try Again
              </button>
            </div>
          ) : pizzas.length === 0 ? (
            <div className="mt-8 rounded-lg border border-warmBorder bg-cream px-6 py-12 text-center">
              <p className="font-serif text-2xl font-semibold text-charcoal">
                No pizzas found
              </p>
              <p className="mt-2 text-sm text-charcoal/60">
                Try a different category or clear your search.
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-primary mt-5 h-10 px-5"
                >
                  Reset Filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {pizzas.map((pizza) => (
                <PizzaCard
                  key={pizza.id || pizza.slug}
                  pizza={pizza}
                  showSizeSelector
                />
              ))}
            </div>
          )}

          <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-lg border border-warmBorder bg-cream px-6 py-6 text-center sm:flex-row sm:text-left">
            <div>
              <p className="font-serif text-xl font-semibold text-charcoal">
                Want to build your own?
              </p>
              <p className="mt-1 text-sm text-charcoal/65">
                Pick a base, sauce, cheese, and vegetables in 4 quick steps.
              </p>
            </div>
            <Link to="/build" className="btn-dark h-11 px-6">
              Build Custom Pizza
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
