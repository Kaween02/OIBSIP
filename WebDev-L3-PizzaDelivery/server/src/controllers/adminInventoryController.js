import { z } from "zod";
import { InventoryItem, Pizza } from "../models/index.js";
import { escapeRegex, getStockStatus } from "../utils/inventoryStatus.js";

const CATEGORY_VALUES = ["base", "sauce", "cheese", "vegetable"];
const STATUS_FILTERS = ["in", "low", "out"];

const GROUP_KEYS = {
  base: "bases",
  sauce: "sauces",
  cheese: "cheeses",
  vegetable: "vegetables",
};

const nameField = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(120, "Name must be at most 120 characters.");

const descriptionField = z
  .string()
  .trim()
  .max(500, "Description must be at most 500 characters.");

const stockField = z
  .number()
  .int("Stock must be a whole number.")
  .min(0, "Stock cannot be negative.");

const thresholdField = z
  .number()
  .int("Low stock threshold must be a whole number.")
  .min(0, "Low stock threshold cannot be negative.");

const priceField = z.number().min(0, "Price cannot be negative.");

export const createInventorySchema = z.object({
  name: nameField,
  category: z.enum(CATEGORY_VALUES, {
    message: "Category must be base, sauce, cheese, or vegetable.",
  }),
  stock: stockField,
  lowStockThreshold: thresholdField.optional().default(20),
  price: priceField,
  description: descriptionField.optional().default(""),
  available: z.boolean().optional().default(true),
});

export const updateInventorySchema = z
  .object({
    name: nameField.optional(),
    description: descriptionField.optional(),
    price: priceField.optional(),
    lowStockThreshold: thresholdField.optional(),
    available: z.boolean().optional(),
    stock: stockField.optional(),
    stockDelta: z
      .number()
      .int("stockDelta must be a whole number.")
      .refine((value) => value !== 0, "stockDelta must not be zero.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Provide at least one field to update.",
      });
    }

    if (data.stock !== undefined && data.stockDelta !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["stockDelta"],
        message: "Send either stock or stockDelta, not both.",
      });
    }
  });

