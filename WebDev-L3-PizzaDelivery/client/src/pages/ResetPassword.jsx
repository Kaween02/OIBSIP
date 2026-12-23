import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");

    if (!token) {
      setError("This reset link is missing its token.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const { data } = await api.post(
        `/auth/reset-password/${encodeURIComponent(token)}`,
        { password }
      );
      setDone(
        data?.message || "Password reset successfully. You can now log in."
      );
      toast.success("Password updated. You can sign in now.");
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Reset link is invalid or has expired.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthShell
        eyebrow="Account Updated"
        title="Password Reset"
        description={done}
      >
        <Link to="/login" className="btn-primary h-11 w-full">
          Sign In
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Account Help"
      title="Reset Password"
      description="Choose a new password for your account."
      footer={
        <Link
          to="/login"
          className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
        >
          Back to Sign In
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="reset-password" className="field-label">
            New Password
          </label>
          <div className="relative">
            <input
              id="reset-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="field-input pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-charcoal/50 transition-colors hover:bg-cream hover:text-charcoal"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-charcoal/50">
            Use at least 8 characters with one letter and one number.
          </p>
        </div>

        <div>
          <label htmlFor="reset-confirm" className="field-label">
            Confirm New Password
          </label>
          <input
            id="reset-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Repeat your new password"
            className="field-input"
            required
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary h-11 w-full"
        >
          {submitting ? "Updating password..." : "Reset Password"}
        </button>
      </form>
    </AuthShell>
  );
}
