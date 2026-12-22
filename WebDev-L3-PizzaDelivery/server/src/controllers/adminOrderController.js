import { z } from "zod";
import { Order } from "../models/index.js";
import { emitOrderStatusUpdated } from "../config/socket.js";
import { escapeRegex } from "../utils/inventoryStatus.js";

const STATUS_VALUES = ["Order Received", "In Kitchen", "Sent to Delivery"];
const PAYMENT_STATUS_VALUES = [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "chargedback",
];

// Never expose the payment signature in admin order lists.
const PAYMENT_SELECT = "-payment.md5sig";

export const updateOrderStatusSchema = z.object({
  status: z.enum(STATUS_VALUES, {
    message: "Status must be Order Received, In Kitchen, or Sent to Delivery.",
  }),
});

// GET /api/admin/orders
export async function listOrders(req, res, next) {
  try {
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const paymentStatus =
      typeof req.query.paymentStatus === "string"
        ? req.query.paymentStatus.trim()
        : "";
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    if (status && !STATUS_VALUES.includes(status)) {
      return res.status(400).json({ message: "Invalid status filter." });
    }

    if (paymentStatus && !PAYMENT_STATUS_VALUES.includes(paymentStatus)) {
      return res.status(400).json({ message: "Invalid paymentStatus filter." });
    }

    const filter = {};
    if (status) {
      filter.status = status;
    }
    if (paymentStatus) {
      filter["payment.status"] = paymentStatus;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [
        { orderNumber: pattern },
        { "deliveryAddress.fullName": pattern },
      ];
    }

    const [orders, countsAgg] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .populate("user", "name email")
        .select(PAYMENT_SELECT)
        .lean(),
      // Global counts per status, so dashboard badges stay accurate under filters.
      Order.aggregate([
        {
          $group: {
            _id: null,
            orderReceived: {
              $sum: { $cond: [{ $eq: ["$status", "Order Received"] }, 1, 0] },
            },
            inKitchen: {
              $sum: { $cond: [{ $eq: ["$status", "In Kitchen"] }, 1, 0] },
            },
            sentToDelivery: {
              $sum: { $cond: [{ $eq: ["$status", "Sent to Delivery"] }, 1, 0] },
            },
            totalPaidOrders: {
              $sum: { $cond: [{ $eq: ["$payment.status", "paid"] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const countRow = countsAgg[0] || {};

    return res.status(200).json({
      count: orders.length,
      counts: {
        orderReceived: countRow.orderReceived || 0,
        inKitchen: countRow.inKitchen || 0,
        sentToDelivery: countRow.sentToDelivery || 0,
        totalPaidOrders: countRow.totalPaidOrders || 0,
      },
      orders,
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/admin/orders/:id/status
export async function updateOrderStatus(req, res, next) {
  try {
    const { status } = req.body;

    const order = await Order.findById(req.params.id).select(PAYMENT_SELECT);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    // Unpaid orders cannot move through the kitchen pipeline.
    if (order.payment.status !== "paid") {
      return res.status(400).json({
        message: "Cannot update status until the payment is confirmed.",
      });
    }

    if (order.status !== status) {
      order.status = status;
      order.statusHistory.push({
        status,
        updatedAt: new Date(),
        updatedBy: req.user.id,
      });
      await order.save();
    }

    emitOrderStatusUpdated(order);

    return res
      .status(200)
      .json({ message: "Order status updated.", order });
  } catch (error) {
    return next(error);
  }
}
