/**
 * Escape special regex characters so user search input is matched literally.
 */
export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Stock status label for an inventory item (admin view).
 */
export function getStockStatus(item) {
  if (item.stock === 0) {
    return "Out of Stock";
  }

  if (item.stock < item.lowStockThreshold) {
    return "Low Stock";
  }

  return "In Stock";
}

/**
 * A pizza is orderable only when its own flag is on and every item in its
 * recipe exists, is available, and has enough stock for the required qty.
 * Expects pizza.recipeInventoryRefs.item to be populated.
 */
export function computePizzaOrderable(pizza) {
  if (!pizza.inStock) {
    return false;
  }

  const refs = pizza.recipeInventoryRefs || [];

  if (refs.length === 0) {
    return pizza.inStock;
  }

  return refs.every((ref) => {
    const item = ref.item;
    return (
      item &&
      item.available === true &&
      typeof item.stock === "number" &&
      item.stock >= ref.qty
    );
  });
}
