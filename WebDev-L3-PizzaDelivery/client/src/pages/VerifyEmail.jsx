import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import AuthCardLayout from "../components/AuthCardLayout.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function VerifyEmailPage() {
  const { token } = useParams();
  const requestedTokenRef = useRef(null);

  const [state, setState] = useState({
    status: "verifying",
    message: "Checking your verification link...",
  });

  // The verify endpoint consumes the single-use token. Guard the request with a
  // ref so React re-renders or effect re-invocations never fire it twice.
  useEffect(() => {
    if (!token) {
      setState({
        status: "error",
        message: "This verification link is missing its token.",
      });
      return;
    }

    if (requestedTokenRef.current === token) {
      return;
    }
    requestedTokenRef.current = token;

    setState({
      status: "verifying",
      message: "Checking your verification link...",
    });

    api
      .get(`/auth/verify-email/${encodeURIComponent(token)}`)
      .then(({ data }) => {
        setState({
          status: "success",
          message:
            data?.message || "Email verified successfully. You can now log in.",
        });
      })
      .catch((error) => {
        setState({
          status: "error",
          message: getApiErrorMessage(
            error,
            "Verification link is invalid or has expired."
          ),
        });
      });
  }, [token]);

  const title =
    state.status === "verifying"
      ? "Verifying Email"
      : state.status === "success"
        ? "Email Verified"
        : "Verification Failed";

  return (
    <AuthCardLayout
      eyebrow="Account"
      title={title}
      subtitle={state.message}
      footer={
        state.status === "success" ? (
          <Link
            to="/"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Back to Home
          </Link>
        ) : state.status === "error" ? (
          <Link
            to="/register"
            className="font-semibold text-terracotta transition-colors hover:text-terracottaDark"
          >
            Create a new account
          </Link>
        ) : null
      }
    >
      {state.status === "verifying" ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-md border border-warmBorder bg-cream px-4 py-4"
        >
          <span
            className="h-5 w-5 animate-spin rounded-full border-2 border-warmBorder border-t-terracotta"
            aria-hidden="true"
          />
          <p className="text-sm text-charcoal/70">Please wait a moment...</p>
        </div>
      ) : state.status === "success" ? (
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-basil/10 text-basil">
            <CheckCircle2
              className="h-7 w-7"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
            Your email is confirmed. Sign in to start ordering and tracking
            your pizzas live.
          </p>
          <Link to="/login" className="btn-primary mt-4 h-11 w-full px-4">
            Sign In
          </Link>
        </div>
      ) : (
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
            <XCircle
              className="h-7 w-7"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-charcoal/65">
            This link cannot be used. Sign in with your email and choose
            &ldquo;Resend verification email&rdquo; to get a fresh link.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Link to="/login" className="btn-primary h-11 w-full px-4">
              Back to Sign In
            </Link>
            <Link to="/register" className="btn-outline h-11 w-full px-4">
              Create a New Account
            </Link>
          </div>
        </div>
      )}
    </AuthCardLayout>
  );
}
