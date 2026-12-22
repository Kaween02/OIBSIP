import { z } from "zod";
import cron from "node-cron";
import {
  InventoryItem,
  Order,
  Setting,
  StockAlertLog,
} from "../models/index.js";
import {
  rescheduleLowStockCron,
  runLowStockCheck,
} from "../jobs/lowStockJob.js";

const SETTING_KEY = "inventoryConfig";
const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "chargedback",
];

const DEFAULT_SETTINGS = {
  globalLowStockThreshold: 20,
  adminAlertEmail: "",
  cronSchedule: "*/15 * * * *",
  alertCooldownMinutes: 60,
};

export const updateAlertSettingsSchema = z
  .object({
    adminAlertEmail: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .optional(),
    cronSchedule: z
      .string()
      .trim()
      .min(1, "Cron schedule is required.")
      .refine((value) => cron.validate(value), "Invalid cron schedule.")
      .optional(),
    alertCooldownMinutes: z
      .number()
      .int("Cooldown must be a whole number.")
      .min(1, "Cooldown must be at least 1 minute.")
      .max(1440, "Cooldown must be at most 1440 minutes.")
      .optional(),
    globalLowStockThreshold: z
      .number()
      .int("Threshold must be a whole number.")
      .min(0, "Threshold cannot be negative.")
      .max(10000, "Threshold is too large.")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one setting to update.",
  });

export const runAlertsNowSchema = z.object({
  ignoreCooldown: z.boolean().optional().default(false),
});

function toAlertSettings(doc) {
  return {
    globalLowStockThreshold:
      doc?.globalLowStockThreshold ?? DEFAULT_SETTINGS.globalLowStockThreshold,
    adminAlertEmail:
      doc?.adminAlertEmail ?? DEFAULT_SETTINGS.adminAlertEmail,
    cronSchedule: doc?.cronSchedule ?? DEFAULT_SETTINGS.cronSchedule,
    alertCooldownMinutes:
      doc?.alertCooldownMinutes ?? DEFAULT_SETTINGS.alertCooldownMinutes,
    updatedAt: doc?.updatedAt ?? null,
  };
}

function getThreshold(item) {
  return typeof item.lowStockThreshold === "number"
    ? item.lowStockThreshold
    : DEFAULT_SETTINGS.globalLowStockThreshold;
}

function toLowStockItem(item) {
  return {
    id: item._id.toString(),
    name: item.name,
    category: item.category,
    stock: item.stock,
    threshold: getThreshold(item),
    lastLowStockAlertAt: item.lastLowStockAlertAt ?? null,
  };
}

