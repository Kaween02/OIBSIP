import mongoose from "mongoose";

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, "Setting key is required"],
      unique: true,
      default: "inventoryConfig",
    },
    globalLowStockThreshold: {
      type: Number,
      default: 20,
      min: [0, "Threshold cannot be negative"],
    },
    adminAlertEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    cronSchedule: {
      type: String,
      default: "*/15 * * * *",
    },
    alertCooldownMinutes: {
      type: Number,
      default: 60,
      min: [1, "Cooldown must be at least 1 minute"],
    },
  },
  { timestamps: true }
);

const Setting =
  mongoose.models.Setting || mongoose.model("Setting", settingSchema);

export default Setting;
