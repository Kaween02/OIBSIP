import mongoose from "mongoose";

const stockAlertItemSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InventoryItem",
      required: [true, "Inventory item reference is required"],
    },
    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
    },
    stock: {
      type: Number,
      required: [true, "Stock is required"],
    },
    threshold: {
      type: Number,
      required: [true, "Threshold is required"],
    },
  },
  { _id: false }
);

const stockAlertLogSchema = new mongoose.Schema(
  {
    items: {
      type: [stockAlertItemSchema],
      default: [],
    },
    sentTo: {
      type: String,
      required: [true, "Recipient is required"],
    },
    status: {
      type: String,
      enum: ["sent", "logged_dev", "failed"],
      required: [true, "Status is required"],
    },
    errorMessage: {
      type: String,
      default: null,
    },
    triggeredBy: {
      type: String,
      enum: ["cron", "manual"],
      default: "cron",
    },
  },
  { timestamps: true }
);

const StockAlertLog =
  mongoose.models.StockAlertLog ||
  mongoose.model("StockAlertLog", stockAlertLogSchema);

export default StockAlertLog;
