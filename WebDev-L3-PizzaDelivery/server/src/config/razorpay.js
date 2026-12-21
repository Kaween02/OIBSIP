import crypto from "crypto";
import Razorpay from "razorpay";

let cachedClient = null;

// Template values from .env.example count as "not configured".
const KEY_ID_PLACEHOLDER = "rzp_test_xxxxxxxxxxxxxx";
const KEY_SECRET_PLACEHOLDER = "replace_with_razorpay_key_secret";

function notConfiguredError() {
  const error = new Error(
    "Razorpay test credentials are not configured on the server."
  );
  error.statusCode = 503;
  return error;
}

function readCredential(value, placeholder) {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed || trimmed === placeholder) {
    return "";
  }

  return trimmed;
}

export function isRazorpayConfigured() {
  return Boolean(
    readCredential(process.env.RAZORPAY_KEY_ID, KEY_ID_PLACEHOLDER) &&
      readCredential(process.env.RAZORPAY_KEY_SECRET, KEY_SECRET_PLACEHOLDER)
  );
}

/**
 * Lazily create and cache the Razorpay client. Never runs at startup.
 * Throws 503 when credentials are missing.
 */
export function getRazorpayClient() {
  const keyId = readCredential(process.env.RAZORPAY_KEY_ID, KEY_ID_PLACEHOLDER);
  const keySecret = readCredential(
    process.env.RAZORPAY_KEY_SECRET,
    KEY_SECRET_PLACEHOLDER
  );

  if (!keyId || !keySecret) {
    throw notConfiguredError();
  }

  if (!cachedClient) {
    cachedClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return cachedClient;
}

/**
 * Verify a Razorpay payment signature with a timing-safe compare.
 * Returns true/false; never throws on malformed signatures.
 * Throws 503 when the key secret is not configured.
 */
export function verifyRazorpaySignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
} = {}) {
  const secret = readCredential(
    process.env.RAZORPAY_KEY_SECRET,
    KEY_SECRET_PLACEHOLDER
  );

  if (!secret) {
    throw notConfiguredError();
  }

  if (
    typeof razorpayOrderId !== "string" ||
    typeof razorpayPaymentId !== "string" ||
    typeof razorpaySignature !== "string"
  ) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const signature = razorpaySignature.trim();

  // Must be pure hex with the exact length of the expected digest.
  if (!/^[0-9a-fA-F]+$/.test(signature) || signature.length !== expectedHex.length) {
    return false;
  }

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const actualBuf = Buffer.from(signature, "hex");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}
