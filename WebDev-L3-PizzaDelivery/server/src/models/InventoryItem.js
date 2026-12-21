import mongoose from "mongoose";

const inventoryItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: ["base", "sauce", "cheese", "vegetable"],
      required: [true, "Category is required"],
    },
    stock: {
      type: Number,
      required: [true, "Stock is required"],
      min: [0, "Stock cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Stock must be an integer",
      },
    },
    lowStockThreshold: {
      type: Number,
      default: 20,
      min: [0, "Low stock threshold cannot be negative"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    available: {
      type: Boolean,
      default: true,
    },
    lastLowStockAlertAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// One item per name within a category.
inventoryItemSchema.index({ category: 1, name: 1 }, { unique: true });

const InventoryItem =
  mongoose.models.InventoryItem ||
  mongoose.model("InventoryItem", inventoryItemSchema);

export default InventoryItem;
