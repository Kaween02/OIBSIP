import { useEffect, useRef, useCallback } from "react";
import gsap from "gsap";

const FIXED_TEXT_DASH = 3000;

export default function Preloader({ onStartDock, onComplete }) {
  const rootRef = useRef(null);
  const terracottaRef = useRef(null);
  const creamRef = useRef(null);
  const lockupRef = useRef(null);
  const sliceRef = useRef(null);
  const slicePathsRef = useRef([]);
  const wordmarkRef = useRef(null);
  const wordmarkTextRef = useRef(null);
  const sliceTspanRef = useRef(null);
  const ampTspanRef = useRef(null);
  const craftTspanRef = useRef(null);
  const progressRef = useRef(null);
  const ringRef = useRef(null);
  const statusRef = useRef(null);
  const captionRef = useRef(null);
  const skipRef = useRef(null);

  const doneRef = useRef(false);
  const tlRef = useRef(null);
  const fallbackRef = useRef(null);
  const prevOverflowRef = useRef("");

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    try {
      tlRef.current?.kill();
    } catch {
      // Ignore.
    }
    if (fallbackRef.current) {
      clearTimeout(fallbackRef.current);
      fallbackRef.current = null;
    }
    try {
      document.body.style.overflow = prevOverflowRef.current;
    } catch {
      // Ignore.
    }
    try {
      onStartDock?.();
    } catch {
      // Ignore.
    }
    try {
      onComplete?.();
    } catch {
      // Ignore.
    }
  }, [onStartDock, onComplete]);

  const skip = useCallback(() => {
    finish();
  }, [finish]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    prevOverflowRef.current = document.body.style.overflow || "";
    document.body.style.overflow = "hidden";

    const ctx = gsap.context(() => {}, rootRef);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      finish();
      return;
    }

    let cancelled = false;

    const progressProxy = { value: 0 };
    const updateProgress = () => {
      const v = Math.round(progressProxy.value);
      if (statusRef.current) {
        if (v <= 60) {
          statusRef.current.textContent = `${v}% • Writing Logo...`;
        } else {
          statusRef.current.textContent = `${v}% • Entering Site`;
        }
      }
      if (captionRef.current) {
        captionRef.current.style.opacity = v <= 60 ? "1" : "0";
      }
      if (ringRef.current) {
        const circ = 2 * Math.PI * 20;
        ringRef.current.style.strokeDashoffset = String(circ * (1 - v / 100));
      }
    };

    // Prepare slice paths: measure + set dash.
    const sliceEls = slicePathsRef.current.filter(Boolean);
    sliceEls.forEach((el) => {
      let len = 0;
      try {
        len = el.getTotalLength();
      } catch {
        len = 0;
      }
      if (!len || !Number.isFinite(len)) len = 100;
      gsap.set(el, { strokeDasharray: len, strokeDashoffset: len });
    });

    // Wordmark text fixed dash.
    if (wordmarkTextRef.current) {
      gsap.set(wordmarkTextRef.current, {
        strokeDasharray: FIXED_TEXT_DASH,
        strokeDashoffset: FIXED_TEXT_DASH,
      });
    }

    // Progress ring circumference.
    if (ringRef.current) {
      const circ = 2 * Math.PI * 20;
      gsap.set(ringRef.current, {
        strokeDasharray: circ,
        strokeDashoffset: circ,
      });
    }

    // Initial states.
    gsap.set(wordmarkRef.current, { clipPath: "inset(0 100% 0 0)" });
    if (wordmarkTextRef.current) {
      gsap.set(wordmarkTextRef.current, { fill: "transparent" });
    }

    const startTimeline = () => {
      if (cancelled || doneRef.current) return;

      ctx.add(() => {
      const tl = gsap.timeline();
      tlRef.current = tl;

      // Phase 1: SVG logo writing (0% -> 60%, ~1.8s).
      // Pizza slice draws sequentially.
      const sliceDur = 0.3;
      sliceEls.forEach((el, i) => {
        tl.to(
          el,
          { strokeDashoffset: 0, duration: sliceDur, ease: "power2.out" },
          i * 0.18
        );
      });

      // Wordmark stroke draw + clip wipe + fill.
      if (wordmarkTextRef.current) {
        tl.to(
          wordmarkTextRef.current,
          { strokeDashoffset: 0, duration: 1.4, ease: "power2.out" },
          0.2
        );
      }
      if (wordmarkRef.current) {
        tl.to(
          wordmarkRef.current,
          { clipPath: "inset(0 0% 0 0)", duration: 1.4, ease: "power2.out" },
          0.2
        );
      }
      if (wordmarkTextRef.current) {
        tl.to(
          wordmarkTextRef.current,
          { attr: { fill: "#F7F5F0" }, duration: 0.5, ease: "power1.out" },
          1.2
        );
      }

      // Progress 0 -> 60.
      tl.to(
        progressProxy,
        {
          value: 60,
          duration: 1.8,
          ease: "power1.inOut",
          onUpdate: updateProgress,
        },
        0
      );

      // Editorial hold.
      tl.to({}, { duration: 0.25 });

      // Phase 2: Scale & glide (60% -> 100%, ~1.0s).
      // Progress 60 -> 100.
      tl.to(
        progressProxy,
        {
          value: 100,
          duration: 1.0,
          ease: "power1.inOut",
          onUpdate: updateProgress,
        },
        "phase2"
      );

      // Pizza slice + ring scale down & fade.
      if (sliceRef.current) {
        tl.to(
          sliceRef.current,
          { scale: 0.6, opacity: 0, duration: 0.4, ease: "power2.in" },
          "phase2"
        );
      }
      if (progressRef.current) {
        tl.to(
          progressRef.current,
          { scale: 0.6, opacity: 0, duration: 0.4, ease: "power2.in" },
          "phase2"
        );
      }

      // Backdrops fade.
      if (terracottaRef.current) {
        tl.to(
          terracottaRef.current,
          { opacity: 0, duration: 1.0, ease: "power2.out" },
          "phase2"
        );
      }
      if (creamRef.current) {
        tl.to(
          creamRef.current,
          { opacity: 0, duration: 1.0, ease: "power2.out" },
          "phase2"
        );
      }

      // Wordmark color cross-fade.
      if (sliceTspanRef.current) {
        tl.to(
          sliceTspanRef.current,
          { attr: { fill: "#1D1C1A", stroke: "#1D1C1A" }, duration: 0.5, ease: "power1.out" },
          "phase2"
        );
      }
      if (ampTspanRef.current) {
        tl.to(
          ampTspanRef.current,
          { attr: { fill: "#B84A27", stroke: "#B84A27" }, duration: 0.5, ease: "power1.out" },
          "phase2"
        );
      }
      if (craftTspanRef.current) {
        tl.to(
          craftTspanRef.current,
          { attr: { fill: "#1D1C1A", stroke: "#1D1C1A" }, duration: 0.5, ease: "power1.out" },
          "phase2"
        );
      }

      // Dock measurement + animate (callback).
      tl.call(() => {
        if (cancelled || doneRef.current) return;
        const wordmarkEl = wordmarkRef.current;
        if (!wordmarkEl) return;

        // Ensure scroll is 0.
        try {
          if (window.scrollY !== 0) window.scrollTo(0, 0);
        } catch {
          // Ignore.
        }

        const targetEl =
          document.getElementById("navbar-brand-logo") ||
          document.querySelector('[data-preloader-target="true"]');

        const wRect = wordmarkEl.getBoundingClientRect();
        const tRect = targetEl ? targetEl.getBoundingClientRect() : null;

        if (tRect && tRect.width > 0 && wRect.width > 0) {
          const wCx = wRect.left + wRect.width / 2;
          const wCy = wRect.top + wRect.height / 2;
          const tCx = tRect.left + tRect.width / 2;
          const tCy = tRect.top + tRect.height / 2;
          const deltaX = tCx - wCx;
          const deltaY = tCy - wCy;
          const targetScale = tRect.width / wRect.width;

          gsap.to(wordmarkRef.current, {
            x: deltaX,
            y: deltaY,
            scale: targetScale,
            duration: 1.0,
            ease: "power3.inOut",
            onComplete: () => {
              try {
                onStartDock?.();
              } catch {
                // Ignore.
              }
            },
          });
        } else {
          // Graceful fallback: fade/scale out.
          gsap.to(wordmarkRef.current, {
            scale: 0.8,
            opacity: 0,
            duration: 0.6,
            ease: "power2.in",
            onComplete: () => {
              try {
                onStartDock?.();
              } catch {
                // Ignore.
              }
            },
          });
        }
      }, null, "phase2+=0.05");

      // Phase 3: fade out preloader wrapper.
      tl.to(
        rootRef.current,
        {
          opacity: 0,
          duration: 0.18,
          ease: "power1.out",
          onComplete: () => {
            finish();
          },
        },
        "+=0.95"
      );
      });
    };

    // Wait for fonts (max 600ms).
    const fontReady = document.fonts?.ready;
    if (fontReady && typeof fontReady.then === "function") {
      Promise.race([
        fontReady,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]).then(() => {
        if (!cancelled && !doneRef.current) startTimeline();
      });
    } else {
      setTimeout(() => {
        if (!cancelled && !doneRef.current) startTimeline();
      }, 0);
    }

    // Safety fallback.
    fallbackRef.current = setTimeout(() => {
      finish();
    }, 6500);

    return () => {
      cancelled = true;
      try {
        ctx.revert();
      } catch {
        // Ignore.
      }
      if (fallbackRef.current) {
        clearTimeout(fallbackRef.current);
        fallbackRef.current = null;
      }
      try {
        tlRef.current?.kill();
      } catch {
        // Ignore.
      }
      try {
        document.body.style.overflow = prevOverflowRef.current;
      } catch {
        // Ignore.
      }
    };
  }, [finish]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center"
      role="status"
      aria-label="Loading Slice and Craft"
    >
      {/* Backdrop layers */}
      <div
        ref={terracottaRef}
        className="absolute inset-0 bg-terracottaDark"
        aria-hidden="true"
      />
      <div
        ref={creamRef}
        className="absolute inset-0 bg-cream opacity-40"
        aria-hidden="true"
      />

      {/* Center lockup */}
      <div
        ref={lockupRef}
        className="pointer-events-none relative z-10 flex flex-col items-center gap-6"
      >
        {/* Pizza slice mark */}
        <div ref={sliceRef} className="origin-center">
          <svg
            width="96"
            height="96"
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
          >
            <path
              ref={(el) => {
                slicePathsRef.current[0] = el;
              }}
              d="M 60 18 L 22 102"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              ref={(el) => {
                slicePathsRef.current[1] = el;
              }}
              d="M 60 18 L 98 102"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              ref={(el) => {
                slicePathsRef.current[2] = el;
              }}
              d="M 22 102 Q 60 118 98 102"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle
              ref={(el) => {
                slicePathsRef.current[3] = el;
              }}
              cx="46"
              cy="58"
              r="4"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              fill="none"
            />
            <circle
              ref={(el) => {
                slicePathsRef.current[4] = el;
              }}
              cx="72"
              cy="62"
              r="4"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              fill="none"
            />
            <circle
              ref={(el) => {
                slicePathsRef.current[5] = el;
              }}
              cx="58"
              cy="82"
              r="4"
              stroke="#F7F5F0"
              strokeWidth="1.8"
              fill="none"
            />
          </svg>
        </div>

        {/* Wordmark */}
        <div
          ref={wordmarkRef}
          className="preloader-wordmark origin-center"
          style={{ clipPath: "inset(0 100% 0 0)" }}
        >
          <svg
            width="360"
            height="64"
            viewBox="0 0 360 64"
            aria-hidden="true"
            style={{ overflow: "visible" }}
          >
            <text
              ref={wordmarkTextRef}
              x="180"
              y="46"
              textAnchor="middle"
              fontFamily='"Playfair Display", Georgia, serif'
              fontSize="44"
              fontWeight="600"
              fill="transparent"
              stroke="#F7F5F0"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <tspan ref={sliceTspanRef}>Slice</tspan>
              <tspan ref={ampTspanRef} dx="6" fontStyle="italic">
                &amp;
              </tspan>
              <tspan ref={craftTspanRef} dx="6">
                Craft
              </tspan>
            </text>
          </svg>
        </div>

        {/* Progress indicator */}
        <div
          ref={progressRef}
          className="flex flex-col items-center gap-2"
        >
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="rgba(247,245,240,0.25)"
              strokeWidth="2"
            />
            <circle
              ref={ringRef}
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#F7F5F0"
              strokeWidth="2"
              strokeLinecap="round"
              transform="rotate(-90 24 24)"
            />
          </svg>
          <p
            ref={statusRef}
            className="text-xs font-medium uppercase tracking-[0.2em] text-white/90"
          >
            0% • Writing Logo...
          </p>
          <p
            ref={captionRef}
            className="text-[10px] uppercase tracking-[0.16em] text-white/60"
          >
            Crafting your wood-fired experience...
          </p>
        </div>
      </div>

      {/* Skip button */}
      <button
        ref={skipRef}
        type="button"
        onClick={skip}
        className="absolute right-4 top-4 z-20 text-xs uppercase tracking-[0.2em] text-white/80 transition-colors duration-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        Skip →
      </button>
    </div>
  );
}