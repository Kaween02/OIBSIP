import { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api.js";
import { formatLKR, getApiErrorMessage } from "../../utils/formatters.js";
import AdminStatusBadge from "./AdminStatusBadge.jsx";
import InventoryFormModal from "./InventoryFormModal.jsx";

const CATEGORY_CARDS = [
  { value: "all", label: "All Items", countKey: null },
  { value: "base", label: "Bases", countKey: "base" },
  { value: "sauce", label: "Sauces", countKey: "sauce" },
  { value: "cheese", label: "Cheeses", countKey: "cheese" },
  { value: "vegetable", label: "Vegetables", countKey: "vegetable" },
];

const STATUS_CHIPS = [
  { value: "", label: "All", countKey: null },
  { value: "in", label: "In Stock", countKey: "inStockCount" },
  { value: "low", label: "Low Stock", countKey: "lowStockCount" },
  { value: "out", label: "Out of Stock", countKey: "outOfStockCount" },
];

const CATEGORY_LABELS = {
  base: "Base",
  sauce: "Sauce",
  cheese: "Cheese",
  vegetable: "Vegetable",
};

const CATEGORY_ORDER = { base: 0, sauce: 1, cheese: 2, vegetable: 3 };

const DEFAULT_SUMMARY = {
  totalItems: 0,
  inStockCount: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  byCategory: { base: 0, sauce: 0, cheese: 0, vegetable: 0 },
};

function normalizeStatusParam(value) {
  return ["in", "low", "out"].includes(value) ? value : "";
}

export default function AdminInventoryTab({
  initialStatus = "all",
  jumpNonce = 0,
  refreshNonce = 0,
  onOverviewChanged,
}) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState(() =>
    normalizeStatusParam(initialStatus)
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [modalState, setModalState] = useState(null);
  const [restockBusy, setRestockBusy] = useState({});
  const [togglingId, setTogglingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState("");

  const requestSeqRef = useRef(0);
  const hasMountedRef = useRef(false);

  // A jump from the overview/top bar resets filters and applies the URL status.
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setStatusFilter(normalizeStatusParam(initialStatus));
    setCategoryFilter("all");
    setSearchInput("");
    setDebouncedSearch("");
  }, [jumpNonce, initialStatus]);

  // Debounce the live search input.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadInventory = useCallback(
    async ({ silent = false } = {}) => {
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;

      if (!silent) {
        setLoading(true);
      }

      try {
        const params = {};
        if (categoryFilter !== "all") params.category = categoryFilter;
        if (statusFilter) params.status = statusFilter;
        if (debouncedSearch) params.search = debouncedSearch;

        const { data } = await api.get("/admin/inventory", { params });
        if (seq !== requestSeqRef.current) {
          return;
        }

        setItems(Array.isArray(data?.items) ? data.items : []);
        setSummary({
          ...DEFAULT_SUMMARY,
          ...(data?.summary || {}),
          byCategory: {
            ...DEFAULT_SUMMARY.byCategory,
            ...(data?.summary?.byCategory || {}),
          },
        });
        setLoadError("");
      } catch (err) {
        if (seq !== requestSeqRef.current) {
          return;
        }
        const message = getApiErrorMessage(
          err,
          "Could not load the inventory."
        );
        if (silent) {
          toast.error(message);
        } else {
          setLoadError(message);
        }
      } finally {
        if (seq === requestSeqRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [categoryFilter, statusFilter, debouncedSearch]
  );

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const loadInventoryRef = useRef(loadInventory);
  useEffect(() => {
    loadInventoryRef.current = loadInventory;
  }, [loadInventory]);

  // Workspace top-bar refresh signal.
  useEffect(() => {
    if (refreshNonce > 0) {
      loadInventoryRef.current?.({ silent: true });
    }
  }, [refreshNonce]);

  const handleRefresh = async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await Promise.all([
        loadInventoryRef.current?.({ silent: true }),
        Promise.resolve(onOverviewChanged?.()),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const clearFilters = () => {
    setCategoryFilter("all");
    setStatusFilter("");
    setSearchInput("");
    setDebouncedSearch("");
  };

  const handleSaved = (savedItem, mode) => {
    setActionError("");
    toast.success(
      mode === "edit"
        ? `${savedItem?.name || "Ingredient"} updated.`
        : `${savedItem?.name || "Ingredient"} added to inventory.`
    );
    loadInventoryRef.current?.({ silent: true });
    onOverviewChanged?.();
  };

  const handleQuickRestock = async (item, delta) => {
    if (restockBusy[item.id] !== undefined) {
      return;
    }
    if (delta < 0 && item.stock <= 0) {
      return;
    }

    setRestockBusy((prev) => ({ ...prev, [item.id]: delta }));

    try {
      // Quick restock always sends stockDelta only.
      const { data } = await api.patch(`/admin/inventory/${item.id}`, {
        stockDelta: delta,
      });
      const updated = data?.item;
      if (updated) {
        setItems((prev) =>
          prev.map((entry) => (entry.id === updated.id ? updated : entry))
        );
      }
      toast.success(
        `${item.name} stock ${delta > 0 ? "+" : ""}${delta} → ${
          updated?.stock ?? item.stock + delta
        }.`
      );
      await Promise.all([
        Promise.resolve(loadInventoryRef.current?.({ silent: true })),
        Promise.resolve(onOverviewChanged?.()),
      ]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not update stock."));
    } finally {
      setRestockBusy((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleToggleAvailable = async (item) => {
    if (togglingId) {
      return;
    }

    setTogglingId(item.id);

    try {
      const { data } = await api.patch(`/admin/inventory/${item.id}`, {
        available: !item.available,
      });
      const updated = data?.item;
      if (updated) {
        setItems((prev) =>
          prev.map((entry) => (entry.id === updated.id ? updated : entry))
        );
      }
      const nextAvailable = updated?.available ?? !item.available;
      toast.success(
        `${item.name} is now ${nextAvailable ? "available" : "unavailable"}.`
      );
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Could not update availability.")
      );
    } finally {
      setTogglingId("");
    }
  };

  const handleDelete = async (item) => {
    if (deletingId) {
      return;
    }

    setDeletingId(item.id);
    setActionError("");

    try {
      await api.delete(`/admin/inventory/${item.id}`);
      toast.success(`${item.name} deleted from inventory.`);
      setDeleteConfirmId("");
      await Promise.all([
        Promise.resolve(loadInventoryRef.current?.({ silent: true })),
        Promise.resolve(onOverviewChanged?.()),
      ]);
    } catch (err) {
      const message = getApiErrorMessage(
        err,
        "Could not delete the inventory item."
      );
      setActionError(message);
      toast.error(message);
      setDeleteConfirmId("");
    } finally {
      setDeletingId("");
    }
  };

  const sortedItems = [...items].sort((a, b) => {
    const orderA = CATEGORY_ORDER[a.category] ?? 9;
    const orderB = CATEGORY_ORDER[b.category] ?? 9;
    if (orderA !== orderB) return orderA - orderB;
    return String(a.name).localeCompare(String(b.name));
  });

  const categoryCount = (card) =>
    card.value === "all"
      ? summary.totalItems ?? 0
      : summary.byCategory?.[card.value] ?? 0;

  const filtersActive =
    categoryFilter !== "all" || Boolean(statusFilter) || Boolean(searchInput);

  return (
    <div className="space-y-5">
      {/* Top actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-charcoal">
            Stock Levels
          </h2>
          <p className="mt-1 text-xs text-charcoal/55">
            {summary.totalItems ?? 0} ingredient
            {(summary.totalItems ?? 0) === 1 ? "" : "s"} ·{" "}
            {summary.inStockCount ?? 0} healthy · {summary.lowStockCount ?? 0}{" "}
            low · {summary.outOfStockCount ?? 0} out of stock
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-outline h-10 px-4 py-0 text-[11px]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setModalState({ mode: "create", item: null })}
            className="btn-primary h-10 px-4 py-0 text-[11px]"
          >
            <Plus
              className="h-4 w-4"
              strokeWidth={2}
              aria-hidden="true"
            />
            Add Ingredient
          </button>
        </div>
      </div>

      {/* Category summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CATEGORY_CARDS.map((card) => {
          const active = categoryFilter === card.value;
          return (
            <button
              key={card.value}
              type="button"
              onClick={() => setCategoryFilter(card.value)}
              aria-pressed={active}
              className={`rounded-sm border p-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
                active
                  ? "border-terracotta bg-terracotta/5"
                  : "border-warmBorder bg-white hover:border-charcoal/30"
              }`}
            >
              <p
                className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                  active ? "text-terracotta" : "text-charcoal/50"
                }`}
              >
                {card.label}
              </p>
              <p className="mt-1 font-sans text-2xl font-semibold tabular-nums text-charcoal">
                {categoryCount(card)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Status chips + live search */}
      <div className="flex flex-col gap-3 rounded-sm border border-warmBorder bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter inventory by stock status"
        >
          {STATUS_CHIPS.map((chip) => {
            const active = statusFilter === chip.value;
            const count = chip.countKey ? summary[chip.countKey] ?? 0 : null;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setStatusFilter(chip.value)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 ${
                  active
                    ? "border-charcoal bg-charcoal text-white"
                    : "border-warmBorder bg-white text-charcoal/70 hover:border-charcoal hover:text-charcoal"
                }`}
              >
                {chip.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 font-sans text-[10px] font-semibold tabular-nums ${
                    active
                      ? "bg-white/15 text-white"
                      : "bg-cream text-charcoal/55"
                  }`}
                >
                  {count === null ? summary.totalItems ?? 0 : count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/35"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="inventory-search" className="sr-only">
            Search ingredients
          </label>
          <input
            id="inventory-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search ingredients..."
            className="h-10 w-full rounded-md border border-warmBorder bg-white pl-9 pr-3 text-sm text-charcoal placeholder:text-charcoal/40 focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/15"
          />
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm leading-relaxed text-terracotta"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="text-[11px] font-semibold uppercase tracking-[0.12em] text-terracotta underline underline-offset-2 hover:text-terracottaDark"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => loadInventory()}
            className="btn-outline h-8 px-3 py-0 text-[10px]"
          >
            Try Again
          </button>
        </div>
      ) : null}

      {/* Inventory table */}
      <section className="overflow-hidden rounded-sm border border-warmBorder bg-white shadow-sm">
        {loading && items.length === 0 ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 animate-pulse rounded-sm bg-cream"
              />
            ))}
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-charcoal/55">
              No ingredients match these filters.
            </p>
            {filtersActive ? (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-outline mt-4 h-9 px-4 py-0 text-[11px]"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalState({ mode: "create", item: null })}
                className="btn-primary mt-4 h-9 px-4 py-0 text-[11px]"
              >
                <Plus
                  className="h-3.5 w-3.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Add Ingredient
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-xs">
              <thead>
                <tr className="border-b border-warmBorder bg-cream/60 text-[10px] uppercase tracking-[0.14em] text-charcoal/50">
                  <th className="px-4 py-3 font-semibold">Ingredient</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Price (LKR)</th>
                  <th className="px-4 py-3 font-semibold">Stock / Threshold</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Quick Restock</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmBorder/70">
                {sortedItems.map((item) => {
                  const threshold = Number(item.lowStockThreshold) || 0;
                  const stock = Number(item.stock) || 0;
                  const reference = Math.max(1, threshold * 2);
                  const barPercent = Math.max(
                    0,
                    Math.min(100, Math.round((stock / reference) * 100))
                  );
                  const healthy = stock >= threshold;
                  const pendingDelta = restockBusy[item.id];
                  const restockRowBusy = pendingDelta !== undefined;
                  const confirmingDelete = deleteConfirmId === item.id;
                  const deleteBusy = deletingId === item.id;
                  const toggleBusy = togglingId === item.id;

                  return (
                    <tr key={item.id} className="align-middle">
                      <td className="max-w-[240px] px-4 py-3.5">
                        <p className="font-semibold text-charcoal">
                          {item.name}
                        </p>
                        {item.description ? (
                          <p
                            className="mt-0.5 line-clamp-1 text-[11px] text-charcoal/45"
                            title={item.description}
                          >
                            {item.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal/60">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-sans tabular-nums text-charcoal/80">
                        {formatLKR(item.price)}
                      </td>
                      <td className="min-w-[150px] px-4 py-3.5">
                        <p className="font-sans text-xs tabular-nums text-charcoal/75">
                          <span className="font-semibold text-charcoal">
                            {stock}
                          </span>{" "}
                          / {threshold}
                        </p>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-warmBorder/70">
                          <div
                            className={`h-full rounded-full ${
                              healthy ? "bg-basil" : "bg-terracotta"
                            }`}
                            style={{ width: `${barPercent}%` }}
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <AdminStatusBadge kind="stock" value={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div
                          className="flex items-center gap-1.5"
                          role="group"
                          aria-label={`Quick restock for ${item.name}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleQuickRestock(item, -1)}
                            disabled={restockRowBusy || stock === 0}
                            aria-label={`Decrease stock of ${item.name} by 1`}
                            className="inline-flex h-8 min-w-[34px] items-center justify-center rounded-md border border-warmBorder bg-white px-2 text-[11px] font-semibold text-charcoal/75 transition-colors hover:border-charcoal hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickRestock(item, 10)}
                            disabled={restockRowBusy}
                            aria-label={`Increase stock of ${item.name} by 10`}
                            className="inline-flex h-8 min-w-[40px] items-center justify-center rounded-md border border-basil/30 bg-basil/5 px-2 text-[11px] font-semibold text-basil transition-colors hover:bg-basil/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-basil/40 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickRestock(item, 25)}
                            disabled={restockRowBusy}
                            aria-label={`Increase stock of ${item.name} by 25`}
                            className="inline-flex h-8 min-w-[40px] items-center justify-center rounded-md border border-basil/30 bg-basil/5 px-2 text-[11px] font-semibold text-basil transition-colors hover:bg-basil/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-basil/40 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +25
                          </button>
                          {restockRowBusy ? (
                            <Loader2
                              className="h-4 w-4 animate-spin text-terracotta"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({ mode: "edit", item })
                            }
                            disabled={deleteBusy}
                            aria-label={`Edit ${item.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-warmBorder bg-white px-2.5 text-[11px] font-semibold text-charcoal/75 transition-colors hover:border-charcoal hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Pencil
                              className="h-3 w-3"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            Edit
                          </button>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(item.available)}
                            aria-label={`Toggle availability for ${item.name}`}
                            onClick={() => handleToggleAvailable(item)}
                            disabled={toggleBusy || deleteBusy}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-charcoal/60 transition-colors hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                item.available ? "bg-basil" : "bg-charcoal/20"
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                  item.available
                                    ? "translate-x-[18px]"
                                    : "translate-x-0.5"
                                }`}
                                aria-hidden="true"
                              />
                            </span>
                            {item.available ? "Available" : "Unavailable"}
                          </button>

                          {confirmingDelete ? (
                            <span
                              className="inline-flex items-center gap-1.5"
                              role="group"
                              aria-label={`Confirm delete ${item.name}`}
                            >
                              <span className="text-[11px] font-medium text-terracotta">
                                Delete?
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDelete(item)}
                                disabled={deleteBusy}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-terracotta px-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {deleteBusy ? (
                                  <Loader2
                                    className="h-3 w-3 animate-spin"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                ) : null}
                                {deleteBusy ? "Deleting" : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId("")}
                                disabled={deleteBusy}
                                className="inline-flex h-8 items-center rounded-md border border-warmBorder bg-white px-2 text-[10px] font-semibold text-charcoal/65 transition-colors hover:border-charcoal hover:text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(item.id)}
                              disabled={deleteBusy}
                              aria-label={`Delete ${item.name}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-terracotta/25 bg-white px-2.5 text-[11px] font-semibold text-terracotta transition-colors hover:border-terracotta hover:bg-terracotta/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2
                                className="h-3 w-3"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalState ? (
        <InventoryFormModal
          open
          mode={modalState.mode}
          item={modalState.item}
          onClose={() => setModalState(null)}
          onSaved={handleSaved}
        />
      ) : null}
    </div>
  );
}
