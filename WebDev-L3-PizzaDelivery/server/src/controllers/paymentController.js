import { z } from "zod";
import { Order } from "../models/index.js";
import {
  getRazorpayClient,
  verifyRazorpaySignature,
} from "../config/razorpay.js";
import { generateOrderNumber } from "../utils/orderNumber.js";
import { buildValidatedOrderPayload } from "../utils/pricing.js";
import { confirmPaidOrderAndDeductStock } from "../utils/inventoryDeduction.js";

const objectIdString = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid id.");

const sizeEnum = z.enum(["Small", "Medium", "Large"]);

const qtyField = z
  .number()
  .int("Quantity must be a whole number.")
  .min(1, "Quantity must be at least 1.")
  .max(20, "Quantity must be at most 20.");

const signatureItemSchema = z.object({
  type: z.literal("signature"),
  pizzaId: objectIdString,
  size: sizeEnum,
  qty: qtyField,
});

const customItemSchema = z.object({
  type: z.literal("custom"),
  size: sizeEnum,
  qty: qtyField,
  customSelection: z.object({
    baseId: objectIdString,
    sauceId: objectIdString,
    cheeseId: objectIdString,
    vegetableIds: z.array(objectIdString).max(8, "Choose at most 8 vegetables.").optional().default([]),
  }),
});

const requiredText = (label, max) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} is too long.`);

export const createOrderSchema = z.object({
  items: z
    .array(z.discriminatedUnion("type", [signatureItemSchema, customItemSchema]))
    .min(1, "Order must contain at least one item.")
    .max(20, "Order can contain at most 20 line items."),
  deliveryAddress: z.object({
    fullName: requiredText("Full name", 100),
    phone: requiredText("Phone", 30),
    street: requiredText("Street", 200),
    city: requiredText("City", 100),
    postalCode: requiredText("Postal code", 20),
    notes: z.string().trim().max(500, "Notes are too long.").optional().default(""),
  }),
});

export const verifyPaymentSchema = z.object({
  orderId: objectIdString,
  razorpay_order_id: z.string().trim().min(1, "razorpay_order_id is required."),
  razorpay_payment_id: z.string().trim().min(1, "razorpay_payment_id is required."),
  razorpay_signature: z.string().trim().min(1, "razorpay_signature is required."),
});

export const markFailedSchema = z.object({
  orderId: objectIdString,
  reason: z.string().trim().max(300, "Reason is too long.").optional(),
});

// POST /api/payment/create-order
export async function createOrder(req, res, next) {
  try {
    // Rebuild every line and total from the database (never trust the client).
    const payload = await buildValidatedOrderPayload(req.body.items);

    // Fail fast with 503 if Razorpay test keys are missing.
    const razorpay = getRazorpayClient();

    const orderNumber = await generateOrderNumber();

    // Razorpay expects the amount in paise (INR * 100).
    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(payload.totalAmount * 100),
      currency: "INR",
      receipt: orderNumber,
      notes: { userId: req.user.id },
    });

    const order = await Order.create({
      orderNumber,
      user: req.user.id,
      items: payload.items,
      deliveryAddress: req.body.deliveryAddress,
      subtotal: payload.subtotal,
      tax: payload.tax,
      deliveryFee: payload.deliveryFee,
      totalAmount: payload.totalAmount,
      payment: {
        provider: "razorpay",
        razorpayOrderId: rzpOrder.id,
        status: "pending",
      },
      status: "Order Received",
      statusHistory: [
        { status: "Order Received", updatedAt: new Date(), updatedBy: req.user.id },
      ],
      stockDeducted: false,
    });

    return res.status(201).json({
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        subtotal: order.subtotal,
        tax: order.tax,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        status: order.status,
        items: order.items,
      },
      razorpayOrder: {
        id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
      },
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/payment/verify
export async function verifyPayment(req, res, next) {
  try {
    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (order.user.toString() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You do not have access to this order." });
    }

    if (order.payment.razorpayOrderId !== razorpay_order_id) {
      return res
        .status(400)
        .json({ message: "Payment order does not match this order." });
    }

    const signatureValid = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!signatureValid) {
      return res
        .status(400)
        .json({ message: "Payment signature verification failed." });
    }

    const {
      order: updatedOrder,
      alreadyProcessed,
      deductedItemIds,
    } = await confirmPaidOrderAndDeductStock({
      orderId: order._id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    // TODO (Commit 6): emit Socket.io 'new-order-received' to 'admin:ops'
    // TODO (Commit 6): trigger low-stock email check for deductedItemIds

    return res.status(200).json({
      message: alreadyProcessed
        ? "Payment already verified."
        : "Payment verified and order confirmed.",
      order: updatedOrder,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/payment/mark-failed
export async function markPaymentFailed(req, res, next) {
  try {
    const { orderId } = req.body;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (order.user.toString() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You do not have access to this order." });
    }

    if (order.payment.status !== "pending" || order.stockDeducted) {
      return res.status(409).json({
        message: "Only pending unpaid orders can be marked as failed.",
      });
    }

    order.payment.status = "failed";
    await order.save();

    return res.status(200).json({
      message: "Payment marked as failed.",
      orderId: order._id.toString(),
    });
  } catch (error) {
    return next(error);
  }
}
