import { Router } from "express";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  listOrders,
  updateOrderStatus,
  updateOrderStatusSchema,
} from "../controllers/adminOrderController.js";

const router = Router();

// Every admin order route requires a logged-in admin.
router.use(requireAuth, requireAdmin);

router.get("/", listOrders);
router.patch(
  "/:id/status",
  validateBody(updateOrderStatusSchema),
  updateOrderStatus
);

export default router;
