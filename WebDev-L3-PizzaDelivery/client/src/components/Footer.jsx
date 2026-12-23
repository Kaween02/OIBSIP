import { Link } from "react-router-dom";
import { Mail, Phone } from "lucide-react";

function InstagramIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function FacebookIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

const EXPLORE_LINKS = [
  { label: "Home", to: "/" },
  { label: "Our Story", to: "/#story" },
  { label: "Pizza Catalogue", to: "/menu" },
  { label: "Custom Pizza Builder", to: "/build" },
  { label: "Track Order", to: "/orders" },
];

const CARE_LINKS = [
  { label: "Order Status", to: "/orders" },
  { label: "FAQ", to: "/#about" },
  { label: "Help & Support", to: "/#contact" },
  { label: "Terms of Service", to: "/#contact" },
  { label: "Admin Portal", to: "/admin/login" },
];

const SOCIAL_LINKS = [
  {
    label: "Slice & Craft on Instagram",
    href: "https://www.instagram.com/",
    icon: InstagramIcon,
    external: true,
  },
  {
    label: "Slice & Craft on Facebook",
    href: "https://www.facebook.com/",
    icon: FacebookIcon,
    external: true,
  },
  {
    label: "Email Slice & Craft",
    href: "mailto:support@oasisinfobyte.com",
    icon: Mail,
    external: false,
  },
  {
    label: "Call Slice & Craft",
    href: "tel:+180075423743",
    icon: Phone,
    external: false,
  },
];

const HEADING_CLASS =
  "text-[11px] font-semibold uppercase tracking-[0.22em] text-white";
const LINK_CLASS =
  "text-sm text-white/65 transition-colors duration-200 hover:text-white";

export default function Footer() {
  return (
    <footer
      id="contact"
      className="scroll-mt-28 border-t-2 border-terracotta bg-charcoal text-white"
    >
      <div className="container-editorial">
        <div className="grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <p className="font-serif text-2xl font-semibold tracking-tight text-white">
              SLICE &amp; CRAFT
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">
              Oasis Infobyte SIP Level 3 Full-Stack Application submission.
              Built with React, Node.js, MongoDB &amp; PayHere.
            </p>

            <div className="mt-6 flex items-center gap-2">
              {SOCIAL_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    aria-label={item.label}
                    {...(item.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/75 transition-colors duration-200 hover:border-terracotta hover:bg-terracotta hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Explore */}
          <div>
            <h2 className={HEADING_CLASS}>Explore</h2>
            <ul className="mt-4 space-y-2.5">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className={LINK_CLASS}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h2 className={HEADING_CLASS}>Customer Care</h2>
            <ul className="mt-4 space-y-2.5">
              {CARE_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className={LINK_CLASS}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h2 className={HEADING_CLASS}>Contact</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              <li>
                <a
                  href="mailto:support@oasisinfobyte.com"
                  className="transition-colors duration-200 hover:text-white"
                >
                  support@oasisinfobyte.com
                </a>
              </li>
              <li>
                <a
                  href="tel:+180075423743"
                  className="transition-colors duration-200 hover:text-white"
                >
                  +1 (800) SLICE-PIE
                </a>
              </li>
              <li className="leading-relaxed">
                123 Pizza Lane,
                <br />
                Food City
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-editorial py-5">
          <p className="text-center text-xs leading-relaxed text-white/55">
            © 2026 Slice &amp; Craft • Oasis Infobyte SIP Task List Submission
            • Web Development Level 3 Task 1 • All Rights Reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
