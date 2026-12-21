import { Order } from "../models/index.js";

// Never expose the Razorpay signature to customers.
const PAYMENT_OMIT = "-payment.razorpaySignature";

// GET /api/orders/my
export async function listMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .select(PAYMENT_OMIT)
      .lean();

    return res.status(200).json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
}

// GET /api/orders/:id
export async function getOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).select(PAYMENT_OMIT);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const isOwner = order.user.toString() === req.user.id;

    if (!isOwner && req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "You do not have access to this order." });
    }

    return res.status(200).json({ order });
  } catch (error) {
    return next(error);
  }
}
