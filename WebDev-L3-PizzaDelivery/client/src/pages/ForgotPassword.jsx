import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthCardLayout from "../components/AuthCardLayout.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setFieldErrors({});

    const normalizedEmail = email.trim().toLowerCase();
    const nextErrors = {};

    if (!normalizedEmail) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);

    try {
      const { data } = await api.post("/auth/forgot-password", {
        email: normalizedEmail,
      });
      setSentMessage(
        data?.message ||
          "If an account matches that email, a password reset link has been sent."
      );
    } catch (err) {
      setFieldErrors(mapFieldErrors(err));
      setError(
        getApiErrorMessage(
          err,
          "Could not send the reset email. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (sentMessage) {
    return (
      <AuthCardLayout
        eyebrow="Check Your Email"
        title="Reset Link Sent"
        subtitle={sentMessage}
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
            <MailCheck className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
            If an account matches{" "}
            <span className="font-medium text-charcoal">
              {email.trim().toLowerCase()}
            </span>
            , a reset link is on its way. The link lasts 30 minutes.
          </p>
          <p className="mt-4 rounded-md border border-warmBorder bg-cream px-3.5 py-3 text-left text-xs leading-relaxed text-charcoal/60">
            In local development without SMTP configured, check the server
            terminal for your reset link.
          </p>
          <Link to="/login" className="btn-primary mt-4 h-11 w-full px-4">
            Back to Sign In
          </Link>
        </div>
      </AuthCardLayout>
    );
  }

  return (
    <AuthCardLayout
      eyebrow="Account Help"
      title="Forgot Password"
      subtitle="Enter your account email and we will send you a reset link."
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
        <div>
          <label htmlFor="forgot-email" className="field-label">
            Email
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  delete next.email;
                  return next;
                });
              }
            }}
            placeholder="you@example.com"
            disabled={submitting}
            aria-invalid={fieldErrors.email ? "true" : undefined}
            aria-describedby={fieldErrors.email ? "forgot-email-error" : undefined}
            className={`w-full rounded-sm border bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60 ${
              fieldErrors.email
                ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
                : "border-warmBorder focus:border-charcoal focus:ring-charcoal/15"
            }`}
          />
          {fieldErrors.email ? (
            <p
              id="forgot-email-error"
              role="alert"
              className="mt-1.5 text-xs text-terracotta"
            >
              {fieldErrors.email}
            </p>
          ) : null}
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
          {submitting ? "Sending..." : "Send Reset Link"}
        </button>
      </form>
    </AuthCardLayout>
  );
}
