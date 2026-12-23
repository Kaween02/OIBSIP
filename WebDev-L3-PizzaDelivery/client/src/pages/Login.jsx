import { useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthCardLayout from "../components/AuthCardLayout.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { useAuth } from "../context/AuthContext.jsx";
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

function splitFromLocation(from) {
  if (typeof from === "string") {
    const match = from.match(/^([^?#]*)(.*)$/);
    return { pathname: match ? match[1] : "", suffix: match ? match[2] : "" };
  }

  if (from && typeof from === "object") {
    const pathname = typeof from.pathname === "string" ? from.pathname : "";
    const search = typeof from.search === "string" ? from.search : "";
    const hash = typeof from.hash === "string" ? from.hash : "";
    return { pathname, suffix: `${search}${hash}` };
  }

  return { pathname: "", suffix: "" };
}

function getSafeTarget(from) {
  const { pathname, suffix } = splitFromLocation(from);

  if (
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname.startsWith("/\\")
  ) {
    return "/";
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return "/";
  }

  return `${pathname}${suffix}`;
}

export default function LoginPage() {
  const { login, isAuthenticated, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from;
  const safeTarget = useMemo(() => getSafeTarget(from), [from]);
  const redirectedFromCheckout = useMemo(() => {
    const { pathname } = splitFromLocation(from);
    return pathname === "/checkout" || pathname.startsWith("/checkout/");
  }, [from]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [unverified, setUnverified] = useState(false);
  const [unverifiedMessage, setUnverifiedMessage] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");

  if (!loading && isAuthenticated) {
    return <Navigate to={isAdmin ? "/admin" : safeTarget} replace />;
  }

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    clearFieldError("email");
    if (resendMessage || resendError) {
      setResendMessage("");
      setResendError("");
    }
  };

  const handleResend = async () => {
    if (resending) {
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
      setResendError("Enter your email address, then resend the verification link.");
      return;
    }

    setResending(true);
    setResendError("");
    setResendMessage("");

    try {
      const { data } = await api.post("/auth/resend-verification", {
        email: normalizedEmail,
      });
      setResendMessage(
        data?.message ||
          "If an unverified account matches that email, a new verification link has been sent."
      );
    } catch (err) {
      if (err?.response?.status === 429) {
        setResendError(
          "Too many requests. Please wait a few minutes before trying again."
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

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setFieldErrors({});
    setUnverified(false);
    setResendMessage("");
    setResendError("");

    const normalizedEmail = email.trim().toLowerCase();
    const nextErrors = {};

    if (!normalizedEmail) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);

    try {
      await login({ email: normalizedEmail, password });
      toast.success("Welcome back!");
      navigate(safeTarget, { replace: true });
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;

      setFieldErrors(mapFieldErrors(err));

      if (status === 403 && data?.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedMessage(
          data?.message || "Please verify your email address before logging in."
        );
        setUnverified(true);
        return;
      }

      setError(getApiErrorMessage(err, "Could not sign in. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field) =>
    `w-full rounded-sm border bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors focus:outline-none focus:ring-1 ${
      fieldErrors[field]
        ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
        : "border-warmBorder focus:border-charcoal focus:ring-charcoal/15"
    }`;

  return (
    <AuthCardLayout
      eyebrow="Welcome Back"
      title="Sign In"
      subtitle="Sign in to check out, pay with PayHere, and track your orders live."
      footer={
        <>
          New to Slice &amp; Craft?{" "}
          <Link
            to="/register"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Create an account
          </Link>
        </>
      }
    >
      {redirectedFromCheckout ? (
        <p
          role="status"
          className="mb-4 rounded-sm border border-warmBorder bg-cream px-4 py-3 text-xs leading-relaxed text-charcoal/70"
        >
          Sign in to continue to PayHere Sandbox checkout and track your order
          live.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="field-label">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={handleEmailChange}
            placeholder="you@example.com"
            disabled={submitting}
            aria-invalid={fieldErrors.email ? "true" : undefined}
            aria-describedby={
              fieldErrors.email ? "login-email-error" : undefined
            }
            className={inputClass("email")}
          />
          {fieldErrors.email ? (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1.5 text-xs text-terracotta"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="relative">
          <PasswordInput
            id="login-password"
            name="password"
            label="Password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
            }}
            placeholder="Your password"
            autoComplete="current-password"
            error={fieldErrors.password}
            disabled={submitting}
          />
          <Link
            to="/forgot-password"
            className="absolute right-0 top-0 text-xs font-medium text-terracotta transition-colors hover:text-terracottaDark"
          >
            Forgot password?
          </Link>
        </div>

        {unverified ? (
          <div
            role="alert"
            className="rounded-sm border border-terracotta/30 bg-cream px-4 py-4"
          >
            <p className="font-serif text-lg text-charcoal">
              Verify your email first
            </p>
            <p className="mt-1 text-sm leading-relaxed text-charcoal/70">
              {unverifiedMessage}
            </p>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || Boolean(resendMessage)}
              className="btn-primary mt-3 h-10 w-full px-4 text-[11px]"
            >
              {resending
                ? "Sending..."
                : resendMessage
                  ? "Verification email sent"
                  : "Resend verification email"}
            </button>
            {resendMessage ? (
              <p role="status" className="mt-2 text-xs leading-relaxed text-basil">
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
          </div>
        ) : null}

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
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </AuthCardLayout>
  );
}
