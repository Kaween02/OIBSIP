import cron from "node-cron";
import { InventoryItem, Setting, StockAlertLog } from "../models/index.js";
import { sendEmail } from "../config/mailer.js";
import { emitLowStockAlert } from "../config/socket.js";
import { buildLowStockAlertEmail } from "../utils/emailTemplates.js";

const SETTING_KEY = "inventoryConfig";

const DEFAULT_SETTINGS = {
  globalLowStockThreshold: 20,
  adminAlertEmail: "",
  cronSchedule: "*/15 * * * *",
  alertCooldownMinutes: 60,
};

let scheduledTask = null;
let scheduledExpression = null;
let checkInProgress = false;

async function loadSettings() {
  const settings = await Setting.findOne({ key: SETTING_KEY }).lean();
  return { ...DEFAULT_SETTINGS, ...(settings || {}) };
}

function getThreshold(item, fallback) {
  return typeof item.lowStockThreshold === "number"
    ? item.lowStockThreshold
    : fallback;
}

function isLow(item, fallback) {
  return item.stock < getThreshold(item, fallback);
}

/**
 * Find low-stock ingredients, email the admin, log the alert, and update the
 * alert cooldown timestamps.
 *
 * Options:
 * - triggeredBy: "cron" | "manual"
 * - itemIds: optional list of inventory item ids to check (e.g. just the
 *   items deducted by a new order)
 * - ignoreCooldown: true to alert even when the cooldown is active
 */
export async function runLowStockCheck({
  triggeredBy = "cron",
  itemIds = null,
  ignoreCooldown = false,
} = {}) {
  if (checkInProgress) {
    return { sent: false, reason: "in_progress", itemCount: 0, items: [] };
  }

  checkInProgress = true;

  try {
    const settings = await loadSettings();
    const recipient = String(
      settings.adminAlertEmail || process.env.ADMIN_ALERT_EMAIL || ""
    )
      .trim()
      .toLowerCase();

    if (!recipient) {
      return { sent: false, reason: "no_recipient", itemCount: 0, items: [] };
    }

    const query =
      Array.isArray(itemIds) && itemIds.length > 0
        ? { _id: { $in: itemIds } }
        : {};
    const candidates = await InventoryItem.find(query)
      .sort({ category: 1, name: 1 })
      .lean();

    const now = Date.now();
    const cooldownMs =
      Math.max(1, Number(settings.alertCooldownMinutes) || 60) * 60 * 1000;

    const alertItems = [];
    for (const item of candidates) {
      const threshold = getThreshold(item, settings.globalLowStockThreshold);

      if (!isLow(item, settings.globalLowStockThreshold)) {
        continue;
      }

      if (!ignoreCooldown && item.lastLowStockAlertAt) {
        const last = new Date(item.lastLowStockAlertAt).getTime();
        if (Number.isFinite(last) && now - last < cooldownMs) {
          continue;
        }
      }

      alertItems.push({
        itemId: item._id,
        id: item._id.toString(),
        name: item.name,
        category: item.category,
        stock: item.stock,
        threshold,
      });
    }

    if (alertItems.length === 0) {
      return { sent: false, reason: "no_low_stock", itemCount: 0, items: [] };
    }

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(
      /\/$/,
      ""
    );
    const { subject, html, text } = buildLowStockAlertEmail({
      items: alertItems.map(({ name, category, stock, threshold }) => ({
        name,
        category,
        stock,
        threshold,
      })),
      dashboardUrl: `${clientUrl}/admin/inventory`,
      triggeredBy,
    });

    const logItems = alertItems.map((item) => ({
      itemId: item.itemId,
      name: item.name,
      category: item.category,
      stock: item.stock,
      threshold: item.threshold,
    }));

    try {
      const result = await sendEmail({ to: recipient, subject, html, text });
      const logStatus = result.status === "sent" ? "sent" : "logged_dev";

      const log = await StockAlertLog.create({
        items: logItems,
        sentTo: recipient,
        status: logStatus,
        triggeredBy,
      });

      const alertedAt = new Date();
      await InventoryItem.updateMany(
        { _id: { $in: alertItems.map((item) => item.itemId) } },
        { $set: { lastLowStockAlertAt: alertedAt } }
      );

      const publicItems = alertItems.map(({ itemId, ...rest }) => rest);
      emitLowStockAlert({
        items: publicItems,
        sentTo: recipient,
        triggeredBy,
        alertedAt,
      });

      return {
        sent: true,
        status: logStatus,
        itemCount: publicItems.length,
        items: publicItems,
        sentTo: recipient,
        logId: log._id.toString(),
      };
    } catch (error) {
      await StockAlertLog.create({
        items: logItems,
        sentTo: recipient,
        status: "failed",
        errorMessage: error.message,
        triggeredBy,
      });
      throw error;
    }
  } finally {
    checkInProgress = false;
  }
}

function scheduleWithExpression(expression) {
  stopLowStockCron();

  if (!cron.validate(expression)) {
    console.error(
      `Low-stock cron schedule is invalid: "${expression}". Cron not started.`
    );
    return false;
  }

  scheduledTask = cron.schedule(expression, () => {
    runLowStockCheck({ triggeredBy: "cron" }).catch((error) => {
      console.error(`Low-stock cron check failed: ${error.message}`);
    });
  });
  scheduledExpression = expression;
  return true;
}

export async function startLowStockCron() {
  const settings = await loadSettings();
  const expression = settings.cronSchedule || DEFAULT_SETTINGS.cronSchedule;
  return scheduleWithExpression(expression);
}

export function rescheduleLowStockCron(expression) {
  return scheduleWithExpression(expression);
}

export function stopLowStockCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  scheduledExpression = null;
}

export function isLowStockCronActive() {
  return Boolean(scheduledTask);
}

export function getLowStockCronExpression() {
  return scheduledExpression;
}
