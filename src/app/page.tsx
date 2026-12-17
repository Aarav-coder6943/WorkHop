"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { LogoMark, Wordmark } from "@/components/Logo";

/**
 * Opening sequence: animated splash → session check → login or map.
 * The animation is short (~1.6s), never blocks navigation for longer, and
 * collapses almost immediately for users who prefer reduced motion.
 */
export default function SplashPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Timestamped here, not in render: reading the clock during render is an
    // impure call and breaks under concurrent rendering.
    const startedAt = Date.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimum = reduced ? 150 : 1500;

    let cancelled = false;

    (async () => {
      let target = "/login";
      try {
        const response = await fetch("/api/auth/session");
        const data = (await response.json()) as { authenticated: boolean; user?: { role?: string } };
        if (data.authenticated) target = "/map";
      } catch {
        target = "/login";
      }
      const elapsed = Date.now() - startedAt;
      const wait = Math.max(0, minimum - elapsed);
      window.setTimeout(() => {
        if (cancelled) return;
        setReady(true);
        router.replace(target);
      }, wait);
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-canvas">
      {/* map-inspired backdrop */}
      <svg
        aria-hidden
        className="absolute inset-0 h-full w-full opacity-[0.5]"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1200 800"
      >
        <defs>
          <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M60 0H0v60" fill="none" stroke="#D8CCBA" strokeWidth="1" />
          </pattern>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F3EBDD" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#F3EBDD" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <rect width="1200" height="800" fill="url(#grid)" />
        {/* contour-like routes */}
        <path
          d="M-40 520C160 470 240 610 430 560s240-180 430-140 300 130 420 60"
          fill="none"
          stroke="#C6B79F"
          strokeWidth="2"
          strokeDasharray="10 12"
        />
        <path
          d="M-40 300C180 250 300 380 520 320s320-120 520-60 240 90 300 40"
          fill="none"
          stroke="#CFC1AA"
          strokeWidth="2"
          strokeDasharray="4 14"
        />
        <circle cx="430" cy="560" r="6" fill="#B65F37" />
        <circle cx="860" cy="420" r="6" fill="#596747" />
        <circle cx="520" cy="320" r="5" fill="#B65F37" />
        <rect width="1200" height="800" fill="url(#fade)" />
      </svg>

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div
          className="grid size-20 place-items-center rounded-[26px] bg-surface shadow-[var(--shadow-float)]"
          style={{
            animation: "rise .7s cubic-bezier(.22,1,.36,1) both",
          }}
        >
          <LogoMark size={54} />
        </div>

        <div
          className="mt-5 flex flex-col items-center gap-2"
          style={{ animation: "rise .8s .12s cubic-bezier(.22,1,.36,1) both" }}
        >
          <Wordmark size="lg" />
          <span className="h-px w-24 bg-line-strong" />
          <p className="max-w-xs text-sm text-ink-soft sm:text-base">
            Your skills. Your location. Your next opportunity.
          </p>
        </div>

        <div
          className="mt-8 h-1 w-40 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Loading WorkHop"
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ animation: "fade-in .4s .2s both" }}
        >
          <span
            className="block h-full rounded-full bg-primary"
            style={{
              width: ready ? "100%" : "70%",
              transition: "width 1.4s cubic-bezier(.22,1,.36,1)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
