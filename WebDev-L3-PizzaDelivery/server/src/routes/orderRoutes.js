import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getOrderById, listMyOrders } from "../controllers/orderController.js";

const router = Router();

router.use(requireAuth);

router.get("/my", listMyOrders);
router.get("/:id", getOrderById);

export default router;
