import rateLimit from "express-rate-limit";

const WINDOW_MS = 15 * 60 * 1000;

function createLimiter(limit) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        message: "Too many requests. Please try again later.",
      }),
  });
}

// Login and register: 20 requests per 15 minutes per IP.
export const authRateLimiter = createLimiter(20);

// Forgot password and resend verification: 5 requests per 15 minutes per IP.
export const emailActionLimiter = createLimiter(5);
