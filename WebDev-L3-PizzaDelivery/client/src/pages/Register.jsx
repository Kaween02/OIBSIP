import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import AuthShell from "../components/AuthShell.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");

    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setError("Fill in your name, email, and password.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const { data } = await api.post("/auth/register", {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setDone(
        data?.message ||
          "Registration successful. Please check your email to verify your account."
      );
      toast.success("Account created. Check your email to verify it.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not create your account. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthShell
        eyebrow="One More Step"
        title="Check Your Email"
        description={done}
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
        <p className="rounded-md border border-warmBorder bg-cream px-4 py-3 text-sm leading-relaxed text-charcoal/70">
          Open the verification link in the email to activate your account.
          The link lasts 24 hours. If you do not see the email, check your spam
          folder.
        </p>
        <Link to="/login" className="btn-primary mt-4 h-11 w-full">
          Go to Sign In
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Join Slice & Craft"
      title="Create Account"
      description="Create an account to order, build custom pizzas, and track delivery."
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
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={updateField("name")}
            placeholder="Your name"
            className="field-input"
            required
          />
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Email
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={updateField("email")}
            placeholder="you@example.com"
            className="field-input"
            required
          />
        </div>

        <div>
          <label htmlFor="register-password" className="field-label">
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={form.password}
              onChange={updateField("password")}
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
          <label htmlFor="register-confirm" className="field-label">
            Confirm Password
          </label>
          <input
            id="register-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={updateField("confirmPassword")}
            placeholder="Repeat your password"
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
          {submitting ? "Creating account..." : "Create Account"}
        </button>
      </form>
    </AuthShell>
  );
}
