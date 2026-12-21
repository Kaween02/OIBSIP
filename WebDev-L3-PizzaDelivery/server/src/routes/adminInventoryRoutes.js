import { Router } from "express";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createInventoryItem,
  createInventorySchema,
  deleteInventoryItem,
  getInventoryItem,
  listInventory,
  updateInventoryItem,
  updateInventorySchema,
} from "../controllers/adminInventoryController.js";

const router = Router();

// Every admin inventory route requires a logged-in admin.
router.use(requireAuth, requireAdmin);

router.get("/", listInventory);
router.post("/", validateBody(createInventorySchema), createInventoryItem);
router.get("/:id", getInventoryItem);
router.patch(
  "/:id",
  validateBody(updateInventorySchema),
  updateInventoryItem
);
router.delete("/:id", deleteInventoryItem);

export default router;
