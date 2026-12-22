import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Scroll to #anchor sections after navigation. Without a hash, return to top.
 */
export default function ScrollToHash() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      // Small tick so a newly mounted page can render its anchors first.
      const timer = setTimeout(() => {
        const target = id ? document.getElementById(id) : null;
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        }
      }, 60);

      return () => clearTimeout(timer);
    }

    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);

  return null;
}
