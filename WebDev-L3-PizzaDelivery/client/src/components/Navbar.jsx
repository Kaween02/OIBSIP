import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import toast from "react-hot-toast";
import BrandLogo from "./BrandLogo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";

const LEFT_LINKS = [
  { label: "Welcome", to: "/", match: "home" },
  { label: "About Us", to: "/#about", match: "hash", hash: "#about" },
  { label: "Menu", to: "/menu", match: "path" },
];

const RIGHT_LINKS = [
  { label: "Story", to: "/#story", match: "hash", hash: "#story" },
  { label: "Contact", to: "/#contact", match: "hash", hash: "#contact" },
  { label: "Buy Now", to: "/build", match: "path", sub: "Test Mode · PayHere" },
];

const MOBILE_LINKS = [...LEFT_LINKS, ...RIGHT_LINKS];

const ICON_BUTTON_CLASS =
  "relative inline-flex h-10 w-10 items-center justify-center rounded-md text-charcoal transition-colors duration-200 hover:bg-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40";

const MENU_ITEM_CLASS =
  "flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-charcoal/80 transition-colors duration-150 hover:bg-cream hover:text-charcoal focus:outline-none focus-visible:bg-cream";

function isLinkActive(link, { pathname, hash }) {
  if (link.match === "home") {
    return pathname === "/" && hash === "";
  }
  if (link.match === "hash") {
    return pathname === "/" && hash === link.hash;
  }
  return pathname === link.to || pathname.startsWith(`${link.to}/`);
}

function DesktopNavLink({ link, active }) {
  return (
    <Link
      to={link.to}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center whitespace-nowrap py-1 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors duration-200 ${
        active ? "text-charcoal" : "text-charcoal/65 hover:text-charcoal"
      }`}
    >
      <span>{link.label}</span>
      {link.sub ? (
        <span className="mt-0.5 text-[8px] font-medium uppercase tracking-[0.12em] text-terracotta/80">
          [{link.sub}]
        </span>
      ) : null}
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 -bottom-1 h-[2px] origin-left bg-gradient-to-r from-basil via-white to-terracotta transition-transform duration-200 ${
          active ? "scale-x-100" : "scale-x-0"
        }`}
      />
    </Link>
  );
}

