import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/index.js";
import { signAccessToken } from "../utils/tokens.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email is too long.")
    .regex(EMAIL_PATTERN, "Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

// POST /api/admin/auth/login
export async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email, role: "admin" }).select(
      "+passwordHash"
    );

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = signAccessToken(user);

    return res.status(200).json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return next(error);
  }
}
