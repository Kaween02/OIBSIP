import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";

const STORAGE_KEY = "sc_preloader_seen";

function isEligiblePath(pathname) {
  // Only storefront entry paths run the preloader.
  return pathname === "/";
}

export function usePreloader() {
  const location = useLocation();
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    // Accessibility: skip immediately for reduced motion.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setShouldShow(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const replay = params.get("replayPreloader") === "1";

    let seen = false;
    try {
      seen = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      seen = false;
    }

    const eligible = isEligiblePath(location.pathname) || replay;

    if (seen && !replay) {
      setShouldShow(false);
    } else if (eligible) {
      setShouldShow(true);
    } else {
      setShouldShow(false);
    }
  }, [location.pathname, location.search]);

  const completePreloader = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore restricted storage contexts.
    }
    // Strip the replay flag silently so the URL stays clean.
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("replayPreloader")) {
        url.searchParams.delete("replayPreloader");
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore restricted-history contexts.
    }
    setShouldShow(false);
  }, []);

  return { shouldShow, completePreloader };
}