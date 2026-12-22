import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute({ children, requiredRole = null }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 bg-cream px-6 text-center"
        role="status"
        aria-live="polite"
      >
        <span
          className="h-8 w-8 animate-spin rounded-full border-2 border-warmBorder border-t-terracotta"
          aria-hidden="true"
        />
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-charcoal/60">
          Checking your session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath = requiredRole === "admin" ? "/admin/login" : "/login";
    return (
      <Navigate to={loginPath} state={{ from: location }} replace />
    );
  }

  if (requiredRole && user?.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }

  return children;
}