export default function Navbar({ hideLogo = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { totalItems, openCart } = useCart();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const searchBarRef = useRef(null);
  const searchButtonRef = useRef(null);
  const searchInputRef = useRef(null);
  const userMenuRef = useRef(null);

  // Close menus after any route change.
  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  // Close dropdowns on outside click or Escape.
  useEffect(() => {
    const handlePointerDown = (event) => {
      const target = event.target;

      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }

      const insideSearchBar = searchBarRef.current?.contains(target);
      const onSearchButton = searchButtonRef.current?.contains(target);
      if (!insideSearchBar && !onSearchButton) {
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(query ? `/menu?search=${encodeURIComponent(query)}` : "/menu");
  };

  const handleLogout = () => {
    logout();
    setUserMenuOpen(false);
    setMobileOpen(false);
    toast.success("Signed out.");
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm">
      <div className="border-b border-warmBorder bg-cream">
        <div className="container-editorial py-1.5 text-center text-[9px] font-medium uppercase tracking-[0.16em] text-charcoal/70 sm:text-[10px]">
          Oasis Infobyte — Web Development Level 3 — Task 1: Pizza Delivery
          Full-Stack Application
        </div>
      </div>

      <div className="container-editorial border-b border-warmBorder">
        <div className="grid h-20 grid-cols-[1fr_auto_1fr] items-center">
          {/* Left: mobile menu toggle + desktop left links */}
          <div className="flex min-w-0 items-center justify-self-start">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className={`${ICON_BUTTON_CLASS} -ml-2 lg:hidden`}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex xl:gap-7">
              {LEFT_LINKS.map((link) => (
                <DesktopNavLink
                  key={link.to}
                  link={link}
                  active={isLinkActive(link, location)}
                />
              ))}
            </nav>
          </div>

          {/* Center: brand logo */}
          <Link
            to="/"
            aria-label="Slice & Craft Home"
            tabIndex={hideLogo ? -1 : undefined}
            aria-hidden={hideLogo ? "true" : undefined}
            className={`justify-self-center px-2 transition-opacity duration-200 ${
              hideLogo ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          >
            <BrandLogo
              id="navbar-brand-logo"
              data-preloader-target="true"
              className="whitespace-nowrap text-xl sm:text-2xl"
            />
          </Link>

          {/* Right: desktop right links + search, cart, account */}
          <div className="flex min-w-0 items-center justify-self-end gap-1 sm:gap-2 lg:gap-5 xl:gap-6">
            <nav aria-label="Secondary" className="hidden items-center gap-5 lg:flex xl:gap-6">
              {RIGHT_LINKS.map((link) => (
                <DesktopNavLink
                  key={link.to}
                  link={link}
                  active={isLinkActive(link, location)}
                />
              ))}
            </nav>

            <div className="flex items-center gap-0.5 sm:gap-1">
              <button
                ref={searchButtonRef}
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev);
                  setUserMenuOpen(false);
                  setMobileOpen(false);
                }}
                className={ICON_BUTTON_CLASS}
                aria-label={searchOpen ? "Close menu search" : "Search the menu"}
                aria-expanded={searchOpen}
                aria-controls="navbar-search"
              >
                <Search className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={openCart}
                className={ICON_BUTTON_CLASS}
                aria-label={
                  totalItems > 0
                    ? `Open cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`
                    : "Open cart"
                }
              >
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                {totalItems > 0 ? (
                  <span
                    className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-semibold leading-none text-white"
                    aria-hidden="true"
                  >
                    {totalItems > 99 ? "99+" : totalItems}
                  </span>
                ) : null}
              </button>

              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((prev) => !prev);
                    setSearchOpen(false);
                  }}
                  className={ICON_BUTTON_CLASS}
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <User className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </button>

                {userMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 top-full z-50 mt-2 w-64 rounded-md border border-warmBorder bg-white p-2 shadow-lg"
                  >
                    {isAuthenticated ? (
                      <>
                        <div className="mb-1 border-b border-warmBorder px-3 py-2">
                          <p className="truncate text-sm font-medium text-charcoal">
                            {user?.name || "Account"}
                          </p>
                          {user?.email ? (
                            <p className="truncate text-xs text-charcoal/60">{user.email}</p>
                          ) : null}
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                            {isAdmin ? "Admin" : "Customer"}
                          </p>
                        </div>
                        <div className="space-y-0.5">
                          {isAdmin ? (
                            <Link
                              to="/admin"
                              role="menuitem"
                              onClick={() => setUserMenuOpen(false)}
                              className={MENU_ITEM_CLASS}
                            >
                              Admin Console
                            </Link>
                          ) : (
                            <Link
                              to="/orders"
                              role="menuitem"
                              onClick={() => setUserMenuOpen(false)}
                              className={MENU_ITEM_CLASS}
                            >
                              My Orders
                            </Link>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className={MENU_ITEM_CLASS}
                          >
                            <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                            Sign Out
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-0.5">
                        <Link
                          to="/login"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className={MENU_ITEM_CLASS}
                        >
                          Sign In
                        </Link>
                        <Link
                          to="/register"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className={MENU_ITEM_CLASS}
                        >
                          Create Account
                        </Link>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search dropdown bar */}
      {searchOpen ? (
        <div id="navbar-search" ref={searchBarRef} className="border-t border-warmBorder bg-white">
          <div className="container-editorial py-3">
            <form onSubmit={handleSearchSubmit} role="search" className="flex items-center gap-2">
              <Search className="h-4 w-4 shrink-0 text-charcoal/45" strokeWidth={1.75} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search the menu..."
                aria-label="Search the menu"
                className="h-10 min-w-0 flex-1 bg-transparent text-sm text-charcoal placeholder:text-charcoal/40 focus:outline-none"
              />
              <button type="submit" className="btn-primary h-10 px-5 py-0 text-[11px]">
                Search
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Mobile slide-down menu */}
      <div
        id="mobile-menu"
        inert={!mobileOpen ? true : undefined}
        className={`overflow-hidden bg-white transition-[max-height,opacity] duration-300 ease-out lg:hidden ${
          mobileOpen ? "max-h-[46rem] opacity-100" : "pointer-events-none max-h-0 opacity-0"
        }`}
      >
        <div className="border-t border-warmBorder">
          <nav aria-label="Mobile" className="container-editorial flex flex-col py-3">
            {MOBILE_LINKS.map((link) => {
              const active = isLinkActive(link, location);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeMobile}
                  aria-current={active ? "page" : undefined}
                  className={`border-b border-warmBorder/70 py-3 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors duration-200 last:border-b-0 ${
                    active ? "text-terracotta" : "text-charcoal/75 hover:text-charcoal"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <div className="mt-3 border-t border-warmBorder pt-4">
              {isAuthenticated ? (
                <div className="space-y-3">
                  <div>
                    <p className="truncate text-sm font-medium text-charcoal">
                      {user?.name || "Account"}
                    </p>
                    {user?.email ? (
                      <p className="truncate text-xs text-charcoal/60">{user.email}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2 pb-2">
                    {isAdmin ? (
                      <Link
                        to="/admin"
                        onClick={closeMobile}
                        className="btn-outline h-10 px-4 py-0 text-[11px]"
                      >
                        Admin Console
                      </Link>
                    ) : (
                      <Link
                        to="/orders"
                        onClick={closeMobile}
                        className="btn-outline h-10 px-4 py-0 text-[11px]"
                      >
                        My Orders
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="btn-dark h-10 px-4 py-0 text-[11px]"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pb-2">
                  <Link
                    to="/login"
                    onClick={closeMobile}
                    className="btn-outline h-10 px-5 py-0 text-[11px]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMobile}
                    className="btn-primary h-10 px-5 py-0 text-[11px]"
                  >
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
