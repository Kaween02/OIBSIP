import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createOrder,
  createOrderSchema,
  markFailedSchema,
  markPaymentFailed,
  payhereNotify,
} from "../controllers/paymentController.js";

const router = Router();

// Public PayHere webhook. PayHere posts here server-to-server (no auth token).
router.post("/payhere/notify", payhereNotify);

router.use(requireAuth);

router.post("/create-order", validateBody(createOrderSchema), createOrder);
router.post("/mark-failed", validateBody(markFailedSchema), markPaymentFailed);

export default router;
