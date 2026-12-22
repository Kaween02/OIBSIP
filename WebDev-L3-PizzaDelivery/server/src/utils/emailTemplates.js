const BRAND = {
  cream: "#F7F5F0",
  charcoal: "#1D1C1A",
  terracotta: "#B84A27",
  muted: "#6B675F",
  border: "#E4DFD5",
  white: "#FFFFFF",
};

const BODY_TEXT_STYLE = `margin:0 0 16px;font-size:15px;line-height:1.7;color:${BRAND.charcoal};`;
const NOTE_STYLE = `margin:0;font-size:13px;line-height:1.6;color:${BRAND.muted};`;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildLayout({ heading, introHtml, ctaLabel, ctaUrl, noteHtml }) {
  const safeUrl = escapeHtml(ctaUrl);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${BRAND.cream};">
    <div style="background-color:${BRAND.cream};padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:${BRAND.charcoal};">
      <div style="max-width:560px;margin:0 auto;background-color:${BRAND.white};border:1px solid ${BRAND.border};border-radius:12px;padding:36px 32px;">
        <p style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;letter-spacing:0.04em;color:${BRAND.terracotta};">Slice &amp; Craft</p>
        <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:normal;line-height:1.3;color:${BRAND.charcoal};">${escapeHtml(heading)}</h1>
        ${introHtml}
        <div style="margin:28px 0;">
          <a href="${safeUrl}" style="display:inline-block;background-color:${BRAND.terracotta};color:${BRAND.white};text-decoration:none;font-size:15px;font-weight:bold;padding:14px 26px;border-radius:8px;">${escapeHtml(ctaLabel)}</a>
        </div>
        <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${BRAND.muted};">If the button does not work, copy and paste this link into your browser:</p>
        <p style="margin:0 0 24px;font-size:13px;line-height:1.6;word-break:break-all;"><a href="${safeUrl}" style="color:${BRAND.terracotta};">${safeUrl}</a></p>
        <p style="${NOTE_STYLE}">${noteHtml}</p>
      </div>
      <p style="max-width:560px;margin:20px auto 0;font-size:12px;line-height:1.6;color:${BRAND.muted};text-align:center;">Wood-fired pizza, delivered with care.<br />You received this email because this address was used on Slice &amp; Craft.</p>
    </div>
  </body>
</html>`;
}

export function buildVerificationEmail({ name, verifyUrl }) {
  const safeName = escapeHtml(name);

  return {
    subject: "Verify your email address - Slice & Craft",
    html: buildLayout({
      heading: "Confirm your email address",
      introHtml:
        `<p style="${BODY_TEXT_STYLE}">Hi ${safeName},</p>` +
        `<p style="${BODY_TEXT_STYLE}">Welcome to Slice &amp; Craft. Please confirm your email address so we can send you order updates and receipts.</p>`,
      ctaLabel: "Verify Email",
      ctaUrl: verifyUrl,
      noteHtml:
        "This link expires in 24 hours. If you did not create a Slice &amp; Craft account, you can safely ignore this email.",
    }),
    text:
      `Hi ${name},\n\n` +
      `Welcome to Slice & Craft. Please verify your email address by opening this link:\n\n` +
      `${verifyUrl}\n\n` +
      `This link expires in 24 hours. If you did not create an account, you can ignore this email.\n\n` +
      `- The Slice & Craft team`,
  };
}

export function buildLowStockAlertEmail({
  items = [],
  dashboardUrl,
  triggeredBy = "cron",
}) {
  const cellBase = `padding:8px 12px;border-bottom:1px solid ${BRAND.border};font-size:14px;`;

  const rowsHtml = items
    .map(
      (item) =>
        `<tr>` +
        `<td style="${cellBase}color:${BRAND.charcoal};">${escapeHtml(item.name)}</td>` +
        `<td style="${cellBase}color:${BRAND.muted};">${escapeHtml(item.category)}</td>` +
        `<td style="${cellBase}color:${BRAND.charcoal};text-align:right;">${escapeHtml(item.stock)}</td>` +
        `<td style="${cellBase}color:${BRAND.muted};text-align:right;">${escapeHtml(item.threshold)}</td>` +
        `</tr>`
    )
    .join("");

  const headCell =
    `padding:8px 12px;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;` +
    `color:${BRAND.muted};border-bottom:1px solid ${BRAND.border};`;

  const introHtml =
    `<p style="${BODY_TEXT_STYLE}">These ingredients are below their low-stock level and need restocking.</p>` +
    `<table style="width:100%;border-collapse:collapse;margin:0 0 8px;">` +
    `<thead><tr>` +
    `<th style="${headCell}text-align:left;">Item</th>` +
    `<th style="${headCell}text-align:left;">Category</th>` +
    `<th style="${headCell}text-align:right;">Stock</th>` +
    `<th style="${headCell}text-align:right;">Alert level</th>` +
    `</tr></thead><tbody>${rowsHtml}</tbody></table>`;

  const lines = items
    .map(
      (item) =>
        `- ${item.name} (${item.category}): stock ${item.stock}, alert level ${item.threshold}`
    )
    .join("\n");

  const count = items.length;

  return {
    subject: `Low stock alert - ${count} item${count === 1 ? "" : "s"} need restocking`,
    html: buildLayout({
      heading: "Low stock alert",
      introHtml,
      ctaLabel: "Open Inventory",
      ctaUrl: dashboardUrl,
      noteHtml: `Triggered by: ${escapeHtml(
        triggeredBy
      )}. You will not get another email for the same item until the cooldown ends or stock is restocked.`,
    }),
    text:
      `Low stock alert\n\n` +
      `These ingredients are below their low-stock level:\n\n` +
      `${lines}\n\n` +
      `Open the admin inventory to restock: ${dashboardUrl}\n\n` +
      `- The Slice & Craft team`,
  };
}

export function buildPasswordResetEmail({ name, resetUrl }) {
  const safeName = escapeHtml(name);

  return {
    subject: "Reset your Slice & Craft password",
    html: buildLayout({
      heading: "Reset your password",
      introHtml:
        `<p style="${BODY_TEXT_STYLE}">Hi ${safeName},</p>` +
        `<p style="${BODY_TEXT_STYLE}">We received a request to reset your Slice &amp; Craft password. Choose a new password using the button below.</p>`,
      ctaLabel: "Reset Password",
      ctaUrl: resetUrl,
      noteHtml:
        "This link expires in 30 minutes. If you did not ask for a password reset, you can ignore this email and your password will stay the same.",
    }),
    text:
      `Hi ${name},\n\n` +
      `We received a request to reset your Slice & Craft password. Open this link to choose a new password:\n\n` +
      `${resetUrl}\n\n` +
      `This link expires in 30 minutes. If you did not ask for a password reset, you can ignore this email.\n\n` +
      `- The Slice & Craft team`,
  };
}
