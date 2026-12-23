import { Outlet } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";
import CartDrawer from "./CartDrawer.jsx";

export default function MainLayout({ hideNavbarLogo = false }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-charcoal">
      <Navbar hideLogo={hideNavbarLogo} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
