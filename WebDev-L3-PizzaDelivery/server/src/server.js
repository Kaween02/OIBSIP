import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";

const app = express();

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

app.use(helmet());
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "slice-and-craft-api",
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

async function start() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Slice & Craft API is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`Failed to start Slice & Craft API: ${error.message}`);
    process.exit(1);
  }
}

start();
