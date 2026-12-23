import { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { SocketProvider } from "./context/SocketContext.jsx";
import BrandLogo from "./components/BrandLogo.jsx";
import Preloader from "./components/Preloader.jsx";
import { usePreloader } from "./hooks/usePreloader.js";
import MainLayout from "./components/MainLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import RoutePlaceholder from "./components/RoutePlaceholder.jsx";
import ScrollToHash from "./components/ScrollToHash.jsx";
import HomePage from "./pages/Home.jsx";
import MenuPage from "./pages/Menu.jsx";
import BuilderPage from "./pages/Builder.jsx";
import CheckoutPage from "./pages/Checkout.jsx";
import OrdersPage from "./pages/Orders.jsx";
import LoginPage from "./pages/Login.jsx";
import RegisterPage from "./pages/Register.jsx";
import VerifyEmailPage from "./pages/VerifyEmail.jsx";
import ForgotPasswordPage from "./pages/ForgotPassword.jsx";
import ResetPasswordPage from "./pages/ResetPassword.jsx";
import AdminLoginPage from "./pages/AdminLogin.jsx";
import AdminDashboardPage from "./pages/AdminDashboard.jsx";

function AdminShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-charcoal">
      <header className="border-b border-warmBorder bg-white">
        <div className="container-editorial flex h-16 items-center justify-between">
          <Link to="/" aria-label="Slice & Craft Home" className="inline-flex items-center">
            <BrandLogo className="text-lg" />
          </Link>
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-charcoal/50">
            Admin
          </span>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}

function PreloaderGate({ setNavbarLogoHidden }) {
  const { shouldShow, completePreloader } = usePreloader();
  useEffect(() => {
    setNavbarLogoHidden(shouldShow);
  }, [shouldShow, setNavbarLogoHidden]);
  if (!shouldShow) return null;
  return (
    <Preloader
      onStartDock={() => setNavbarLogoHidden(false)}
      onComplete={() => {
        setNavbarLogoHidden(false);
        completePreloader();
      }}
    />
  );
}

export default function App() {
  // Lifted for Step 8: the GSAP preloader flips this to hide the navbar logo
  // while the flying SVG logo glides into the center spot.
  const [navbarLogoHidden, setNavbarLogoHidden] = useState(false);

  return (
    <AuthProvider>
      <CartProvider>
        <SocketProvider>
          <BrowserRouter>
            <ScrollToHash />
            <PreloaderGate setNavbarLogoHidden={setNavbarLogoHidden} />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3500,
                style: {
                  background: "#1D1C1A",
                  color: "#FFFFFF",
                  fontFamily: "Inter, sans-serif",
                  fontSize: "13px",
                },
                success: {
                  iconTheme: { primary: "#3F6B45", secondary: "#FFFFFF" },
                },
                error: {
                  iconTheme: { primary: "#B84A27", secondary: "#FFFFFF" },
                },
              }}
            />

            <Routes>
              {/* Storefront: shared navbar + footer */}
              <Route element={<MainLayout hideNavbarLogo={navbarLogoHidden} />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/build" element={<BuilderPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute requiredRole="user">
                      <CheckoutPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute requiredRole="user">
                      <OrdersPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="*"
                  element={
                    <RoutePlaceholder
                      eyebrow="404"
                      title="Page Not Found"
                      description="The page you are looking for does not exist or has moved."
                    >
                      <Link to="/" className="btn-primary">
                        Back to Home
                      </Link>
                    </RoutePlaceholder>
                  }
                />
              </Route>

              {/* Isolated admin area: no public navbar or footer */}
              <Route
                path="/admin/login"
                element={
                  <AdminShell>
                    <AdminLoginPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminShell>
                    <ProtectedRoute requiredRole="admin">
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  </AdminShell>
                }
              />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </CartProvider>
    </AuthProvider>
  );
}
