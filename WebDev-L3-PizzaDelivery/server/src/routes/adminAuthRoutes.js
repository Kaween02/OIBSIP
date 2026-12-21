import { Router } from "express";
import { authRateLimiter } from "../middleware/rateLimiter.js";
import { validateBody } from "../middleware/validate.js";
import {
  adminLogin,
  adminLoginSchema,
} from "../controllers/adminAuthController.js";

const router = Router();

router.post(
  "/login",
  authRateLimiter,
  validateBody(adminLoginSchema),
  adminLogin
);

export default router;
