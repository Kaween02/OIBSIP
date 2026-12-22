import mongoose from "mongoose";
import { InventoryItem, Pizza } from "../models/index.js";
import { computePizzaOrderable } from "./inventoryStatus.js";

// All money values are LKR.
export const SIZE_MULTIPLIERS = { Small: 0.85, Medium: 1, Large: 1.25 };
export const TAX_RATE = 0.05;
export const FREE_DELIVERY_THRESHOLD = 3000;
export const STANDARD_DELIVERY_FEE = 300;

const MAX_LINE_ITEMS = 20;
const MAX_QTY_PER_ITEM = 20;
const MAX_VEGETABLES = 8;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Rebuild every order line and total from the database. Client-supplied
 * prices, names, and totals are never trusted.
 */
export async function buildValidatedOrderPayload(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw httpError(400, "Order must contain at least one item.");
  }

  if (rawItems.length > MAX_LINE_ITEMS) {
    throw httpError(400, `Order can contain at most ${MAX_LINE_ITEMS} line items.`);
  }

  const items = [];
  // Aggregated demand per inventory item: itemId -> { qty, name }.
  const requirements = new Map();
  // Latest known stock per inventory item: itemId -> { name, stock }.
  const stockInfo = new Map();
  const pizzaCache = new Map();
  const inventoryCache = new Map();

  const addRequirement = (itemDoc, qty) => {
    const key = itemDoc._id.toString();
    const existing = requirements.get(key);

    if (existing) {
      existing.qty += qty;
    } else {
      requirements.set(key, { qty, name: itemDoc.name });
    }

    stockInfo.set(key, { name: itemDoc.name, stock: itemDoc.stock });
  };

  const fetchInventoryItem = async (rawId, label) => {
    const id = typeof rawId === "string" ? rawId.trim() : "";

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw httpError(400, `Invalid ${label} selection.`);
    }

    if (!inventoryCache.has(id)) {
      inventoryCache.set(id, await InventoryItem.findById(id));
    }

    const doc = inventoryCache.get(id);
    if (!doc) {
      throw httpError(400, `Invalid ${label} selection.`);
    }

    return doc;
  };

  for (const raw of rawItems) {
    if (!isPlainObject(raw)) {
      throw httpError(400, "Invalid order item.");
    }

    const { type, size, qty } = raw;

    if (type !== "signature" && type !== "custom") {
      throw httpError(400, "Invalid order item type.");
    }

    if (!Object.prototype.hasOwnProperty.call(SIZE_MULTIPLIERS, size)) {
      throw httpError(400, "Invalid pizza size.");
    }

    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      throw httpError(
        400,
        `Quantity must be a whole number from 1 to ${MAX_QTY_PER_ITEM}.`
      );
    }

    if (type === "signature") {
      const pizzaId = typeof raw.pizzaId === "string" ? raw.pizzaId.trim() : "";

      if (!mongoose.Types.ObjectId.isValid(pizzaId)) {
        throw httpError(400, "Invalid pizza id.");
      }

      if (!pizzaCache.has(pizzaId)) {
        pizzaCache.set(
          pizzaId,
          await Pizza.findById(pizzaId).populate("recipeInventoryRefs.item")
        );
      }

      const pizza = pizzaCache.get(pizzaId);
      if (!pizza) {
        throw httpError(404, "Pizza not found.");
      }

      if (!computePizzaOrderable(pizza)) {
        throw httpError(409, `${pizza.name} is not available right now.`);
      }

      for (const ref of pizza.recipeInventoryRefs || []) {
        addRequirement(ref.item, (ref.qty || 1) * qty);
      }

      items.push({
        type: "signature",
        pizza: pizza._id,
        name: pizza.name,
        size,
        qty,
        unitPrice: Math.round(pizza.price * SIZE_MULTIPLIERS[size]),
      });
      continue;
    }

    // Custom pizza -----------------------------------------------------------
    if (!isPlainObject(raw.customSelection)) {
      throw httpError(400, "Custom pizza selection is required.");
    }

    const selection = raw.customSelection;
    const base = await fetchInventoryItem(selection.baseId, "base");
    const sauce = await fetchInventoryItem(selection.sauceId, "sauce");
    const cheese = await fetchInventoryItem(selection.cheeseId, "cheese");

    const rawVegetableIds = selection.vegetableIds ?? [];
    if (!Array.isArray(rawVegetableIds)) {
      throw httpError(400, "Vegetable selection must be a list.");
    }
    if (rawVegetableIds.length > MAX_VEGETABLES) {
      throw httpError(400, `Choose at most ${MAX_VEGETABLES} vegetables.`);
    }

    const vegetableIds = rawVegetableIds.map((id) =>
      typeof id === "string" ? id.trim() : ""
    );
    if (new Set(vegetableIds).size !== vegetableIds.length) {
      throw httpError(400, "Duplicate vegetables are not allowed.");
    }

    const vegetables = [];
    for (const vegetableId of vegetableIds) {
      vegetables.push(await fetchInventoryItem(vegetableId, "vegetable"));
    }

    const verifySelection = (doc, expectedCategory, label) => {
      if (doc.category !== expectedCategory) {
        throw httpError(400, `Selected ${label} is not valid.`);
      }
      if (doc.available !== true) {
        throw httpError(409, `${doc.name} is currently unavailable.`);
      }
    };

    verifySelection(base, "base", "base");
    verifySelection(sauce, "sauce", "sauce");
    verifySelection(cheese, "cheese", "cheese");
    for (const vegetable of vegetables) {
      verifySelection(vegetable, "vegetable", "vegetable");
    }

    addRequirement(base, qty);
    addRequirement(sauce, qty);
    addRequirement(cheese, qty);
    for (const vegetable of vegetables) {
      addRequirement(vegetable, qty);
    }

    const rawPrice =
      base.price +
      sauce.price +
      cheese.price +
      vegetables.reduce((sum, vegetable) => sum + vegetable.price, 0);

    items.push({
      type: "custom",
      name: "Custom Pizza",
      size,
      qty,
      unitPrice: Math.round(rawPrice * SIZE_MULTIPLIERS[size]),
      customSelection: {
        base: { item: base._id, name: base.name },
        sauce: { item: sauce._id, name: sauce.name },
        cheese: { item: cheese._id, name: cheese.name },
        vegetables: vegetables.map((vegetable) => ({
          item: vegetable._id,
          name: vegetable.name,
        })),
      },
    });
  }

  // Aggregated stock check across the whole order (e.g. 2 custom pizzas
  // both using the same base need stock >= 2, not >= 1 twice).
  for (const [itemId, need] of requirements) {
    const info = stockInfo.get(itemId);

    if (!info || typeof info.stock !== "number" || info.stock < need.qty) {
      throw httpError(409, `Not enough stock for ${info?.name || need.name}.`);
    }
  }

  let subtotal = 0;
  for (const item of items) {
    subtotal += item.unitPrice * item.qty;
  }

  const tax = Math.round(subtotal * TAX_RATE);
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const totalAmount = subtotal + tax + deliveryFee;

  const inventoryRequirements = [...requirements.entries()].map(
    ([itemId, need]) => ({ itemId, qty: need.qty })
  );

  return {
    items,
    subtotal,
    tax,
    deliveryFee,
    totalAmount,
    inventoryRequirements,
  };
}
