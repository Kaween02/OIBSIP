import mongoose from "mongoose";
import { Pizza } from "../models/index.js";
import {
  computePizzaOrderable,
  escapeRegex,
} from "../utils/inventoryStatus.js";

const CATEGORIES = ["Best Sellers", "Vegetarian", "Meat Lovers", "Signature"];

const SORT_OPTIONS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name_asc: { name: 1 },
  newest: { createdAt: -1 },
};

// Internal stock fields stay on the server; only these fields are used to
// compute live availability.
const RECIPE_POPULATE = {
  path: "recipeInventoryRefs.item",
  select: "name category stock available",
};

function toPublicPizza(pizza) {
  return {
    id: pizza._id.toString(),
    name: pizza.name,
    slug: pizza.slug,
    category: pizza.category,
    description: pizza.description,
    price: pizza.price,
    imageUrl: pizza.imageUrl,
    isFeaturedHero: pizza.isFeaturedHero,
    inStock: computePizzaOrderable(pizza),
  };
}

// GET /api/pizzas
export async function listPizzas(req, res, next) {
  try {
    const { category, featured, search, sort } = req.query;
    const filter = {};

    const rawCategory = typeof category === "string" ? category.trim() : "";
    if (
      rawCategory &&
      rawCategory.toLowerCase() !== "all" &&
      rawCategory.toLowerCase() !== "all pizzas"
    ) {
      filter.category = CATEGORIES.includes(rawCategory) ? rawCategory : rawCategory;
    }

    if (featured === "true") {
      filter.isFeaturedHero = true;
    }

    const rawSearch = typeof search === "string" ? search.trim() : "";
    if (rawSearch) {
      const pattern = new RegExp(escapeRegex(rawSearch), "i");
      filter.$or = [{ name: pattern }, { description: pattern }];
    }

    const sortSpec =
      typeof sort === "string" && SORT_OPTIONS[sort]
        ? SORT_OPTIONS[sort]
        : SORT_OPTIONS.newest;

    const pizzas = await Pizza.find(filter)
      .sort(sortSpec)
      .populate(RECIPE_POPULATE)
      .lean();

    return res.status(200).json({
      count: pizzas.length,
      pizzas: pizzas.map(toPublicPizza),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/pizzas/:idOrSlug
export async function getPizza(req, res, next) {
  try {
    const { idOrSlug } = req.params;

    const query = mongoose.Types.ObjectId.isValid(idOrSlug)
      ? { _id: idOrSlug }
      : { slug: String(idOrSlug).toLowerCase() };

    const pizza = await Pizza.findOne(query).populate(RECIPE_POPULATE).lean();

    if (!pizza) {
      return res.status(404).json({ message: "Pizza not found." });
    }

    // Names only; never expose stock counts.
    const ingredients = (pizza.recipeInventoryRefs || [])
      .filter((ref) => ref.item)
      .map((ref) => ({
        name: ref.item.name,
        category: ref.item.category,
      }));

    return res.status(200).json({
      pizza: {
        ...toPublicPizza(pizza),
        ingredients,
      },
    });
  } catch (error) {
    return next(error);
  }
}
