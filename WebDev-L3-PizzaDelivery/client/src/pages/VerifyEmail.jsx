import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import api from "../services/api.js";
import { getApiErrorMessage } from "../utils/formatters.js";

export default function VerifyEmailPage() {
  const { token } = useParams();
  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("Checking your verification link...");

  useEffect(() => {
    let active = true;

    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing its token.");
      return undefined;
    }

    api
      .get(`/auth/verify-email/${encodeURIComponent(token)}`)
      .then(({ data }) => {
        if (!active) {
          return;
        }
        setStatus("success");
        setMessage(
          data?.message || "Email verified successfully. You can now log in."
        );
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setStatus("error");
        setMessage(
          getApiErrorMessage(error, "Verification link is invalid or has expired.")
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  const title =
    status === "verifying"
      ? "Verifying Email"
      : status === "success"
        ? "Email Verified"
        : "Verification Failed";

  return (
    <AuthShell eyebrow="Account" title={title} description={message}>
      {status === "verifying" ? (
        <div className="flex items-center gap-3 rounded-md border border-warmBorder bg-cream px-4 py-4">
          <span
            className="h-5 w-5 animate-spin rounded-full border-2 border-warmBorder border-t-terracotta"
            aria-hidden="true"
          />
          <p className="text-sm text-charcoal/70">Please wait a moment...</p>
        </div>
      ) : status === "success" ? (
        <>
          <CheckCircle2
            className="h-10 w-10 text-basil"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <Link to="/login" className="btn-primary mt-4 h-11 w-full">
            Sign In
          </Link>
        </>
      ) : (
        <>
          <XCircle
            className="h-10 w-10 text-terracotta"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/register" className="btn-primary h-11 flex-1 px-4">
              Create a New Account
            </Link>
            <Link to="/login" className="btn-outline h-11 flex-1 px-4">
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
