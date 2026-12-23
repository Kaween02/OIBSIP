import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import AuthCardLayout from "../components/AuthCardLayout.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import PasswordRequirements from "../components/PasswordRequirements.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

function mapFieldErrors(err) {
  const errors = err?.response?.data?.errors;
  if (!Array.isArray(errors)) {
    return {};
  }

  return errors.reduce((acc, entry) => {
    const field = typeof entry?.field === "string" ? entry.field : "";
    const message = typeof entry?.message === "string" ? entry.message.trim() : "";
    if (field && message && !acc[field]) {
      acc[field] = message;
    }
    return acc;
  }, {});
}

export default function ResetPasswordPage() {
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");

  const updatePassword = (event) => {
    setPassword(event.target.value);
    if (fieldErrors.password) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.password;
        return next;
      });
    }
  };

  const updateConfirm = (event) => {
    setConfirmPassword(event.target.value);
    if (fieldErrors.confirmPassword) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.confirmPassword;
        return next;
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setFieldErrors({});

    if (!token) {
      setError("This reset link is missing its token.");
      return;
    }

    const errors = {};

    if (!password) {
      errors.password = "Password is required.";
    } else if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (!/[A-Za-z]/.test(password)) {
      errors.password = "Password must contain at least one letter.";
    } else if (!/\d/.test(password)) {
      errors.password = "Password must contain at least one number.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Confirm your new password.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);

    try {
      const { data } = await api.post(
        `/auth/reset-password/${encodeURIComponent(token)}`,
        { password }
      );
      setDoneMessage(
        data?.message || "Password reset successfully. You can now log in."
      );
    } catch (err) {
      setFieldErrors(mapFieldErrors(err));
      setError(
        getApiErrorMessage(err, "Reset link is invalid or has expired.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (doneMessage) {
    return (
      <AuthCardLayout
        eyebrow="Account Updated"
        title="Password Reset"
        subtitle={doneMessage}
        footer={
          <Link
            to="/login"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Back to Sign In
          </Link>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-basil/10 text-basil">
            <CheckCircle2
              className="h-7 w-7"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
            Your new password is saved. Sign in with your email and new
            password.
          </p>
          <Link to="/login" className="btn-primary mt-4 h-11 w-full px-4">
            Sign In
          </Link>
        </div>
      </AuthCardLayout>
    );
  }

  return (
    <AuthCardLayout
      eyebrow="Account Help"
      title="Reset Password"
      subtitle="Choose a new password for your account."
      footer={
        <>
          Remembered it?{" "}
          <Link
            to="/login"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Back to Sign In
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!token ? (
          <p
            role="alert"
            className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
          >
            This reset link is missing its token. Request a new link from the
            Forgot Password page.
          </p>
        ) : null}

        <div>
          <PasswordInput
            id="reset-password"
            name="password"
            label="New Password"
            value={password}
            onChange={updatePassword}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            error={fieldErrors.password}
            disabled={submitting}
            describedBy="reset-password-requirements"
          />
          <div id="reset-password-requirements">
            <PasswordRequirements password={password} />
          </div>
        </div>

        <div>
          <PasswordInput
            id="reset-confirm"
            name="confirmPassword"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={updateConfirm}
            placeholder="Repeat your new password"
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            disabled={submitting}
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
          >
            <p>{error}</p>
            <Link
              to="/forgot-password"
              className="mt-2 inline-block font-semibold underline underline-offset-2 transition-colors hover:text-terracottaDark"
            >
              Request a new reset link
            </Link>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting || !token}
          className="btn-primary h-11 w-full"
        >
          {submitting ? "Updating password..." : "Reset Password"}
        </button>
      </form>
    </AuthCardLayout>
  );
}
