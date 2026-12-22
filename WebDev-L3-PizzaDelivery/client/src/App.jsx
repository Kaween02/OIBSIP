import { useState } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { SocketProvider } from "./context/SocketContext.jsx";
import BrandLogo from "./components/BrandLogo.jsx";
import MainLayout from "./components/MainLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import RoutePlaceholder from "./components/RoutePlaceholder.jsx";
import ScrollToHash from "./components/ScrollToHash.jsx";

const HOME_SECTIONS = [
  {
    id: "about",
    eyebrow: "About Us",
    title: "Wood-fired, hand-crafted",
    description:
      "A wood-fired pizzeria in Colombo. Fresh dough, slow-cooked sauce, and toppings you choose yourself.",
  },
  {
    id: "story",
    eyebrow: "Our Story",
    title: "From our kitchen to your table",
    description:
      "The full story, gallery, and FAQ arrive in a later step. This section is a placeholder anchor for now.",
  },
  {
    id: "menu",
    eyebrow: "Menu",
    title: "Signatures and custom builds",
    description:
      "The full catalogue with signature pizzas, filters, and Add to Cart arrives in the next step.",
  },
  {
    id: "builder",
    eyebrow: "Build Your Own",
    title: "Base, sauce, cheese, and vegetables",
    description:
      "The interactive pizza builder arrives in a later step. Pick every layer and watch the price update.",
  },
  {
    id: "contact",
    eyebrow: "Contact",
    title: "Visit or call us",
    description:
      "42 Galle Road, Colombo 03, Sri Lanka · hello@sliceandcraft.lk · +94 11 234 5678",
  },
];

function HomeRoute() {
  return (
    <>
      <RoutePlaceholder
        eyebrow="Wood-Fired · Handcrafted · Delivered"
        title="Slice & Craft"
        description="Build your pizza from base to finishing touch. We fire it fresh and bring it to your door."
        showApiStatus
      />

      {HOME_SECTIONS.map((section, index) => (
        <section
          key={section.id}
          id={section.id}
          className={`scroll-mt-24 border-t border-warmBorder ${
            index % 2 === 0 ? "bg-white" : "bg-cream"
          }`}
        >
          <div className="container-editorial py-16 sm:py-20">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
              {section.eyebrow}
            </p>
            <h2 className="mt-3 max-w-2xl font-serif text-3xl font-semibold leading-tight text-charcoal sm:text-4xl">
              {section.title}
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-charcoal/70">
              {section.description}
            </p>
          </div>
        </section>
      ))}
    </>
  );
}

function VerifyEmailRoute() {
  const { token } = useParams();

  return (
    <RoutePlaceholder
      eyebrow="Account"
      title="Verify Your Email"
      description={
        token
          ? "This verification link is ready. Account activation is wired in the next step."
          : "Verification links activate your account. This page is a placeholder for now."
      }
    />
  );
}

function ResetPasswordRoute() {
  const { token } = useParams();

  return (
    <RoutePlaceholder
      eyebrow="Account"
      title="Reset Password"
      description={
        token
          ? "This reset link is ready. The new password form arrives in the auth step."
          : "Password reset links open this page. The form arrives in the auth step."
      }
    />
  );
}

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

export default function App() {
  // Lifted for Step 8: the GSAP preloader flips this to hide the navbar logo
  // while the flying SVG logo glides into the center spot.
  const [navbarLogoHidden, setNavbarLogoHidden] = useState(false);
  void setNavbarLogoHidden;

  return (
    <AuthProvider>
      <CartProvider>
        <SocketProvider>
          <BrowserRouter>
            <ScrollToHash />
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
                <Route path="/" element={<HomeRoute />} />
                <Route
                  path="/menu"
                  element={
                    <RoutePlaceholder
                      eyebrow="Menu"
                      title="Pizza Catalogue"
                      description="Signature pizzas, dietary options, and wood-fired favourites. The full catalogue and filters arrive in the next step."
                    />
                  }
                />
                <Route
                  path="/build"
                  element={
                    <RoutePlaceholder
                      eyebrow="Build Your Own"
                      title="Custom Pizza Builder"
                      description="Choose a base, sauce, cheese, and vegetables. The interactive builder arrives in a later step."
                    />
                  }
                />
                <Route
                  path="/login"
                  element={
                    <RoutePlaceholder
                      eyebrow="Account"
                      title="Sign In"
                      description="Customer sign-in is coming in the auth step. Nothing to enter here yet."
                    />
                  }
                />
                <Route
                  path="/register"
                  element={
                    <RoutePlaceholder
                      eyebrow="Account"
                      title="Create Account"
                      description="Account registration with email verification is coming in the auth step."
                    />
                  }
                />
                <Route path="/verify-email/:token" element={<VerifyEmailRoute />} />
                <Route
                  path="/forgot-password"
                  element={
                    <RoutePlaceholder
                      eyebrow="Account"
                      title="Forgot Password"
                      description="Password reset requests are coming in the auth step."
                    />
                  }
                />
                <Route path="/reset-password/:token" element={<ResetPasswordRoute />} />

                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute requiredRole="user">
                      <RoutePlaceholder
                        eyebrow="Checkout"
                        title="Secure Checkout"
                        description="Review your order and pay securely with PayHere Sandbox in LKR. The checkout form arrives in a later step."
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute requiredRole="user">
                      <RoutePlaceholder
                        eyebrow="My Orders"
                        title="Order Tracker"
                        description="Track your live order status here once the orders page is built."
                      />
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
                    <RoutePlaceholder
                      eyebrow="Admin"
                      title="Admin Sign In"
                      description="Administrator access only. The admin login form arrives in the admin step."
                    />
                  </AdminShell>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminShell>
                    <ProtectedRoute requiredRole="admin">
                      <RoutePlaceholder
                        eyebrow="Admin Console"
                        title="Operations Dashboard"
                        description="Orders, inventory, and low-stock alerts arrive in the admin step."
                      />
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
