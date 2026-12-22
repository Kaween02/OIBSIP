import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB } from "../config/db.js";
import { User, InventoryItem, Pizza, Setting } from "../models/index.js";

const BCRYPT_SALT_ROUNDS = 12;
const NEAR_THRESHOLD_MARGIN = 5;

const REQUIRED_ENV_KEYS = [
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
  "SEED_DEMO_EMAIL",
  "SEED_DEMO_PASSWORD",
];

// ---------------------------------------------------------------------------
// Seed data (all prices in LKR)
// ---------------------------------------------------------------------------

const INVENTORY_ITEMS = [
  // Bases (5)
  {
    name: "Classic Hand-Tossed",
    category: "base",
    price: 450,
    stock: 60,
    description: "Hand-stretched dough, baked golden in the wood-fired oven.",
  },
  {
    name: "Thin Crust",
    category: "base",
    price: 500,
    stock: 50,
    description: "Crisp, light crust with a charred edge.",
  },
  {
    name: "Deep Dish Pan",
    category: "base",
    price: 600,
    stock: 40,
    description: "Thick, buttery pan crust with a soft centre.",
  },
  {
    name: "Cheese Burst",
    category: "base",
    price: 700,
    stock: 35,
    description: "Hand-tossed crust filled with a molten cheese core.",
  },
  {
    name: "Gluten-Free Crust",
    category: "base",
    price: 750,
    stock: 21,
    description: "Stone-baked gluten-free crust with a nutty finish.",
  },

  // Sauces (5)
  {
    name: "Classic San Marzano Marinara",
    category: "sauce",
    price: 150,
    stock: 80,
    description: "Slow-cooked San Marzano tomatoes, garlic and basil.",
  },
  {
    name: "Spicy BBQ",
    category: "sauce",
    price: 180,
    stock: 55,
    description: "Smoky barbecue sauce with a gentle chilli kick.",
  },
  {
    name: "Creamy Garlic",
    category: "sauce",
    price: 180,
    stock: 45,
    description: "Roasted garlic in a smooth cream base.",
  },
  {
    name: "Basil Pesto",
    category: "sauce",
    price: 250,
    stock: 40,
    description: "Fresh basil, pine nuts and parmesan.",
  },
  {
    name: "Zesty Buffalo",
    category: "sauce",
    price: 200,
    stock: 42,
    description: "Tangy hot buffalo sauce with a bright finish.",
  },

  // Cheeses (4)
  {
    name: "Mozzarella Blend",
    category: "cheese",
    price: 250,
    stock: 75,
    description: "Stretchy, milky mozzarella that melts evenly.",
  },
  {
    name: "Aged Cheddar",
    category: "cheese",
    price: 290,
    stock: 45,
    description: "Sharp, matured cheddar for a bold bite.",
  },
  {
    name: "Parmesan",
    category: "cheese",
    price: 350,
    stock: 38,
    description: "Aged parmesan with a salty, savoury depth.",
  },
  {
    name: "Vegan Mozzarella",
    category: "cheese",
    price: 390,
    stock: 18,
    description: "Plant-based mozzarella that melts just like dairy.",
  },

  // Vegetables (8)
  {
    name: "Bell Peppers",
    category: "vegetable",
    price: 90,
    stock: 65,
    description: "Sweet tricolour peppers, sliced fresh.",
  },
  {
    name: "Mushrooms",
    category: "vegetable",
    price: 140,
    stock: 55,
    description: "Earthy button mushrooms, sautéed until golden.",
  },
  {
    name: "Red Onions",
    category: "vegetable",
    price: 80,
    stock: 70,
    description: "Crisp red onion rings with a sweet finish.",
  },
  {
    name: "Black Olives",
    category: "vegetable",
    price: 160,
    stock: 21,
    description: "Pitted black olives, sliced.",
  },
  {
    name: "Jalapeños",
    category: "vegetable",
    price: 120,
    stock: 50,
    description: "Fiery jalapeño slices for heat lovers.",
  },
  {
    name: "Sweet Corn",
    category: "vegetable",
    price: 100,
    stock: 60,
    description: "Juicy golden corn kernels.",
  },
  {
    name: "Fresh Spinach",
    category: "vegetable",
    price: 120,
    stock: 48,
    description: "Tender baby spinach leaves.",
  },
  {
    name: "Cherry Tomatoes",
    category: "vegetable",
    price: 130,
    stock: 52,
    description: "Halved cherry tomatoes, sweet and bright.",
  },
];

