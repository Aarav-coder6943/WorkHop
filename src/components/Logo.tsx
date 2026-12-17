import { cn } from "@/lib/cn";

/**
 * Original WorkHop mark: a map pin whose top detaches into a "hop" arc —
 * skills + location + movement between opportunities.
 */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden
      className={className}
    >
      <rect x="1" y="1" width="46" height="46" rx="13" fill="#596747" />
      {/* hop arc */}
      <path
        d="M12 17c3.4-5.2 9-7.6 15.4-5.6"
        stroke="#EBD9A9"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="1 6"
      />
      <circle cx="31.5" cy="12.5" r="3.2" fill="#D98A4E" />
      {/* pin */}
      <path
        d="M24 39c7.2-8.6 11-14.3 11-18.4C35 14.4 30.1 10 24 10s-11 4.4-11 10.6C13 24.7 16.8 30.4 24 39Z"
        fill="#F3EBDD"
      />
      <circle cx="24" cy="20.5" r="4.4" fill="#596747" />
    </svg>
  );
}

export function Wordmark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-semibold tracking-[-0.02em] leading-none",
        size === "lg" ? "text-3xl" : size === "sm" ? "text-base" : "text-lg",
        className,
      )}
    >
      Work<span className="text-primary">Hop</span>
    </span>
  );
}

export function Logo({
  size = 30,
  withWordmark = true,
  className,
}: {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      {withWordmark ? <Wordmark /> : null}
    </span>
  );
}
