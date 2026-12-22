import mongoose from "mongoose";
import { InventoryItem, Order, Pizza } from "../models/index.js";

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Sum the total quantity to deduct per InventoryItem for a list of order
 * items. Works for both signature pizzas (via recipeInventoryRefs) and
 * custom pizzas (via snapshot item ids).
 * Returns Map<string, number> of inventoryItemId -> totalQtyToDeduct.
 */
export async function aggregateInventoryRequirements(orderItems = []) {
  const requirements = new Map();

  const add = (itemId, qty) => {
    if (!itemId || !qty) {
      return;
    }
    const key = itemId.toString();
    requirements.set(key, (requirements.get(key) || 0) + qty);
  };

  const signaturePizzaIds = [];

  for (const item of orderItems || []) {
    if (item.type === "signature") {
      if (item.pizza) {
        signaturePizzaIds.push(item.pizza);
      }
    } else if (item.type === "custom" && item.customSelection) {
      const selection = item.customSelection;
      const snapshots = [
        selection.base,
        selection.sauce,
        selection.cheese,
        ...(selection.vegetables || []),
      ];

      for (const snapshot of snapshots) {
        if (snapshot?.item) {
          add(snapshot.item, item.qty);
        }
      }
    }
  }

  if (signaturePizzaIds.length > 0) {
    const pizzas = await Pizza.find({ _id: { $in: signaturePizzaIds } })
      .select("recipeInventoryRefs")
      .lean();

    const pizzaById = new Map(pizzas.map((pizza) => [pizza._id.toString(), pizza]));

    for (const item of orderItems) {
      if (item.type !== "signature" || !item.pizza) {
        continue;
      }

      const pizza = pizzaById.get(item.pizza.toString());
      if (!pizza) {
        continue;
      }

      for (const ref of pizza.recipeInventoryRefs || []) {
        add(ref.item, (ref.qty || 1) * item.qty);
      }
    }
  }

  return requirements;
}

function isTransactionUnsupportedError(error) {
  if (!error) {
    return false;
  }

  const message = String(error.message || "");

  return (
    error.code === 20 ||
    error.codeName === "IllegalOperation" ||
    message.includes(
      "Transaction numbers are only allowed on a replica set member or mongos"
    ) ||
    message.includes("does not support transactions") ||
    message.includes("Transactions are not supported")
  );
}

function buildClaimUpdate({
  gatewayPaymentId,
  md5sig,
  method,
  statusCode,
  statusMessage,
}) {
  return {
    $set: {
      stockDeducted: true,
      "payment.status": "paid",
      "payment.gatewayPaymentId": gatewayPaymentId,
      "payment.md5sig": md5sig,
      "payment.method": method ?? null,
      "payment.statusCode": statusCode,
      "payment.statusMessage": statusMessage ?? null,
      "payment.paidAt": new Date(),
    },
  };
}

async function findIngredientName(itemId, session) {
  const query = InventoryItem.findById(itemId).select("name").lean();
  if (session) {
    query.session(session);
  }
  const item = await query;
  return item?.name || "an ingredient";
}

async function rollbackClaim(orderId) {
  await Order.updateOne(
    { _id: orderId },
    {
      $set: { stockDeducted: false, "payment.status": "pending" },
      $unset: {
        "payment.paidAt": "",
        "payment.gatewayPaymentId": "",
        "payment.md5sig": "",
        "payment.method": "",
        "payment.statusCode": "",
        "payment.statusMessage": "",
      },
    }
  );
}

/**
 * Standalone MongoDB fallback: atomic claim, then sequential conditional
 * decrements with compensating rollbacks if a decrement fails.
 */
async function confirmWithoutTransaction({
  order,
  requirements,
  gatewayPaymentId,
  md5sig,
  method,
  statusCode,
  statusMessage,
}) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: false },
    buildClaimUpdate({
      gatewayPaymentId,
      md5sig,
      method,
      statusCode,
      statusMessage,
    }),
    { returnDocument: "after" }
  );

  if (!claimed) {
    const fresh = await Order.findById(order._id);
    return {
      order: fresh,
      alreadyProcessed: true,
      deductedItemIds: [],
    };
  }

  const deducted = [];

  try {
    for (const [itemId, qty] of requirements) {
      const updated = await InventoryItem.findOneAndUpdate(
        { _id: itemId, available: true, stock: { $gte: qty } },
        { $inc: { stock: -qty } },
        { returnDocument: "after" }
      );

      if (!updated) {
        const name = await findIngredientName(itemId);
        throw httpError(409, `Not enough stock for ${name}.`);
      }

      deducted.push({ itemId, qty });
    }
  } catch (error) {
    // Compensate: give back every unit already taken.
    for (const { itemId, qty } of deducted) {
      await InventoryItem.updateOne({ _id: itemId }, { $inc: { stock: qty } });
    }

    await rollbackClaim(order._id);
    throw error;
  }

  return {
    order: claimed,
    alreadyProcessed: false,
    deductedItemIds: deducted.map((entry) => entry.itemId),
  };
}

/**
 * Mark an order as paid and deduct stock exactly once.
 * Uses a MongoDB transaction when available; falls back to tracked
 * conditional decrements on standalone deployments.
 */
export async function confirmPaidOrderAndDeductStock({
  orderId,
  gatewayPaymentId,
  md5sig,
  method = null,
  statusCode = "2",
  statusMessage = null,
}) {
  const order = await Order.findById(orderId);

  if (!order) {
    throw httpError(404, "Order not found.");
  }

  // Idempotency guard: already paid and stock already taken.
  if (order.payment?.status === "paid" && order.stockDeducted === true) {
    return { order, alreadyProcessed: true, deductedItemIds: [] };
  }

  const requirements = await aggregateInventoryRequirements(order.items);
  const claimFields = {
    gatewayPaymentId,
    md5sig,
    method,
    statusCode,
    statusMessage,
  };

  // ---------------------------------------------------------------------
  // Path 1: multi-document transaction (replica set / Atlas).
  // ---------------------------------------------------------------------
  const session = await mongoose.startSession();
  let result = null;
  let transactionError = null;

  try {
    await session.withTransaction(async () => {
      // Atomically claim the order so two requests cannot both process it.
      const claimed = await Order.findOneAndUpdate(
        { _id: order._id, stockDeducted: false },
        buildClaimUpdate(claimFields),
        { returnDocument: "after", session }
      );

      if (!claimed) {
        result = { alreadyProcessed: true };
        return;
      }

      const deductedItemIds = [];

      for (const [itemId, qty] of requirements) {
        const updated = await InventoryItem.findOneAndUpdate(
          { _id: itemId, available: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { returnDocument: "after", session }
        );

        if (!updated) {
          const name = await findIngredientName(itemId, session);
          throw httpError(409, `Not enough stock for ${name}.`);
        }

        deductedItemIds.push(itemId);
      }

      result = {
        order: claimed,
        alreadyProcessed: false,
        deductedItemIds,
      };
    });
  } catch (error) {
    transactionError = error;
  } finally {
    await session.endSession();
  }

  if (transactionError) {
    if (!isTransactionUnsupportedError(transactionError)) {
      throw transactionError;
    }

    // -------------------------------------------------------------------
    // Path 2: standalone MongoDB without transaction support.
    // -------------------------------------------------------------------
    return confirmWithoutTransaction({
      order,
      requirements,
      ...claimFields,
    });
  }

  if (result?.alreadyProcessed) {
    const fresh = await Order.findById(order._id);
    return { order: fresh, alreadyProcessed: true, deductedItemIds: [] };
  }

  return result;
}
