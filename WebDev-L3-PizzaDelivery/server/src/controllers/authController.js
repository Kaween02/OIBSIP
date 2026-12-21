import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/index.js";
import { sendEmail } from "../config/mailer.js";
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
} from "../utils/emailTemplates.js";
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
} from "../utils/tokens.js";

const BCRYPT_SALT_ROUNDS = 12;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long.")
  .regex(EMAIL_PATTERN, "Enter a valid email address.");

const nameField = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(80, "Name must be at most 80 characters.");

const newPasswordField = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.")
  .regex(/[A-Za-z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

const existingPasswordField = z.string().min(1, "Password is required.");

export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  password: newPasswordField,
});

export const resendVerificationSchema = z.object({
  email: emailField,
});

export const loginSchema = z.object({
  email: emailField,
  password: existingPasswordField,
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z.object({
  password: newPasswordField,
});

const RESEND_MESSAGE =
  "If an unverified account matches that email, a new verification link has been sent.";
const FORGOT_MESSAGE =
  "If an account matches that email, a password reset link has been sent.";

function clientUrl() {
  return (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
}

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
  };
}

async function sendOrLogFailure(emailMessage) {
  try {
    await sendEmail(emailMessage);
  } catch (error) {
    console.error(`Failed to send email to ${emailMessage.to}: ${error.message}`);
  }
}

// POST /api/auth/register
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email }).select("_id").lean();
    if (existing) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const rawToken = generateOpaqueToken();

    await User.create({
      name,
      email,
      passwordHash,
      role: "user",
      isVerified: false,
      verifyTokenHash: hashToken(rawToken),
      verifyTokenExpires: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
    });

    const verifyUrl = `${clientUrl()}/verify-email/${rawToken}`;

    try {
      await sendEmail({
        to: email,
        ...buildVerificationEmail({ name, verifyUrl }),
      });
    } catch (error) {
      return next(error);
    }

    return res.status(201).json({
      message:
        "Registration successful. Please check your email to verify your account.",
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists." });
    }
    return next(error);
  }
}

// GET /api/auth/verify-email/:token
export async function verifyEmail(req, res, next) {
  try {
    const tokenHash = hashToken(req.params.token);

    const user = await User.findOne({
      verifyTokenHash: tokenHash,
      verifyTokenExpires: { $gt: new Date() },
    })
      .select("_id")
      .lean();

    if (!user) {
      return res
        .status(400)
        .json({ message: "Verification link is invalid or has expired." });
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { isVerified: true },
        $unset: { verifyTokenHash: "", verifyTokenExpires: "" },
      }
    );

    return res
      .status(200)
      .json({ message: "Email verified successfully. You can now log in." });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/resend-verification
export async function resendVerification(req, res, next) {
  try {
    const { email } = req.body;

    const user = await User.findOne({
      email,
      role: "user",
      isVerified: false,
    })
      .select("name email")
      .lean();

    if (user) {
      const rawToken = generateOpaqueToken();

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            verifyTokenHash: hashToken(rawToken),
            verifyTokenExpires: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
          },
        }
      );

      const verifyUrl = `${clientUrl()}/verify-email/${rawToken}`;

      await sendOrLogFailure({
        to: user.email,
        ...buildVerificationEmail({ name: user.name, verifyUrl }),
      });
    }

    return res.status(200).json({ message: RESEND_MESSAGE });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+passwordHash");

    // Admins must use the separate admin login endpoint.
    if (!user || user.role !== "user") {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: "Please verify your email address before logging in.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const token = signAccessToken(user);

    return res.status(200).json({ token, user: toPublicUser(user) });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email, role: "user" })
      .select("name email")
      .lean();

    if (user) {
      const rawToken = generateOpaqueToken();

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetPasswordTokenHash: hashToken(rawToken),
            resetPasswordExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          },
        }
      );

      const resetUrl = `${clientUrl()}/reset-password/${rawToken}`;

      await sendOrLogFailure({
        to: user.email,
        ...buildPasswordResetEmail({ name: user.name, resetUrl }),
      });
    }

    return res.status(200).json({ message: FORGOT_MESSAGE });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/reset-password/:token
export async function resetPassword(req, res, next) {
  try {
    const { password } = req.body;
    const tokenHash = hashToken(req.params.token);

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
      role: "user",
    })
      .select("_id")
      .lean();

    if (!user) {
      return res
        .status(400)
        .json({ message: "Reset link is invalid or has expired." });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash },
        $unset: { resetPasswordTokenHash: "", resetPasswordExpires: "" },
      }
    );

    return res
      .status(200)
      .json({ message: "Password reset successfully. You can now log in." });
  } catch (error) {
    return next(error);
  }
}

// GET /api/auth/me
export function getMe(req, res) {
  return res.status(200).json({ user: req.user });
}
