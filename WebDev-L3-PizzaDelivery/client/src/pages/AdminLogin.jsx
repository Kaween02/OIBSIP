import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function AdminLoginPage() {
  const { adminLogin, user, isAuthenticated, isAdmin, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!loading && isAuthenticated && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const signedInCustomer = !loading && isAuthenticated && !isAdmin;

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
      await adminLogin({
        email: email.trim().toLowerCase(),
        password,
      });
      toast.success("Welcome to Slice & Craft Admin");
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Could not sign in to the admin console.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-charcoal text-white">
      <div className="h-1 w-full shrink-0 bg-terracotta" aria-hidden="true" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/4 h-[520px] w-[520px] rounded-full bg-terracotta/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-[360px] w-[360px] rounded-full bg-basil/15 blur-3xl"
      />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full gap-10 lg:grid-cols-12 lg:items-center">
          {/* Brand + heading panel */}
          <section className="lg:col-span-7">
            <BrandLogo className="!text-white text-3xl" />

            <div className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-sm border border-white/15 bg-white/5 text-terracotta">
              <ShieldCheck
                className="h-6 w-6"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
              Admin Operations Portal
            </p>
            <h1 className="mt-3 max-w-xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              Sign In to Kitchen &amp; Inventory
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/60">
              Monitor live paid orders, manage ingredient stock, and configure
              low-stock alerts from one operations console.
            </p>
          </section>

          {/* Isolated login card */}
          <section className="lg:col-span-5">
            <div className="rounded-sm border border-white/10 bg-white p-6 text-charcoal shadow-2xl sm:p-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-charcoal/45">
                Staff Access Only
              </p>
              <h2 className="mt-1.5 font-serif text-2xl font-semibold text-charcoal">
                Admin Sign In
              </h2>

              {signedInCustomer ? (
                <p
                  role="status"
                  className="mt-5 rounded-md border border-warmBorder bg-cream px-4 py-3 text-sm leading-relaxed text-charcoal/70"
                >
                  You are currently signed in as customer{" "}
                  <span className="font-semibold text-charcoal">
                    {user?.email}
                  </span>
                  . Sign in below with administrator credentials to access the
                  console.
                </p>
              ) : null}

              <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label htmlFor="admin-email" className="field-label">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError("");
                    }}
                    placeholder="admin@sliceandcraft.example"
                    disabled={submitting}
                    required
                    className="field-input disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60"
                  />
                </div>

                <PasswordInput
                  id="admin-password"
                  name="password"
                  label="Password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Enter your admin password"
                  autoComplete="current-password"
                  disabled={submitting}
                />

                {error ? (
                  <p
                    role="alert"
                    className="rounded-md border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm leading-relaxed text-terracotta"
                  >
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary h-12 w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      Signing In...
                    </>
                  ) : (
                    "Sign In to Admin Console"
                  )}
                </button>
              </form>

              <p className="mt-5 border-t border-warmBorder pt-4 text-xs leading-relaxed text-charcoal/50">
                Authorized staff only. Admin accounts cannot be
                self-registered.
              </p>

              <div className="mt-4">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal/50 transition-colors hover:text-terracotta"
                >
                  &larr; Back to Storefront
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
