import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function AdminLoginPage() {
  const { adminLogin, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      navigate("/admin", { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");

    if (!email.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }

    setSubmitting(true);

    try {
      await adminLogin({ email: email.trim(), password });
      toast.success("Admin session started.");
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Could not sign in as an administrator.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-cream">
      <div className="container-editorial flex justify-center py-16 sm:py-20">
        <div className="w-full max-w-md rounded-lg border border-warmBorder bg-white p-6 shadow-sm sm:p-8">
          <p className="eyebrow">Admin Console</p>
          <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-charcoal sm:text-4xl">
            Admin Sign In
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-charcoal/65">
            Administrator access only. Customer accounts cannot enter here.
          </p>

          {isAuthenticated && !isAdmin ? (
            <p className="mt-5 rounded-md border border-warmBorder bg-cream px-4 py-3 text-sm leading-relaxed text-charcoal/70">
              You are signed in as a customer. Sign out from the store account
              menu first, then sign in here with an admin account.
            </p>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="field-label">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@example.com"
                className="field-input"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="field-label">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Admin password"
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
              className="btn-dark h-11 w-full"
            >
              {submitting ? "Signing in..." : "Sign In to Admin"}
            </button>
          </form>

          <div className="mt-6 border-t border-warmBorder pt-5 text-sm">
            <Link
              to="/"
              className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
            >
              &larr; Back to the store
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
