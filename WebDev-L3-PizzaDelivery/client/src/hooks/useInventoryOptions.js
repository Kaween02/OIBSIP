import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

const EMPTY_OPTIONS = { bases: [], sauces: [], cheeses: [], vegetables: [] };

function normalizeOption(item, category) {
  if (!item || typeof item !== "object") {
    return null;
  }

  const rawId = item.id ?? item._id;
  if (rawId === undefined || rawId === null || String(rawId).trim() === "") {
    return null;
  }

  const price = Number(item.price);

  return {
    id: String(rawId),
    name: typeof item.name === "string" ? item.name : "",
    category: typeof item.category === "string" ? item.category : category,
    price: Number.isFinite(price) ? price : 0,
    description: typeof item.description === "string" ? item.description : "",
    inStock: item.inStock === true,
  };
}

function normalizeList(list, category) {
  if (!Array.isArray(list)) {
    return [];
  }

  return list
    .map((item) => normalizeOption(item, category))
    .filter(Boolean);
}

function normalizeOptions(data) {
  const source = data && typeof data === "object" ? data : {};

  return {
    bases: normalizeList(source.bases, "base"),
    sauces: normalizeList(source.sauces, "sauce"),
    cheeses: normalizeList(source.cheeses, "cheese"),
    vegetables: normalizeList(source.vegetables, "vegetable"),
  };
}

/**
 * Load the live Custom Pizza Builder options from the inventory API.
 * The returned lists always have the shape { bases, sauces, cheeses, vegetables }.
 */
export function useInventoryOptions() {
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError("");

    api
      .get("/inventory/options", { signal: controller.signal })
      .then(({ data }) => {
        if (!active) {
          return;
        }
        setOptions(normalizeOptions(data));
      })
      .catch((err) => {
        if (!active || err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return;
        }
        setOptions(EMPTY_OPTIONS);
        setError(
          getApiErrorMessage(err, "Could not load the builder options.")
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  return { options, loading, error, refetch };
}