function toAdminItem(item) {
  return {
    id: item._id.toString(),
    name: item.name,
    category: item.category,
    stock: item.stock,
    lowStockThreshold: item.lowStockThreshold,
    price: item.price,
    description: item.description,
    available: item.available,
    lastLowStockAlertAt: item.lastLowStockAlertAt ?? null,
    status: getStockStatus(item),
    isLowStock: item.stock < item.lowStockThreshold,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function buildSummary(items) {
  const summary = {
    totalItems: items.length,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    byCategory: { base: 0, sauce: 0, cheese: 0, vegetable: 0 },
  };

  for (const item of items) {
    if (summary.byCategory[item.category] !== undefined) {
      summary.byCategory[item.category] += 1;
    }

    const status = getStockStatus(item);
    if (status === "Out of Stock") {
      summary.outOfStockCount += 1;
    } else if (status === "Low Stock") {
      summary.lowStockCount += 1;
    } else {
      summary.inStockCount += 1;
    }
  }

  return summary;
}

function groupItems(items) {
  const grouped = {
    bases: [],
    sauces: [],
    cheeses: [],
    vegetables: [],
  };

  for (const item of items) {
    const key = GROUP_KEYS[item.category];
    if (key) {
      grouped[key].push(item);
    }
  }

  return grouped;
}

// GET /api/admin/inventory
export async function listInventory(req, res, next) {
  try {
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    if (category && !CATEGORY_VALUES.includes(category)) {
      return res.status(400).json({
        message: "Invalid category filter. Use base, sauce, cheese, or vegetable.",
      });
    }

    if (status && !STATUS_FILTERS.includes(status)) {
      return res.status(400).json({
        message: "Invalid status filter. Use in, low, or out.",
      });
    }

    const filter = {};
    if (category) {
      filter.category = category;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: pattern }, { description: pattern }];
    }

    const [allItems, matching] = await Promise.all([
      InventoryItem.find().sort({ category: 1, name: 1 }).lean(),
      InventoryItem.find(filter).sort({ category: 1, name: 1 }).lean(),
    ]);

    // Summary is always global (unfiltered) so dashboard badges stay accurate.
    const summary = buildSummary(allItems);

    const filtered = matching
      .filter((item) => {
        if (status === "out") {
          return item.stock === 0;
        }
        if (status === "low") {
          return item.stock > 0 && item.stock < item.lowStockThreshold;
        }
        if (status === "in") {
          return item.stock >= item.lowStockThreshold;
        }
        return true;
      })
      .map(toAdminItem);

    return res.status(200).json({
      summary,
      grouped: groupItems(filtered),
      items: filtered,
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/inventory/:id
export async function getInventoryItem(req, res, next) {
  try {
    const item = await InventoryItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Inventory item not found." });
    }

    return res.status(200).json({ item: toAdminItem(item) });
  } catch (error) {
    return next(error);
  }
}

// POST /api/admin/inventory
export async function createInventoryItem(req, res, next) {
  try {
    // Duplicate { category, name } hits the unique index (11000) and the
    // error handler turns it into 409 Conflict.
    const created = await InventoryItem.create(req.body);

    return res.status(201).json({ item: toAdminItem(created) });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/admin/inventory/:id
export async function updateInventoryItem(req, res, next) {
  try {
    const { id } = req.params;
    const { stock, stockDelta, ...fields } = req.body;

    let updated;

    if (stockDelta !== undefined && stockDelta < 0) {
      // Atomic guard: only decrement when enough stock exists.
      const update = { $inc: { stock: stockDelta } };
      if (Object.keys(fields).length > 0) {
        update.$set = fields;
      }

      updated = await InventoryItem.findOneAndUpdate(
        { _id: id, stock: { $gte: Math.abs(stockDelta) } },
        update,
        { new: true, runValidators: true }
      );

      if (!updated) {
        const exists = await InventoryItem.exists({ _id: id });
        if (!exists) {
          return res.status(404).json({ message: "Inventory item not found." });
        }
        return res.status(400).json({ message: "Stock cannot go below zero." });
      }
    } else if (stockDelta !== undefined && stockDelta > 0) {
      const update = { $inc: { stock: stockDelta } };
      if (Object.keys(fields).length > 0) {
        update.$set = fields;
      }

      updated = await InventoryItem.findOneAndUpdate({ _id: id }, update, {
        new: true,
        runValidators: true,
      });
    } else {
      const setFields = { ...fields };
      if (stock !== undefined) {
        setFields.stock = stock;
      }

      updated = await InventoryItem.findByIdAndUpdate(
        id,
        { $set: setFields },
        { new: true, runValidators: true }
      );
    }

    if (!updated) {
      return res.status(404).json({ message: "Inventory item not found." });
    }

    // Alert cooldown reset hook (used by the low-stock cron job later):
    // once stock is back at or above the threshold, clear the last alert
    // time so a future drop can send a fresh email.
    if (
      updated.stock >= updated.lowStockThreshold &&
      updated.lastLowStockAlertAt !== null &&
      updated.lastLowStockAlertAt !== undefined
    ) {
      updated.lastLowStockAlertAt = null;
      await updated.save();
    }

    return res.status(200).json({ item: toAdminItem(updated) });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/admin/inventory/:id
export async function deleteInventoryItem(req, res, next) {
  try {
    const item = await InventoryItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Inventory item not found." });
    }

    const usedInRecipe = await Pizza.exists({
      "recipeInventoryRefs.item": item._id,
    });

    if (usedInRecipe) {
      return res.status(409).json({
        message:
          "Cannot delete item while it is used in a pizza recipe. Mark it unavailable instead.",
      });
    }

    await item.deleteOne();

    return res.status(200).json({
      message: "Inventory item deleted.",
      id: item._id.toString(),
    });
  } catch (error) {
    return next(error);
  }
}
