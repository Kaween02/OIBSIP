import crypto from "crypto";

function md5Upper(value) {
  return crypto
    .createHash("md5")
    .update(String(value))
    .digest("hex")
    .toUpperCase();
}

/**
 * True when both PayHere merchant credentials are present.
 */
export function isPayHereConfigured() {
  return Boolean(
    (process.env.PAYHERE_MERCHANT_ID || "").trim() &&
      (process.env.PAYHERE_MERCHANT_SECRET || "").trim()
  );
}

/**
 * PayHere expects amounts with exactly 2 decimal places and no commas.
 */
export function formatPayHereAmount(amount) {
  return Number(amount).toFixed(2);
}

/**
 * Read PayHere settings from the environment.
 * Throws 503 when merchant credentials are missing. Never crashes startup.
 */
export function getPayHereConfig() {
  const merchantId = (process.env.PAYHERE_MERCHANT_ID || "").trim();
  const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || "").trim();

  if (!merchantId || !merchantSecret) {
    const error = new Error(
      "PayHere Sandbox credentials are not configured on the server."
    );
    error.statusCode = 503;
    throw error;
  }

  return {
    merchantId,
    merchantSecret,
    sandbox: process.env.PAYHERE_SANDBOX !== "false",
    notifyUrl: process.env.PAYHERE_NOTIFY_URL || "",
    currency: process.env.CURRENCY || "LKR",
  };
}

/**
 * Hash for the browser checkout (payhere.js startPayment).
 * Upper-case MD5 of merchant_id + order_id + amount + currency + MD5(secret).
 */
export function generateCheckoutHash({
  merchantId,
  orderId,
  amount,
  currency,
  merchantSecret,
}) {
  const amountFormatted = formatPayHereAmount(amount);
  const hashedSecret = md5Upper(merchantSecret);
  return md5Upper(
    `${merchantId}${orderId}${amountFormatted}${currency}${hashedSecret}`
  );
}

/**
 * Verify the md5sig of a PayHere server notification.
 * Returns true or false. Throws 503 only when the merchant secret is missing.
 */
export function verifyNotifySignature({
  merchantId,
  orderId,
  payhereAmount,
  payhereCurrency,
  statusCode,
  md5sig,
} = {}) {
  const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || "").trim();

  if (!merchantSecret) {
    const error = new Error(
      "PayHere Sandbox credentials are not configured on the server."
    );
    error.statusCode = 503;
    throw error;
  }

  if (typeof md5sig !== "string" || !/^[0-9a-fA-F]{32}$/.test(md5sig.trim())) {
    return false;
  }

  if (
    merchantId === undefined ||
    merchantId === null ||
    orderId === undefined ||
    orderId === null ||
    payhereAmount === undefined ||
    payhereAmount === null ||
    payhereCurrency === undefined ||
    payhereCurrency === null ||
    statusCode === undefined ||
    statusCode === null
  ) {
    return false;
  }

  const expected = md5Upper(
    `${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${md5Upper(
      merchantSecret
    )}`
  );

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(md5sig.trim().toUpperCase(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function buildItemsSummary(items = []) {
  const summary = (items || [])
    .map((item) => `${item.name}${item.size ? ` (${item.size})` : ""} x${item.qty}`)
    .join(", ");

  if (summary.length <= 200) {
    return summary;
  }

  return `${summary.slice(0, 197)}...`;
}

/**
 * Build the exact object that payhere.startPayment(...) needs.
 * merchantSecret is used only for the hash and is never returned.
 */
export function buildPayHereCheckoutPayload({ order, customer } = {}) {
  const config = getPayHereConfig();
  const clientUrl = (
    process.env.CLIENT_URL || "http://localhost:5173"
  ).replace(/\/$/, "");

  const nameParts = String(order.deliveryAddress?.fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || "Customer";
  const currency = order.currency || config.currency;

  return {
    sandbox: config.sandbox,
    merchant_id: config.merchantId,
    return_url: `${clientUrl}/orders`,
    cancel_url: `${clientUrl}/checkout`,
    notify_url: config.notifyUrl,
    order_id: order.orderNumber,
    items: buildItemsSummary(order.items),
    amount: formatPayHereAmount(order.totalAmount),
    currency,
    hash: generateCheckoutHash({
      merchantId: config.merchantId,
      orderId: order.orderNumber,
      amount: order.totalAmount,
      currency,
      merchantSecret: config.merchantSecret,
    }),
    first_name: firstName,
    last_name: lastName,
    email: customer?.email || "",
    phone: order.deliveryAddress?.phone || "",
    address: order.deliveryAddress?.street || "",
    city: order.deliveryAddress?.city || "",
    country: "Sri Lanka",
    custom_1: order._id.toString(),
  };
}
