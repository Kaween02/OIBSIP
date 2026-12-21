import mongoose from "mongoose";
import { User } from "../models/index.js";
import { verifyAccessToken } from "../utils/tokens.js";

/**
 * Require a valid Bearer token and attach the user to req.user.
 */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.trim().split(/\s+/);

  if (!token || scheme.toLowerCase() !== "bearer") {
    return res.status(401).json({ message: "Authentication required." });
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Token has expired. Please log in again."
        : "Invalid token. Please log in again.";

    return res.status(401).json({ message });
  }

  try {
    if (!decoded.sub || !mongoose.isValidObjectId(decoded.sub)) {
      return res.status(401).json({ message: "Invalid token. Please log in again." });
    }

    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({ message: "Account no longer exists." });
    }

    if (user.role === "user" && !user.isVerified) {
      return res.status(403).json({
        message: "Please verify your email address before logging in.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Require an admin user. Use after requireAuth.
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }

  return next();
}
