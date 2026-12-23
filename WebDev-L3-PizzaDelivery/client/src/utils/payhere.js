const PAYHERE_SCRIPT_URL = "https://www.payhere.lk/lib/payhere.js";
const SCRIPT_ATTRIBUTE = "data-payhere-sdk";

// Module-level cache so the SDK script is injected only once.
let scriptPromise = null;

function resetLoader() {
  scriptPromise = null;
}

/**
 * Load the PayHere checkout SDK on demand and resolve to window.payhere.
 * The script is never added until this function is called.
 */
export function loadPayHereScript() {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("PayHere checkout is only available in the browser.")
    );
  }

  if (window.payhere) {
    return Promise.resolve(window.payhere);
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    const handleLoad = () => {
      if (window.payhere && typeof window.payhere.startPayment === "function") {
        resolve(window.payhere);
        return;
      }
      resetLoader();
      reject(
        new Error(
          "PayHere checkout loaded but is unavailable. Disable any ad-blocker and try again."
        )
      );
    };

    const handleError = () => {
      resetLoader();
      reject(
        new Error(
          "Could not load the PayHere checkout. Check your connection or disable any ad-blocker, then try again."
        )
      );
    };

    const existing = document.querySelector(
      `script[${SCRIPT_ATTRIBUTE}="true"]`
    );

    if (existing) {
      if (window.payhere) {
        handleLoad();
        return;
      }
      existing.addEventListener("load", handleLoad, { once: true });
      existing.addEventListener("error", handleError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = PAYHERE_SCRIPT_URL;
    script.async = true;
    script.setAttribute(SCRIPT_ATTRIBUTE, "true");
    script.addEventListener("load", handleLoad, { once: true });
    script.addEventListener("error", handleError, { once: true });
    document.body.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Open the hosted PayHere popup. The first callback to fire wins; later
 * callbacks (for example onDismissed after onCompleted) are ignored.
 */
export async function launchPayHerePayment({
  payload,
  onCompleted,
  onDismissed,
  onError,
}) {
  const payhere = await loadPayHereScript();
  let settled = false;

  payhere.onCompleted = (orderId) => {
    if (settled) {
      return;
    }
    settled = true;
    if (typeof onCompleted === "function") {
      onCompleted(orderId);
    }
  };

  payhere.onDismissed = () => {
    if (settled) {
      return;
    }
    settled = true;
    if (typeof onDismissed === "function") {
      onDismissed();
    }
  };

  payhere.onError = (error) => {
    if (settled) {
      return;
    }
    settled = true;
    if (typeof onError === "function") {
      onError(error);
    }
  };

  payhere.startPayment(payload);
}
