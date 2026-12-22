import mongoose from "mongoose";

// Snapshot of an inventory item at order time (ID + name).
const itemSnapshotSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
    },
    name: {
      type: String,
      required: [true, "Item name snapshot is required"],
      trim: true,
    },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["signature", "custom"],
    required: [true, "Item type is required"],
  },
  pizza: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Pizza",
    default: null,
  },
  name: {
    type: String,
    required: [true, "Item name is required"],
    trim: true,
  },
  size: {
    type: String,
    enum: ["Small", "Medium", "Large"],
    default: "Medium",
  },
  qty: {
    type: Number,
    required: [true, "Quantity is required"],
    min: [1, "Quantity must be at least 1"],
  },
  unitPrice: {
    type: Number,
    required: [true, "Unit price is required"],
    min: [0, "Unit price cannot be negative"],
  },
  customSelection: {
    base: { type: itemSnapshotSchema, default: null },
    sauce: { type: itemSnapshotSchema, default: null },
    cheese: { type: itemSnapshotSchema, default: null },
    vegetables: { type: [itemSnapshotSchema], default: [] },
  },
});

const deliveryAddressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
    },
    street: {
      type: String,
      required: [true, "Street is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    postalCode: {
      type: String,
      required: [true, "Postal code is required"],
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ["payhere"],
      default: "payhere",
    },
    gatewayOrderId: {
      type: String,
      default: null,
    },
    gatewayPaymentId: {
      type: String,
      default: null,
    },
    method: {
      type: String,
      default: null,
    },
    statusCode: {
      type: String,
      default: null,
    },
    statusMessage: {
      type: String,
      default: null,
    },
    md5sig: {
      type: String,
      default: null,
      select: false,
    },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled", "chargedback"],
      default: "pending",
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: [true, "Status is required"],
      trim: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, "Order number is required"],
      unique: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: "Order must contain at least one item",
      },
    },
    deliveryAddress: {
      type: deliveryAddressSchema,
      required: [true, "Delivery address is required"],
    },
    subtotal: {
      type: Number,
      required: [true, "Subtotal is required"],
      min: [0, "Subtotal cannot be negative"],
    },
    tax: {
      type: Number,
      required: [true, "Tax is required"],
      min: [0, "Tax cannot be negative"],
    },
    deliveryFee: {
      type: Number,
      required: [true, "Delivery fee is required"],
      min: [0, "Delivery fee cannot be negative"],
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0, "Total amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "LKR",
    },
    payment: {
      type: paymentSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ["Order Received", "In Kitchen", "Sent to Delivery"],
      default: "Order Received",
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