// GET /api/admin/ops/analytics
export async function getAnalytics(_req, res, next) {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [statusAgg, paymentAgg, todayAgg, topItems, inventory, recentOrders] =
      await Promise.all([
        Order.aggregate([
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              orderReceived: {
                $sum: {
                  $cond: [{ $eq: ["$status", "Order Received"] }, 1, 0],
                },
              },
              inKitchen: {
                $sum: { $cond: [{ $eq: ["$status", "In Kitchen"] }, 1, 0] },
              },
              sentToDelivery: {
                $sum: {
                  $cond: [{ $eq: ["$status", "Sent to Delivery"] }, 1, 0],
                },
              },
            },
          },
        ]),
        Order.aggregate([
          {
            $group: {
              _id: "$payment.status",
              count: { $sum: 1 },
              revenue: { $sum: "$totalAmount" },
            },
          },
        ]),
        Order.aggregate([
          { $match: { createdAt: { $gte: startOfToday } } },
          {
            $group: {
              _id: null,
              ordersToday: { $sum: 1 },
              revenueToday: {
                $sum: {
                  $cond: [
                    { $eq: ["$payment.status", "paid"] },
                    "$totalAmount",
                    0,
                  ],
                },
              },
            },
          },
        ]),
        Order.aggregate([
          { $match: { "payment.status": "paid" } },
          { $unwind: "$items" },
          {
            $group: {
              _id: { name: "$items.name", size: "$items.size" },
              qtySold: { $sum: "$items.qty" },
              revenue: {
                $sum: { $multiply: ["$items.unitPrice", "$items.qty"] },
              },
            },
          },
          { $sort: { qtySold: -1, revenue: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              name: "$_id.name",
              size: "$_id.size",
              qtySold: 1,
              revenue: 1,
            },
          },
        ]),
        InventoryItem.find()
          .select(
            "name category stock lowStockThreshold lastLowStockAlertAt"
          )
          .sort({ category: 1, name: 1 })
          .lean(),
        Order.find()
          .sort({ createdAt: -1 })
          .limit(5)
          .populate("user", "name email")
          .select("-payment.md5sig")
          .lean(),
      ]);

    const statusRow = statusAgg[0] || {};
    const ordersByPaymentStatus = Object.fromEntries(
      PAYMENT_STATUSES.map((status) => [status, 0])
    );
    let revenue = 0;

    for (const row of paymentAgg) {
      if (ordersByPaymentStatus[row._id] !== undefined) {
        ordersByPaymentStatus[row._id] = row.count;
      }
      if (row._id === "paid") {
        revenue = row.revenue || 0;
      }
    }

    const todayRow = todayAgg[0] || {};
    const lowStockItems = [];
    const outOfStockItems = [];

    for (const item of inventory) {
      const threshold = getThreshold(item);
      if (item.stock <= 0) {
        outOfStockItems.push(toLowStockItem(item));
      } else if (item.stock < threshold) {
        lowStockItems.push(toLowStockItem(item));
      }
    }

    return res.status(200).json({
      analytics: {
        currency: process.env.CURRENCY || "LKR",
        totalOrders: statusRow.totalOrders || 0,
        ordersByStatus: {
          orderReceived: statusRow.orderReceived || 0,
          inKitchen: statusRow.inKitchen || 0,
          sentToDelivery: statusRow.sentToDelivery || 0,
        },
        ordersByPaymentStatus,
        revenue,
        ordersToday: todayRow.ordersToday || 0,
        revenueToday: todayRow.revenueToday || 0,
        lowStockCount: lowStockItems.length,
        outOfStockCount: outOfStockItems.length,
        lowStockItems,
        outOfStockItems,
        topItems,
        recentOrders,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/ops/alert-settings
export async function getAlertSettings(_req, res, next) {
  try {
    const doc = await Setting.findOne({ key: SETTING_KEY }).lean();
    return res.status(200).json({ settings: toAlertSettings(doc) });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/admin/ops/alert-settings
export async function updateAlertSettings(req, res, next) {
  try {
    const updated = await Setting.findOneAndUpdate(
      { key: SETTING_KEY },
      { $set: req.body },
      { upsert: true, returnDocument: "after", runValidators: true }
    ).lean();

    if (req.body.cronSchedule) {
      rescheduleLowStockCron(req.body.cronSchedule);
    }

    return res.status(200).json({
      message: "Alert settings updated.",
      settings: toAlertSettings(updated),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/ops/alerts
export async function listAlerts(_req, res, next) {
  try {
    const [logs, items] = await Promise.all([
      StockAlertLog.find().sort({ createdAt: -1 }).limit(20).lean(),
      InventoryItem.find().sort({ category: 1, name: 1 }).lean(),
    ]);

    const lowStockItems = items
      .filter((item) => item.stock < getThreshold(item))
      .map(toLowStockItem);

    return res.status(200).json({
      count: logs.length,
      logs,
      lowStockItems,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/admin/ops/alerts/run
export async function runAlertsNow(req, res, next) {
  try {
    const result = await runLowStockCheck({
      triggeredBy: "manual",
      ignoreCooldown: req.body.ignoreCooldown === true,
    });

    return res.status(200).json({
      message: result.sent
        ? "Low-stock alert email processed."
        : "Low-stock check finished. No email was sent.",
      result,
    });
  } catch (error) {
    return next(error);
  }
}
