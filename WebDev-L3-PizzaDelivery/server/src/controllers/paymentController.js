import { z } from "zod";
import { Order } from "../models/index.js";
import {
  buildPayHereCheckoutPayload,
  formatPayHereAmount,
  getPayHereConfig,
  verifyNotifySignature,
} from "../config/payhere.js";
import { emitNewOrder, emitOrderPaymentUpdate } from "../config/socket.js";
import { runLowStockCheck } from "../jobs/lowStockJob.js";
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
    vegetableIds: z
      .array(objectIdString)
      .max(8, "Choose at most 8 vegetables.")
      .optional()
      .default([]),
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

export const markFailedSchema = z.object({
  orderId: objectIdString,
  status: z.enum(["cancelled", "failed"]).optional().default("cancelled"),
  reason: z.string().trim().max(300, "Reason is too long.").optional(),
});

function readField(source, key) {
  const value = source?.[key];
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).trim();
}

// POST /api/payment/create-order
export async function createOrder(req, res, next) {
  try {
    // Rebuild every line and total from the database (never trust the client).
    const payload = await buildValidatedOrderPayload(req.body.items);

    // Fail fast with 503 if PayHere credentials are missing.
    const config = getPayHereConfig();

    const notifyUrlConfigured = Boolean(config.notifyUrl.trim());
    if (!notifyUrlConfigured && process.env.NODE_ENV === "production") {
      const error = new Error(
        "PayHere notify URL is not configured on the server."
      );
      error.statusCode = 503;
      throw error;
    }

    const orderNumber = await generateOrderNumber();
    const currency = config.currency || "LKR";

    const order = await Order.create({
      orderNumber,
      user: req.user.id,
      items: payload.items,
      deliveryAddress: req.body.deliveryAddress,
      subtotal: payload.subtotal,
      tax: payload.tax,
      deliveryFee: payload.deliveryFee,
      totalAmount: payload.totalAmount,
      currency,
      payment: {
        provider: "payhere",
        gatewayOrderId: orderNumber,
        status: "pending",
      },
      status: "Order Received",
      statusHistory: [
        {
          status: "Order Received",
          updatedAt: new Date(),
          updatedBy: req.user.id,
        },
      ],
      stockDeducted: false,
    });

    const payherePayload = buildPayHereCheckoutPayload({
      order,
      customer: { name: req.user.name, email: req.user.email },
    });

    return res.status(201).json({
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        currency: order.currency,
        subtotal: order.subtotal,
        tax: order.tax,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        status: order.status,
        items: order.items,
      },
      payherePayload,
      notifyUrlConfigured,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/payment/payhere/notify (public webhook, no auth)
export async function payhereNotify(req, res, next) {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};

    const merchantId = readField(body, "merchant_id");
    const orderId = readField(body, "order_id");
    const paymentId = readField(body, "payment_id");
    const payhereAmount = readField(body, "payhere_amount");
    const payhereCurrency = readField(body, "payhere_currency");
    const statusCode = readField(body, "status_code");
    const md5sig = readField(body, "md5sig");
    const method = readField(body, "method");
    const statusMessage = readField(body, "status_message");

    if (
      !merchantId ||
      !orderId ||
      !paymentId ||
      !payhereAmount ||
      !payhereCurrency ||
      !statusCode ||
      !md5sig
    ) {
      return res.status(400).json({
        message: "Missing required PayHere notification fields.",
      });
    }

    const configuredMerchantId = (process.env.PAYHERE_MERCHANT_ID || "").trim();
    if (!configuredMerchantId || merchantId !== configuredMerchantId) {
      return res
        .status(400)
        .json({ message: "PayHere merchant does not match this store." });
    }

    const signatureValid = verifyNotifySignature({
      merchantId,
      orderId,
      payhereAmount,
      payhereCurrency,
      statusCode,
      md5sig,
    });

    if (!signatureValid) {
      return res
        .status(400)
        .json({ message: "Invalid PayHere notification signature." });
    }

    const order = await Order.findOne({ orderNumber: orderId });

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (payhereCurrency !== order.currency) {
      return res
        .status(400)
        .json({ message: "Payment currency does not match this order." });
    }

    if (
      formatPayHereAmount(payhereAmount) !==
      formatPayHereAmount(order.totalAmount)
    ) {
      return res
        .status(400)
        .json({ message: "Payment amount does not match this order." });
    }

    // Payment success ---------------------------------------------------------
    if (statusCode === "2") {
      const { alreadyProcessed, deductedItemIds } =
        await confirmPaidOrderAndDeductStock({
          orderId: order._id,
          gatewayPaymentId: paymentId,
          md5sig,
          method: method || null,
          statusCode: "2",
          statusMessage: statusMessage || "Success",
        });

      if (!alreadyProcessed) {
        const fresh = await Order.findById(order._id)
          .populate("user", "name email")
          .lean();

        if (fresh) {
          emitNewOrder(fresh);
          emitOrderPaymentUpdate(fresh);
        }

        // Low-stock check runs in the background. Do not block the webhook.
        runLowStockCheck({
          triggeredBy: "cron",
          itemIds: deductedItemIds,
          ignoreCooldown: false,
        }).catch((error) => {
          console.error(
            `Low-stock check after payment failed: ${error.message}`
          );
        });
      }

      return res.status(200).json({ received: true, alreadyProcessed });
    }

    // Payment pending ---------------------------------------------------------
    if (statusCode === "0") {
      if (order.payment.status === "pending" && !order.stockDeducted) {
        order.payment.statusCode = "0";
        order.payment.statusMessage = statusMessage || "Pending";
        await order.save();
      }
      return res.status(200).json({ received: true });
    }

    // Cancelled (-1) or failed (-2) -------------------------------------------
    if (statusCode === "-1" || statusCode === "-2") {
      const mappedStatus = statusCode === "-1" ? "cancelled" : "failed";

      if (order.payment.status === "pending" && !order.stockDeducted) {
        order.payment.status = mappedStatus;
        order.payment.statusCode = statusCode;
        order.payment.statusMessage =
          statusMessage ||
          (mappedStatus === "cancelled" ? "Cancelled" : "Failed");
        await order.save();
        emitOrderPaymentUpdate(order);
      }

      return res.status(200).json({ received: true });
    }

    // Chargedback (-3) --------------------------------------------------------
    if (statusCode === "-3") {
      order.payment.status = "chargedback";
      order.payment.statusCode = "-3";
      order.payment.statusMessage = statusMessage || "Chargedback";
      await order.save();
      emitOrderPaymentUpdate(order);

      return res.status(200).json({ received: true });
    }

    // Unknown status codes are acknowledged but never change state.
    console.warn(
      `[payhere] Ignored notification with unknown status_code "${statusCode}" for order ${orderId}.`
    );
    return res.status(200).json({ received: true, ignored: true });
  } catch (error) {
    return next(error);
  }
}

// POST /api/payment/mark-failed
export async function markPaymentFailed(req, res, next) {
  try {
    const { orderId, status, reason } = req.body;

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
        message: "Only pending unpaid orders can be marked as cancelled or failed.",
      });
    }

    order.payment.status = status;
    order.payment.statusCode = null;
    order.payment.statusMessage =
      reason ||
      (status === "cancelled" ? "Cancelled by customer" : "Payment failed");
    await order.save();

    emitOrderPaymentUpdate(order);

    return res.status(200).json({
      message: `Payment marked as ${status}.`,
      orderId: order._id.toString(),
      status,
    });
  } catch (error) {
    return next(error);
  }
}
