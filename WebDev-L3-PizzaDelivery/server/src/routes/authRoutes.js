import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { authRateLimiter, emailActionLimiter } from "../middleware/rateLimiter.js";
import { validateBody } from "../middleware/validate.js";
import {
  forgotPassword,
  forgotPasswordSchema,
  getMe,
  login,
  loginSchema,
  register,
  registerSchema,
  resendVerification,
  resendVerificationSchema,
  resetPassword,
  resetPasswordSchema,
  verifyEmail,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", authRateLimiter, validateBody(registerSchema), register);
router.get("/verify-email/:token", verifyEmail);
router.post(
  "/resend-verification",
  emailActionLimiter,
  validateBody(resendVerificationSchema),
  resendVerification
);
router.post("/login", authRateLimiter, validateBody(loginSchema), login);
router.post(
  "/forgot-password",
  emailActionLimiter,
  validateBody(forgotPasswordSchema),
  forgotPassword
);
router.post(
  "/reset-password/:token",
  authRateLimiter,
  validateBody(resetPasswordSchema),
  resetPassword
);
router.get("/me", requireAuth, getMe);

export default router;
