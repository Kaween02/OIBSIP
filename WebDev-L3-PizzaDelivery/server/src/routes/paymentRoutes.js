import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createOrder,
  createOrderSchema,
  markFailedSchema,
  markPaymentFailed,
  verifyPayment,
  verifyPaymentSchema,
} from "../controllers/paymentController.js";

const router = Router();

router.use(requireAuth);

router.post("/create-order", validateBody(createOrderSchema), createOrder);
router.post("/verify", validateBody(verifyPaymentSchema), verifyPayment);
router.post("/mark-failed", validateBody(markFailedSchema), markPaymentFailed);

export default router;
