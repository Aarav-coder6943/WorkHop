import Link from "next/link";

import { Logo } from "@/components/Logo";

/**
 * Shared frame for sign in / register / recovery screens.
 * Desktop: warm brand panel + form. Mobile: compact header + form.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.02fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-canvas-deep px-12 py-10 lg:flex lg:flex-col lg:justify-between">
        <MapTexture />

        <Link href="/" aria-label="WorkHop home" className="relative z-10">
          <Logo size={34} />
        </Link>

        <div className="relative z-10 max-w-lg">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-strong">
            AI-powered · Map-first hiring
          </p>
          <h1 className="text-[2.6rem] font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
            Your skills. Your location.
            <br />
            Your next opportunity.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">
            Explore real vacancies on an interactive map, see exactly why each role matches your
            profile, and apply in a couple of taps.
          </p>

          <ul className="mt-8 grid gap-3 text-sm text-ink">
            {[
              ["Map-first search", "Filter by profession, experience, salary, distance and work mode."],
              ["Transparent matching", "Every score shows its weights — the AI never invents evidence."],
              ["Fair interviews", "Optional preliminary interviews use evidence, never protected traits."],
            ].map(([heading, body]) => (
              <li key={heading} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                />
                <span>
                  <span className="font-semibold">{heading}</span>
                  <span className="text-ink-soft"> — {body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-ink-faint">
          Sample listings are labelled “Sample”. WorkHop never fabricates live vacancies.
        </p>
      </aside>

      {/* Form column */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-7 flex items-center justify-between lg:hidden">
            <Link href="/" aria-label="WorkHop home">
              <Logo size={30} />
            </Link>
            <Link href="/" className="text-xs font-semibold text-primary hover:underline">
              Home
            </Link>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h2>
            {subtitle ? <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p> : null}
          </div>

          <div className="panel p-5 sm:p-6">{children}</div>

          {footer ? <div className="mt-5 text-center text-sm text-ink-soft">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}

/** Subtle dotted-grid "map" texture for the brand panel. */
function MapTexture() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.5]"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id="workhop-dots" width="26" height="26" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#D8CCBA" />
        </pattern>
        <linearGradient id="workhop-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0.15" />
        </linearGradient>
        <mask id="workhop-mask">
          <rect width="100%" height="100%" fill="url(#workhop-fade)" />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill="url(#workhop-dots)" mask="url(#workhop-mask)" />
      <path
        d="M0 68 C 120 40, 220 120, 340 92 S 560 40, 720 76"
        fill="none"
        stroke="#C9BBA4"
        strokeWidth="1.5"
        strokeDasharray="3 9"
      />
      <path
        d="M0 340 C 160 300, 260 380, 420 336 S 640 286, 760 320"
        fill="none"
        stroke="#C9BBA4"
        strokeWidth="1.5"
        strokeDasharray="3 9"
      />
    </svg>
  );
}
