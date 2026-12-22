import { Server } from "socket.io";
import mongoose from "mongoose";
import { Order, User } from "../models/index.js";
import { verifyAccessToken } from "../utils/tokens.js";

let io = null;

function toPlainOrder(order) {
  if (!order) {
    return {};
  }
  return typeof order.toObject === "function" ? order.toObject() : { ...order };
}

/**
 * Remove payment secrets before an order leaves the server over Socket.io.
 */
function sanitizeOrder(order) {
  const plain = toPlainOrder(order);
  if (plain.payment) {
    const payment = { ...plain.payment };
    delete payment.md5sig;
    plain.payment = payment;
  }
  return plain;
}

function getUserId(order) {
  const user = order?.user;
  if (!user) {
    return order?.userId ? String(order.userId) : "";
  }
  if (typeof user === "object") {
    return String(user._id || user.id || "");
  }
  return String(user);
}

function emitToOrderRooms(event, order, payload) {
  if (!io || !order) {
    return;
  }

  const orderId = String(order._id || order.id || "");
  const userId = getUserId(order);
  let operator = io.to("admin:ops");

  if (orderId) {
    operator = operator.to(`order:${orderId}`);
  }
  if (userId) {
    operator = operator.to(`user:${userId}`);
  }

  operator.emit(event, payload);
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      credentials: true,
    },
  });

  // Handshake auth: JWT in socket.handshake.auth.token (or query token).
  io.use(async (socket, next) => {
    try {
      const raw =
        socket.handshake.auth?.token || socket.handshake.query?.token || "";
      const token = String(raw).replace(/^Bearer\s+/i, "").trim();

      if (!token) {
        return next(new Error("Authentication required."));
      }

      let decoded;
      try {
        decoded = verifyAccessToken(token);
      } catch {
        return next(new Error("Invalid or expired token."));
      }

      if (!decoded?.sub || !mongoose.isValidObjectId(decoded.sub)) {
        return next(new Error("Invalid token."));
      }

      const user = await User.findById(decoded.sub).lean();

      if (!user) {
        return next(new Error("Account no longer exists."));
      }

      if (user.role === "user" && !user.isVerified) {
        return next(new Error("Email not verified."));
      }

      socket.data.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      };

      return next();
    } catch {
      return next(new Error("Authentication failed."));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.join(`user:${user.id}`);
    if (user.role === "admin") {
      socket.join("admin:ops");
    }

    // A customer may join only their own order room. Admins may join any.
    socket.on("join-order", async (payload, ack) => {
      const respond = typeof ack === "function" ? ack : () => {};

      try {
        const orderId =
          typeof payload === "string" ? payload : payload?.orderId;

        if (!orderId || !mongoose.isValidObjectId(orderId)) {
          return respond({ ok: false, message: "Invalid order id." });
        }

        const order = await Order.findById(orderId).select("user").lean();

        if (!order) {
          return respond({ ok: false, message: "Order not found." });
        }

        const isOwner = order.user.toString() === user.id;
        if (!isOwner && user.role !== "admin") {
          return respond({
            ok: false,
            message: "You do not have access to this order.",
          });
        }

        await socket.join(`order:${orderId}`);
        return respond({ ok: true, room: `order:${orderId}` });
      } catch {
        return respond({ ok: false, message: "Could not join order room." });
      }
    });

    socket.on("leave-order", (payload) => {
      const orderId = typeof payload === "string" ? payload : payload?.orderId;
      if (orderId) {
        socket.leave(`order:${orderId}`);
      }
    });
  });

  return io;
}

export function getSocketServer() {
  return io;
}

export function isSocketReady() {
  return Boolean(io);
}

export function closeSocket() {
  if (io) {
    io.close();
    io = null;
  }
}

/**
 * Tell operations admins that a paid order arrived.
 */
export function emitNewOrder(order) {
  if (!io || !order) {
    return;
  }
  io.to("admin:ops").emit("new-order-received", sanitizeOrder(order));
}

/**
 * Tell the order room, the customer, and admins about a kitchen status change.
 */
export function emitOrderStatusUpdated(order) {
  if (!io || !order) {
    return;
  }

  const plain = toPlainOrder(order);
  const history = Array.isArray(plain.statusHistory) ? plain.statusHistory : [];

  emitToOrderRooms("order-status-updated", plain, {
    orderId: String(plain._id || plain.id || ""),
    orderNumber: plain.orderNumber,
    status: plain.status,
    statusHistory: history.map((entry) => ({
      status: entry.status,
      updatedAt: entry.updatedAt,
      updatedBy: entry.updatedBy
        ? String(entry.updatedBy._id || entry.updatedBy)
        : null,
    })),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Tell the order room, the customer, and admins about a payment change.
 */
export function emitOrderPaymentUpdate(order) {
  if (!io || !order) {
    return;
  }

  const plain = toPlainOrder(order);
  const payment = plain.payment || {};

  emitToOrderRooms("order-payment-updated", plain, {
    orderId: String(plain._id || plain.id || ""),
    orderNumber: plain.orderNumber,
    paymentStatus: payment.status || "pending",
    status: plain.status,
    paidAt: payment.paidAt || null,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Tell operations admins about low-stock items found by a check.
 */
export function emitLowStockAlert(payload) {
  if (!io) {
    return;
  }
  io.to("admin:ops").emit("low-stock-alert", payload);
}
