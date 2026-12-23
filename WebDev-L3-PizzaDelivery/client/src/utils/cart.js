/**
 * Short human label for a cart line (used on the cart drawer and checkout).
 */
export function describeCartItem(item) {
  if (!item) {
    return "";
  }

  if (item.type === "signature") {
    return `${item.size || "Medium"} · Signature`;
  }

  const labels = item.labels || {};
  const parts = [
    item.size || "Medium",
    labels.baseName,
    labels.sauceName,
    labels.cheeseName,
    ...(Array.isArray(labels.vegetableNames) ? labels.vegetableNames : []),
  ].filter(Boolean);

  return parts.join(" · ");
}

/**
 * Convert cart lines into the exact payload POST /api/payment/create-order expects.
 * Prices are never sent: the backend rebuilds every line from the database.
 */
export function toOrderItemsPayload(items = []) {
  return items.map((item) => {
    if (item.type === "signature") {
      return {
        type: "signature",
        pizzaId: item.pizzaId,
        size: item.size,
        qty: item.qty,
      };
    }

    return {
      type: "custom",
      size: item.size,
      qty: item.qty,
      customSelection: {
        baseId: item.customSelection?.baseId,
        sauceId: item.customSelection?.sauceId,
        cheeseId: item.customSelection?.cheeseId,
        vegetableIds: item.customSelection?.vegetableIds || [],
      },
    };
  });
}
