import "dotenv/config";
import http from "http";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { isPayHereConfigured } from "./config/payhere.js";
import { closeSocket, getSocketServer, initSocket } from "./config/socket.js";
import {
  isLowStockCronActive,
  startLowStockCron,
  stopLowStockCron,
} from "./jobs/lowStockJob.js";
import authRoutes from "./routes/authRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import pizzaRoutes from "./routes/pizzaRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import adminInventoryRoutes from "./routes/adminInventoryRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import adminOrderRoutes from "./routes/adminOrderRoutes.js";
import adminOpsRoutes from "./routes/adminOpsRoutes.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

const app = express();

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const isDevelopment = process.env.NODE_ENV === "development";

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin tools and server-to-server webhooks with no Origin.
      if (!origin || origin === CLIENT_URL) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json());
// PayHere posts the payment notification as application/x-www-form-urlencoded.
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

if (isDevelopment) {
  app.use(morgan("dev"));
}

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "slice-and-craft-api",
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    socket: getSocketServer() ? "ready" : "not ready",
    cronActive: isLowStockCronActive(),
    paymentProvider: "payhere",
    currency: process.env.CURRENCY || "LKR",
    payhereConfigured: isPayHereConfigured(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/pizzas", pizzaRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/admin/inventory", adminInventoryRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/ops", adminOpsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  try {
    if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
      throw new Error("JWT_SECRET is missing. Set JWT_SECRET in server/.env.");
    }

    await connectDB();

    const server = http.createServer(app);
    initSocket(server);

    try {
      await startLowStockCron();
    } catch (error) {
      console.error(`Low-stock cron did not start: ${error.message}`);
    }

    server.listen(PORT, () => {
      console.log(`Slice & Craft API is running on http://localhost:${PORT}`);
    });

    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.on(signal, () => {
        stopLowStockCron();
        closeSocket();
        server.close(() => process.exit(0));
      });
    }
  } catch (error) {
    console.error(`Failed to start Slice & Craft API: ${error.message}`);
    process.exit(1);
  }
}

start();