const PIZZAS = [
  {
    name: "Margherita Reale",
    slug: "margherita-reale",
    category: "Best Sellers",
    description:
      "San Marzano marinara, mozzarella blend and sweet cherry tomatoes on a thin, wood-fired crust.",
    price: 1450,
    isFeaturedHero: true,
    recipe: [
      ["base", "Thin Crust"],
      ["sauce", "Classic San Marzano Marinara"],
      ["cheese", "Mozzarella Blend"],
      ["vegetable", "Cherry Tomatoes"],
    ],
  },
  {
    name: "Four Cheese Formaggio",
    slug: "four-cheese-formaggio",
    category: "Best Sellers",
    description:
      "Mozzarella, aged cheddar, parmesan and vegan mozzarella melted over marinara in a deep dish pan.",
    price: 1950,
    isFeaturedHero: true,
    recipe: [
      ["base", "Deep Dish Pan"],
      ["sauce", "Classic San Marzano Marinara"],
      ["cheese", "Mozzarella Blend"],
      ["cheese", "Aged Cheddar"],
      ["cheese", "Parmesan"],
      ["cheese", "Vegan Mozzarella"],
    ],
  },
  {
    name: "Garden Pesto Supreme",
    slug: "garden-pesto-supreme",
    category: "Vegetarian",
    description:
      "Basil pesto, mozzarella, bell peppers, mushrooms and cherry tomatoes on a hand-tossed crust.",
    price: 1750,
    isFeaturedHero: false,
    recipe: [
      ["base", "Classic Hand-Tossed"],
      ["sauce", "Basil Pesto"],
      ["cheese", "Mozzarella Blend"],
      ["vegetable", "Bell Peppers"],
      ["vegetable", "Mushrooms"],
      ["vegetable", "Cherry Tomatoes"],
    ],
  },
  {
    name: "Fiery Buffalo Veggie",
    slug: "fiery-buffalo-veggie",
    category: "Vegetarian",
    description:
      "Zesty buffalo sauce, vegan mozzarella, jalapeños and sweet corn on a crisp thin crust.",
    price: 1650,
    isFeaturedHero: false,
    recipe: [
      ["base", "Thin Crust"],
      ["sauce", "Zesty Buffalo"],
      ["cheese", "Vegan Mozzarella"],
      ["vegetable", "Jalapeños"],
      ["vegetable", "Sweet Corn"],
    ],
  },
  {
    name: "Gluten-Free Mediterranean",
    slug: "gluten-free-mediterranean",
    category: "Vegetarian",
    description:
      "Gluten-free crust with marinara, vegan mozzarella, black olives, cherry tomatoes and red onions.",
    price: 2150,
    isFeaturedHero: false,
    recipe: [
      ["base", "Gluten-Free Crust"],
      ["sauce", "Classic San Marzano Marinara"],
      ["cheese", "Vegan Mozzarella"],
      ["vegetable", "Black Olives"],
      ["vegetable", "Cherry Tomatoes"],
      ["vegetable", "Red Onions"],
    ],
  },
  {
    name: "Smoky BBQ Chicken",
    slug: "smoky-bbq-chicken",
    category: "Meat Lovers",
    description:
      "Tandoori chicken, spicy BBQ sauce, aged cheddar and red onions on a hand-tossed base.",
    price: 2350,
    isFeaturedHero: true,
    recipe: [
      ["base", "Classic Hand-Tossed"],
      ["sauce", "Spicy BBQ"],
      ["cheese", "Aged Cheddar"],
      ["vegetable", "Red Onions"],
    ],
  },
  {
    name: "Truffle Mushroom Bianca",
    slug: "truffle-mushroom-bianca",
    category: "Signature",
    description:
      "Creamy garlic sauce, parmesan, mushrooms and fresh spinach in a cheese-burst crust.",
    price: 2450,
    isFeaturedHero: false,
    recipe: [
      ["base", "Cheese Burst"],
      ["sauce", "Creamy Garlic"],
      ["cheese", "Parmesan"],
      ["vegetable", "Mushrooms"],
      ["vegetable", "Fresh Spinach"],
    ],
  },
  {
    name: "Carnivore's Feast",
    slug: "carnivores-feast",
    category: "Signature",
    description:
      "Loaded chicken and pepperoni over spicy BBQ, aged cheddar, red onions and jalapeños in a cheese-burst crust.",
    price: 2650,
    isFeaturedHero: false,
    recipe: [
      ["base", "Cheese Burst"],
      ["sauce", "Spicy BBQ"],
      ["cheese", "Aged Cheddar"],
      ["vegetable", "Red Onions"],
      ["vegetable", "Jalapeños"],
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function readSeedEnv() {
  const missing = REQUIRED_ENV_KEYS.filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required seed environment variables: ${missing.join(", ")}. ` +
        "Copy server/.env.example to server/.env and fill them in."
    );
  }

  return {
    adminEmail: process.env.SEED_ADMIN_EMAIL.trim().toLowerCase(),
    adminPassword: process.env.SEED_ADMIN_PASSWORD,
    demoEmail: process.env.SEED_DEMO_EMAIL.trim().toLowerCase(),
    demoPassword: process.env.SEED_DEMO_PASSWORD,
  };
}

async function upsertUser({ name, email, passwordHash, role }) {
  await User.updateOne(
    { email },
    {
      $set: { name, role, isVerified: true },
      $setOnInsert: { email, passwordHash },
    },
    { upsert: true }
  );
}

async function upsertInventoryItem(item) {
  await InventoryItem.updateOne(
    { category: item.category, name: item.name },
    {
      $set: {
        category: item.category,
        price: item.price,
        description: item.description,
      },
      $setOnInsert: {
        stock: item.stock,
        lowStockThreshold: 20,
        available: true,
      },
    },
    { upsert: true }
  );
}

function buildRecipeRefs(pizza, itemsByKey) {
  return pizza.recipe.map(([category, name]) => {
    const item = itemsByKey.get(`${category}|${name}`);
    if (!item) {
      throw new Error(
        `Seed error: inventory item "${name}" (${category}) not found for pizza "${pizza.name}".`
      );
    }
    return { item: item._id, qty: 1 };
  });
}

async function upsertPizza(pizza, itemsByKey) {
  const recipeInventoryRefs = buildRecipeRefs(pizza, itemsByKey);

  await Pizza.updateOne(
    { slug: pizza.slug },
    {
      $set: {
        name: pizza.name,
        category: pizza.category,
        description: pizza.description,
        price: pizza.price,
        imageUrl: `/images/pizzas/${pizza.slug}.jpg`,
        isFeaturedHero: pizza.isFeaturedHero,
        recipeInventoryRefs,
      },
      $setOnInsert: { inStock: true },
    },
    { upsert: true }
  );
}

async function upsertSetting() {
  const adminAlertEmail = (
    process.env.ADMIN_ALERT_EMAIL ||
    process.env.SEED_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();

  await Setting.updateOne(
    { key: "inventoryConfig" },
    {
      $setOnInsert: {
        globalLowStockThreshold: 20,
        adminAlertEmail,
        cronSchedule: "*/15 * * * *",
        alertCooldownMinutes: 60,
      },
    },
    { upsert: true }
  );
}

function printSummary({ items, pizzas }) {
  const line = "-".repeat(68);

  return Promise.all([
    User.countDocuments(),
    InventoryItem.countDocuments(),
    Pizza.countDocuments(),
    Setting.countDocuments(),
  ]).then(([userCount, itemCount, pizzaCount, settingCount]) => {
    console.log(`\n${line}`);
    console.log("Seed summary");
    console.log(line);
    console.log(`Users:           ${userCount} (1 admin, 1 demo customer)`);
    console.log(`Inventory items: ${itemCount}`);
    console.log(`Pizzas:          ${pizzaCount}`);
    console.log(`Settings:        ${settingCount}`);

    const below = items.filter((i) => i.stock <= i.lowStockThreshold);
    const near = items.filter(
      (i) =>
        i.stock > i.lowStockThreshold &&
        i.stock <= i.lowStockThreshold + NEAR_THRESHOLD_MARGIN
    );

    console.log(`\nItems at or below threshold (${below.length}):`);
    if (below.length === 0) {
      console.log("  none");
    } else {
      for (const i of below) {
        console.log(
          `  - [${i.category}] ${i.name}: stock ${i.stock} / threshold ${i.lowStockThreshold}`
        );
      }
    }

    console.log(
      `\nItems near threshold (within ${NEAR_THRESHOLD_MARGIN}, ${near.length}):`
    );
    if (near.length === 0) {
      console.log("  none");
    } else {
      for (const i of near) {
        console.log(
          `  - [${i.category}] ${i.name}: stock ${i.stock} / threshold ${i.lowStockThreshold}`
        );
      }
    }

    console.log("\nExpected pizza images (place in client/public/images/pizzas/):");
    for (const p of pizzas) {
      console.log(`  - ${p.imageUrl}`);
    }
    console.log(`${line}\n`);
  });
}

// ---------------------------------------------------------------------------
// Main seed flow
// ---------------------------------------------------------------------------

async function seed(env) {
  // 1. Users ---------------------------------------------------------------
  const [adminHash, demoHash] = await Promise.all([
    bcrypt.hash(env.adminPassword, BCRYPT_SALT_ROUNDS),
    bcrypt.hash(env.demoPassword, BCRYPT_SALT_ROUNDS),
  ]);

  await upsertUser({
    name: "Slice & Craft Admin",
    email: env.adminEmail,
    passwordHash: adminHash,
    role: "admin",
  });
  await upsertUser({
    name: "Demo Customer",
    email: env.demoEmail,
    passwordHash: demoHash,
    role: "user",
  });

  // 2. Inventory items -----------------------------------------------------
  for (const item of INVENTORY_ITEMS) {
    await upsertInventoryItem(item);
  }

  const items = await InventoryItem.find().lean();
  const itemsByKey = new Map(
    items.map((item) => [`${item.category}|${item.name}`, item])
  );

  // 3. Signature pizzas ----------------------------------------------------
  for (const pizza of PIZZAS) {
    await upsertPizza(pizza, itemsByKey);
  }

  // 4. Default inventory setting ------------------------------------------
  await upsertSetting();

  const pizzas = await Pizza.find().sort({ createdAt: 1 }).lean();
  await printSummary({ items, pizzas });
}

async function main() {
  try {
    const env = readSeedEnv();
    await connectDB();
    await seed(env);
  } catch (error) {
    console.error(`\nSeed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

main();
