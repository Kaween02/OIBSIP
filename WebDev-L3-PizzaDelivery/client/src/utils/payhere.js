let payhereScriptPromise = null;

/**
 * Load the PayHere checkout SDK once and reuse it.
 */
export function loadPayHereScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("PayHere checkout is only available in the browser."));
  }

  if (window.payhere) {
    return Promise.resolve(window.payhere);
  }

  if (payhereScriptPromise) {
    return payhereScriptPromise;
  }

  payhereScriptPromise = new Promise((resolve, reject) => {
    const onLoad = () => {
      if (window.payhere) {
        resolve(window.payhere);
      } else {
        payhereScriptPromise = null;
        reject(new Error("PayHere checkout did not load. Please try again."));
      }
    };

    const onError = () => {
      payhereScriptPromise = null;
      reject(new Error("Could not load the PayHere checkout script."));
    };

    const existing = document.querySelector('script[data-payhere-sdk="true"]');

    if (existing) {
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.payhere.lk/lib/payhere.js";
    script.async = true;
    script.dataset.payhereSdk = "true";
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    document.body.appendChild(script);
  });

  return payhereScriptPromise;
}
