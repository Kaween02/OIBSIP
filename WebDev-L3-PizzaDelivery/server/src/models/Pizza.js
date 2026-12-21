import mongoose from "mongoose";

const recipeInventoryRefSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InventoryItem",
      required: [true, "Recipe item reference is required"],
    },
    qty: {
      type: Number,
      default: 1,
      min: [1, "Recipe quantity must be at least 1"],
    },
  },
  { _id: false }
);

const pizzaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Pizza name is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, "Pizza slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["Best Sellers", "Vegetarian", "Meat Lovers", "Signature"],
      required: [true, "Category is required"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    imageUrl: {
      type: String,
      required: [true, "Image URL is required"],
      trim: true,
    },
    isFeaturedHero: {
      type: Boolean,
      default: false,
    },
    recipeInventoryRefs: {
      type: [recipeInventoryRefSchema],
      default: [],
    },
    inStock: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Pizza = mongoose.models.Pizza || mongoose.model("Pizza", pizzaSchema);

export default Pizza;
