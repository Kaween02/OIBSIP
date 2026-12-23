import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthCardLayout from "../components/AuthCardLayout.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import PasswordRequirements from "../components/PasswordRequirements.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 30;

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

export default function RegisterPage() {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [registeredEmail, setRegisteredEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!loading && isAuthenticated) {
    return <Navigate to={isAdmin ? "/admin" : "/"} replace />;
  }

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (field === "email" && conflict) {
      setConflict(false);
      setError("");
    }
  };

  const validate = () => {
    const errors = {};
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (!name) {
      errors.name = "Full name is required.";
    } else if (name.length < 2) {
      errors.name = "Name must be at least 2 characters.";
    }

    if (!email) {
      errors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.email = "Enter a valid email address.";
    }

    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (!/[A-Za-z]/.test(form.password)) {
      errors.password = "Password must contain at least one letter.";
    } else if (!/\d/.test(form.password)) {
      errors.password = "Password must contain at least one number.";
    }

    if (!form.confirmPassword) {
      errors.confirmPassword = "Confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setConflict(false);

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const normalizedEmail = form.email.trim().toLowerCase();

    try {
      await api.post("/auth/register", {
        name: form.name.trim(),
        email: normalizedEmail,
        password: form.password,
      });
      setRegisteredEmail(normalizedEmail);
      setCooldown(0);
      setResendMessage("");
      setResendError("");
    } catch (err) {
      const status = err?.response?.status;
      setFieldErrors(mapFieldErrors(err));
      setConflict(status === 409);
      setError(
        getApiErrorMessage(
          err,
          "Could not create your account. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || !registeredEmail) {
      return;
    }

    setResending(true);
    setResendMessage("");
    setResendError("");

    try {
      const { data } = await api.post("/auth/resend-verification", {
        email: registeredEmail,
      });
      setResendMessage(
        data?.message ||
          "If an unverified account matches that email, a new verification link has been sent."
      );
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      if (err?.response?.status === 429) {
        setResendError(
          "Too many requests. Please wait about 15 minutes before trying again."
        );
      } else {
        setResendError(
          getApiErrorMessage(
            err,
            "Could not resend the verification email. Please try again."
          )
        );
      }
    } finally {
      setResending(false);
    }
  };

  if (registeredEmail) {
    return (
      <AuthCardLayout
        eyebrow="One More Step"
        title="Check Your Email"
        subtitle="We sent a verification link to activate your Slice & Craft account."
        footer={
          <>
            Already verified?{" "}
            <Link
              to="/login"
              className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
            >
              Sign in
            </Link>
          </>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-basil/10 text-basil">
            <MailCheck className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm text-charcoal/65">
            We sent a verification link to
          </p>
          <p className="mt-1 break-all font-medium text-charcoal">
            {registeredEmail}
          </p>

          <p className="mt-4 rounded-md border border-warmBorder bg-cream px-3.5 py-3 text-left text-xs leading-relaxed text-charcoal/60">
            In local development without SMTP configured, check the server
            terminal for your verification link.
          </p>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="btn-outline mt-4 h-11 w-full px-4 text-[11px]"
          >
            {resending
              ? "Sending..."
              : cooldown > 0
                ? `Resend available in ${cooldown}s`
                : "Resend verification email"}
          </button>

          {resendMessage ? (
            <p
              role="status"
              className="mt-2 text-xs leading-relaxed text-basil"
            >
              {resendMessage}
            </p>
          ) : null}
          {resendError ? (
            <p
              role="alert"
              className="mt-2 text-xs leading-relaxed text-terracotta"
            >
              {resendError}
            </p>
          ) : null}

          <Link to="/login" className="btn-primary mt-4 h-11 w-full px-4">
            Go to Sign In
          </Link>
        </div>
      </AuthCardLayout>
    );
  }

  const inputClass = (field) =>
    `w-full rounded-sm border bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60 ${
      fieldErrors[field]
        ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
        : "border-warmBorder focus:border-charcoal focus:ring-charcoal/15"
    }`;

  return (
    <AuthCardLayout
      eyebrow="Join Slice & Craft"
      title="Create Account"
      subtitle="Create an account to order, build custom pizzas, and track delivery."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="register-name" className="field-label">
            Full Name
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={updateField("name")}
            placeholder="Your name"
            disabled={submitting}
            aria-invalid={fieldErrors.name ? "true" : undefined}
            aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
            className={inputClass("name")}
          />
          {fieldErrors.name ? (
            <p
              id="register-name-error"
              role="alert"
              className="mt-1.5 text-xs text-terracotta"
            >
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Email
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={updateField("email")}
            placeholder="you@example.com"
            disabled={submitting}
            aria-invalid={fieldErrors.email ? "true" : undefined}
            aria-describedby={
              fieldErrors.email ? "register-email-error" : undefined
            }
            className={inputClass("email")}
          />
          {fieldErrors.email ? (
            <p
              id="register-email-error"
              role="alert"
              className="mt-1.5 text-xs text-terracotta"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <PasswordInput
            id="register-password"
            name="password"
            label="Password"
            value={form.password}
            onChange={updateField("password")}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            error={fieldErrors.password}
            disabled={submitting}
            describedBy="register-password-requirements"
          />
          <div id="register-password-requirements">
            <PasswordRequirements password={form.password} />
          </div>
        </div>

        <div>
          <PasswordInput
            id="register-confirm"
            name="confirmPassword"
            label="Confirm Password"
            value={form.confirmPassword}
            onChange={updateField("confirmPassword")}
            placeholder="Repeat your password"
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
            {conflict ? (
              <Link
                to="/login"
                className="mt-2 inline-block font-semibold underline underline-offset-2 transition-colors hover:text-terracottaDark"
              >
                Sign in to your account
              </Link>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary h-11 w-full"
        >
          {submitting ? "Creating account..." : "Create Account"}
        </button>
      </form>
    </AuthCardLayout>
  );
}
