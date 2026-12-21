import crypto from "crypto";
import jwt from "jsonwebtoken";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || !secret.trim()) {
    throw new Error("JWT_SECRET is missing. Set JWT_SECRET in server/.env.");
  }

  return secret;
}

/**
 * Random, URL-safe token sent to the user by email.
 */
export function generateOpaqueToken() {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * SHA-256 hex digest stored in the database. The raw token is never stored.
 */
export function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

/**
 * Sign a JWT access token for a user document.
 */
export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

/**
 * Verify and decode a JWT access token. Throws on invalid or expired tokens.
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret());
}
