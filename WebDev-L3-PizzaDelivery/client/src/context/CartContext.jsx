import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SIZE_MULTIPLIERS, calculateCartTotals } from "../utils/formatters.js";

export const CART_STORAGE_KEY = "sc_cart";
export const MAX_QTY_PER_ITEM = 20;

const CartContext = createContext(null);

function normalizeSize(size) {
  return Object.prototype.hasOwnProperty.call(SIZE_MULTIPLIERS, size)
    ? size
    : "Medium";
}

function clampQty(value) {
  const numeric = Math.trunc(Number(value));
  if (!Number.isFinite(numeric) || numeric < 1) {
    return 1;
  }
  return Math.min(MAX_QTY_PER_ITEM, numeric);
}

/**
 * Deterministic line ids let repeat clicks merge into one cart line.
 */
export function buildSignatureLineId({ pizzaId, size }) {
  return `sig:${pizzaId}:${size}`;
}

export function buildCustomLineId({
  size,
  baseId,
  sauceId,
  cheeseId,
  vegetableIds = [],
}) {
  const sortedVegetables = [...(vegetableIds || [])].map(String).sort().join(",");
  return `cus:${size}:${baseId}:${sauceId}:${cheeseId}:${sortedVegetables}`;
}

function readStoredItems() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          typeof item.lineId === "string" &&
          item.lineId.length > 0 &&
          (item.type === "signature" || item.type === "custom")
      )
      .map((item) => ({ ...item, qty: clampQty(item.qty) }));
  } catch {
    return [];
  }
}

function upsertLine(items, line) {
  const index = items.findIndex((item) => item.lineId === line.lineId);

  if (index === -1) {
    return [...items, line];
  }

  return items.map((item, itemIndex) => {
    if (itemIndex !== index) {
      return item;
    }
    return { ...line, qty: clampQty(item.qty + line.qty) };
  });
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => readStoredItems());
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Persist the cart on every change.
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be blocked or full. Keep the in-memory cart working.
    }
  }, [items]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const addSignaturePizza = useCallback(
    ({ pizza, size = "Medium", qty = 1 } = {}) => {
      const rawPizzaId = pizza?._id || pizza?.id;
      if (!rawPizzaId) {
        return;
      }

      const pizzaId = String(rawPizzaId);
      const safeSize = normalizeSize(size);
      const basePrice = Number(pizza?.price ?? pizza?.basePrice ?? 0);
      const unitPrice = Math.max(
        0,
        Math.round((Number.isFinite(basePrice) ? basePrice : 0) * SIZE_MULTIPLIERS[safeSize])
      );

      const line = {
        lineId: buildSignatureLineId({ pizzaId, size: safeSize }),
        type: "signature",
        pizzaId,
        name: pizza?.name || "Signature Pizza",
        imageUrl: pizza?.imageUrl || pizza?.image || "",
        size: safeSize,
        qty: clampQty(qty),
        unitPrice,
      };

      setItems((prev) => upsertLine(prev, line));
    },
    []
  );

  const addCustomPizza = useCallback(
    ({
      customSelection,
      labels = {},
      size = "Medium",
      unitPrice = 0,
      qty = 1,
    } = {}) => {
      const baseId = customSelection?.baseId;
      const sauceId = customSelection?.sauceId;
      const cheeseId = customSelection?.cheeseId;

      if (!baseId || !sauceId || !cheeseId) {
        return;
      }

      const safeSize = normalizeSize(size);
      const vegetableIds = Array.isArray(customSelection?.vegetableIds)
        ? customSelection.vegetableIds.map(String)
        : [];
      const safePrice = Number(unitPrice);

      const line = {
        lineId: buildCustomLineId({
          size: safeSize,
          baseId: String(baseId),
          sauceId: String(sauceId),
          cheeseId: String(cheeseId),
          vegetableIds,
        }),
        type: "custom",
        size: safeSize,
        qty: clampQty(qty),
        unitPrice: Math.max(
          0,
          Math.round(Number.isFinite(safePrice) ? safePrice : 0)
        ),
        name: "Custom Wood-Fired Pizza",
        customSelection: {
          baseId: String(baseId),
          sauceId: String(sauceId),
          cheeseId: String(cheeseId),
          vegetableIds,
        },
        labels: {
          baseName: labels?.baseName || "",
          sauceName: labels?.sauceName || "",
          cheeseName: labels?.cheeseName || "",
          vegetableNames: Array.isArray(labels?.vegetableNames)
            ? labels.vegetableNames.map(String)
            : [],
        },
      };

      setItems((prev) => upsertLine(prev, line));
    },
    []
  );

  const updateQty = useCallback((lineId, nextQty) => {
    const parsed = Math.trunc(Number(nextQty));

    setItems((prev) => {
      if (!prev.some((item) => item.lineId === lineId)) {
        return prev;
      }

      if (!Number.isFinite(parsed) || parsed <= 0) {
        return prev.filter((item) => item.lineId !== lineId);
      }

      const clamped = Math.min(MAX_QTY_PER_ITEM, parsed);
      return prev.map((item) =>
        item.lineId === lineId ? { ...item, qty: clamped } : item
      );
    });
  }, []);

  const removeItem = useCallback((lineId) => {
    setItems((prev) => prev.filter((item) => item.lineId !== lineId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0),
    [items]
  );

  const pricingPreview = useMemo(() => calculateCartTotals(items), [items]);

  const value = useMemo(
    () => ({
      items,
      totalItems,
      pricingPreview,
      isCartOpen,
      openCart,
      closeCart,
      toggleCart,
      addSignaturePizza,
      addCustomPizza,
      updateQty,
      removeItem,
      clearCart,
    }),
    [
      items,
      totalItems,
      pricingPreview,
      isCartOpen,
      openCart,
      closeCart,
      toggleCart,
      addSignaturePizza,
      addCustomPizza,
      updateQty,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside a CartProvider.");
  }

  return context;
}
