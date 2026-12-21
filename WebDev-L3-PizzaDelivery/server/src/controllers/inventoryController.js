import { InventoryItem } from "../models/index.js";

const GROUP_KEYS = {
  base: "bases",
  sauce: "sauces",
  cheese: "cheeses",
  vegetable: "vegetables",
};

// Public shape for the Custom Pizza Builder: no raw stock, thresholds, or
// alert timestamps. Only a boolean so disabled options are clear.
function toPublicOption(item) {
  return {
    id: item._id.toString(),
    name: item.name,
    category: item.category,
    price: item.price,
    description: item.description,
    inStock: item.available === true && item.stock > 0,
  };
}

// GET /api/inventory/options
export async function getBuilderOptions(_req, res, next) {
  try {
    const items = await InventoryItem.find({ available: true })
      .sort({ category: 1, price: 1, name: 1 })
      .lean();

    const grouped = {
      bases: [],
      sauces: [],
      cheeses: [],
      vegetables: [],
    };

    for (const item of items) {
      const key = GROUP_KEYS[item.category];
      if (key) {
        grouped[key].push(toPublicOption(item));
      }
    }

    return res.status(200).json(grouped);
  } catch (error) {
    return next(error);
  }
}
