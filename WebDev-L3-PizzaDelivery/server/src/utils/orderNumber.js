import mongoose from "mongoose";

/**
 * Generate the next sequential order number for the current year,
 * e.g. SC-2026-0001. Uses an atomic counter document in MongoDB.
 */
export async function generateOrderNumber() {
  const year = new Date().getFullYear();

  const result = await mongoose.connection
    .collection("counters")
    .findOneAndUpdate(
      { _id: `order_${year}` },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );

  // Works for both driver return shapes (doc directly or { value }).
  const seq = result?.seq ?? result?.value?.seq ?? 1;

  return `SC-${year}-${String(seq).padStart(4, "0")}`;
}
