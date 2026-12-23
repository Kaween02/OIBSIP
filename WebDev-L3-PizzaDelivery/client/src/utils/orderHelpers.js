import { SIZE_MULTIPLIERS } from "./formatters.js";

export const ORDER_STAGES = [
  "Order Received",
  "In Kitchen",
  "Sent to Delivery",
];

export function getOrderId(order) {
  return order?._id || order?.id || "";
}

export function getStageIndex(status) {
  const index = ORDER_STAGES.indexOf(status);
  return index === -1 ? 0 : index;
}

const orderDateFormatter = new Intl.DateTimeFormat("en-LK", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatOrderDateTime(iso) {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return orderDateFormatter.format(date);
}

export const PAYMENT_STATUS_META = {
  pending: {
    label: "Pending Confirmation",
    className: "border-warmBorder bg-cream text-charcoal/70",
  },
  paid: {
    label: "Paid",
    className: "border-basil/30 bg-basil/10 text-basil",
  },
  failed: {
    label: "Payment Failed",
    className: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-warmBorder bg-cream text-charcoal/55",
  },
  chargedback: {
    label: "Charged Back",
    className: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  },
};

/**
 * Convert CartContext lines into the minimal create-order payload.
 * UI-only fields and every client price/name/total are stripped.
 */
export function buildCartPayloadItems(cartItems = []) {
  if (!Array.isArray(cartItems)) {
    return [];
  }

  return cartItems
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const qty = Math.trunc(Number(item.qty));
      if (!Number.isFinite(qty) || qty < 1) {
        return null;
      }

      if (item.type === "signature") {
        const pizzaId = item.pizzaId;
        if (!pizzaId) {
          return null;
        }
        return {
          type: "signature",
          pizzaId: String(pizzaId),
          size: item.size,
          qty,
        };
      }

      if (item.type === "custom") {
        const selection = item.customSelection || {};
        const baseId = selection.baseId;
        const sauceId = selection.sauceId;
        const cheeseId = selection.cheeseId;

        if (!baseId || !sauceId || !cheeseId) {
          return null;
        }

        const vegetableIds = Array.isArray(selection.vegetableIds)
          ? selection.vegetableIds.map(String)
          : [];

        return {
          type: "custom",
          size: item.size,
          qty,
          customSelection: {
            baseId: String(baseId),
            sauceId: String(sauceId),
            cheeseId: String(cheeseId),
            vegetableIds,
          },
        };
      }

      return null;
    })
    .filter(Boolean);
}

/**
 * Readable one-line summary for an order item's customSelection snapshots.
 */
export function formatCustomSummary(customSelection) {
  if (!customSelection || typeof customSelection !== "object") {
    return "";
  }

  const core = [
    customSelection.base?.name,
    customSelection.sauce?.name,
    customSelection.cheese?.name,
  ].filter(Boolean);

  const vegetables = Array.isArray(customSelection.vegetables)
    ? customSelection.vegetables.map((veg) => veg?.name).filter(Boolean)
    : [];

  const coreText = core.join(" • ");

  if (vegetables.length > 0) {
    return coreText
      ? `${coreText} • ${vegetables.join(", ")}`
      : vegetables.join(", ");
  }

  return coreText;
}

function readSnapshotId(snapshot) {
  if (!snapshot) {
    return "";
  }
  const raw = snapshot.item ?? snapshot;
  if (!raw) {
    return "";
  }
  if (typeof raw === "object") {
    return raw._id || raw.id ? String(raw._id || raw.id) : "";
  }
  return String(raw);
}

/**
 * Turn an order item into safe input for CartContext. Returns null when a
 * required ID is missing so reorder never throws.
 */
export function extractReorderItem(orderItem) {
  if (!orderItem || typeof orderItem !== "object") {
    return null;
  }

  const qty = Math.trunc(Number(orderItem.qty));
  if (!Number.isFinite(qty) || qty < 1) {
    return null;
  }
  const safeQty = Math.min(20, qty);
  const size = orderItem.size || "Medium";

  if (orderItem.type === "signature") {
    const rawPizza = orderItem.pizza;
    const pizzaId =
      rawPizza && typeof rawPizza === "object"
        ? rawPizza._id || rawPizza.id
        : rawPizza;

    if (!pizzaId) {
      return null;
    }

    const storedUnitPrice = Number(orderItem.unitPrice) || 0;
    const multiplier = SIZE_MULTIPLIERS[size] ?? 1;
    const basePrice = storedUnitPrice
      ? Math.round(storedUnitPrice / multiplier)
      : 0;

    return {
      type: "signature",
      input: {
        pizza: {
          _id: String(pizzaId),
          name: orderItem.name || "Signature Pizza",
          price: basePrice,
        },
        size,
        qty: safeQty,
      },
    };
  }

  if (orderItem.type === "custom") {
    const selection = orderItem.customSelection || {};
    const baseId = readSnapshotId(selection.base);
    const sauceId = readSnapshotId(selection.sauce);
    const cheeseId = readSnapshotId(selection.cheese);

    if (!baseId || !sauceId || !cheeseId) {
      return null;
    }

    const rawVegetables = Array.isArray(selection.vegetables)
      ? selection.vegetables
      : [];

    const vegetables = rawVegetables
      .map((veg) => ({
        id: readSnapshotId(veg),
        name: veg?.name || "",
      }))
      .filter((veg) => veg.id);

    return {
      type: "custom",
      input: {
        customSelection: {
          baseId,
          sauceId,
          cheeseId,
          vegetableIds: vegetables.map((veg) => veg.id),
        },
        labels: {
          baseName: selection.base?.name || "",
          sauceName: selection.sauce?.name || "",
          cheeseName: selection.cheese?.name || "",
          vegetableNames: vegetables.map((veg) => veg.name).filter(Boolean),
        },
        size,
        qty: safeQty,
        unitPrice: Number(orderItem.unitPrice) || 0,
      },
    };
  }

  return null;
}
