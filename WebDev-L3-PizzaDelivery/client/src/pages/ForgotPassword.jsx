import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }

    setSubmitting(true);

    try {
      const { data } = await api.post("/auth/forgot-password", {
        email: email.trim(),
      });
      setDone(
        data?.message ||
          "If an account matches that email, a password reset link has been sent."
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Could not send the reset email. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthShell
        eyebrow="Check Your Email"
        title="Reset Link Sent"
        description={done}
        footer={
          <Link
            to="/login"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Back to Sign In
          </Link>
        }
      >
        <MailCheck
          className="h-10 w-10 text-basil"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
          The link lasts 30 minutes. Check your spam folder if the email does
          not arrive.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Account Help"
      title="Forgot Password"
      description="Enter your account email and we will send you a reset link."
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
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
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
          {submitting ? "Sending..." : "Send Reset Link"}
        </button>
      </form>
    </AuthShell>
  );
}
