import nodemailer from "nodemailer";

const SMTP_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"];

// Values copied straight from .env.example count as "not configured".
const PLACEHOLDER_VALUES = {
  SMTP_HOST: "smtp.example.com",
  SMTP_USER: "your_smtp_user",
  SMTP_PASS: "your_smtp_password",
};

let cachedTransporter = null;

function isSet(key) {
  const value = process.env[key];
  if (!value || !value.trim()) return false;
  if (PLACEHOLDER_VALUES[key] && value.trim() === PLACEHOLDER_VALUES[key]) {
    return false;
  }
  return true;
}

/**
 * True when all SMTP credentials are present in the environment.
 */
export function isSmtpConfigured() {
  return SMTP_KEYS.every(isSet);
}

function getTransporter() {
  if (!cachedTransporter) {
    const port = Number(process.env.SMTP_PORT);

    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return cachedTransporter;
}

function printDevEmail({ to, subject, text }) {
  const line = "=".repeat(72);

  console.log(`\n${line}`);
  console.log("EMAIL (development mode - SMTP is not configured, so this was not sent)");
  console.log(line);
  console.log(`To:      ${to}`);
  console.log(`Subject: ${subject}`);
  console.log("-".repeat(72));
  console.log(text || "(no plain-text body)");
  console.log(`${line}\n`);
}

/**
 * Send an email through SMTP when credentials exist.
 * In development, with no SMTP credentials, print the email to the terminal.
 * Outside development, missing SMTP credentials throw an explicit error.
 *
 * Returns { status: "sent", messageId } or { status: "logged_dev" }.
 */
export async function sendEmail({ to, subject, html, text }) {
  if (isSmtpConfigured()) {
    const info = await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
      text,
    });

    return { status: "sent", messageId: info.messageId };
  }

  if (process.env.NODE_ENV === "development") {
    printDevEmail({ to, subject, text });
    return { status: "logged_dev" };
  }

  throw new Error(
    "Email service is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS."
  );
}
