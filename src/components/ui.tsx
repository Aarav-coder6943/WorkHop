"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_TONES,
} from "@/lib/format";
import { professionCode, getProfession } from "@/lib/professions";
import type { ApplicationStatus } from "@/lib/types";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-label="Loading"
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent",
        className,
      )}
    />
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-14 text-ink-soft">
      <Spinner />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-canvas-deep text-xl">
        {icon ?? "🧭"}
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {body ? <p className="max-w-sm text-sm text-ink-soft">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset",
        APPLICATION_STATUS_TONES[status],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  );
}

export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      title="Sample listing published for demonstration — not a live vacancy"
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent ring-1 ring-inset ring-[#ecd3c4]",
        className,
      )}
    >
      <span aria-hidden>◆</span> Sample
    </span>
  );
}

export function ProfessionTag({ professionId }: { professionId: string }) {
  const profession = getProfession(professionId);
  if (!profession) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold text-white"
      style={{ backgroundColor: profession.color }}
    >
      <span aria-hidden>{profession.icon}</span>
      {profession.label}
    </span>
  );
}

export function ProfessionDot({ professionId }: { professionId: string }) {
  const profession = getProfession(professionId);
  if (!profession) return null;
  return (
    <span
      aria-hidden
      className="inline-grid size-5 place-items-center rounded-full text-[9px] font-bold text-white"
      style={{ backgroundColor: profession.color, color: profession.onColor }}
    >
      {professionCode(professionId)}
    </span>
  );
}

/** Circular match score with an accessible text label. */
export function MatchScore({
  score,
  size = "md",
  className,
}: {
  score: number | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  if (score == null) return null;
  const dimension = size === "lg" ? 58 : size === "sm" ? 38 : 46;
  const stroke = size === "lg" ? 5 : 4;
  const radius = (dimension - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const tone = score >= 70 ? "#2f7a4f" : score >= 45 ? "#596747" : "#a08a5f";

  return (
    <div
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: dimension, height: dimension }}
      role="img"
      aria-label={`${score}% profile match`}
    >
      <svg width={dimension} height={dimension} className="-rotate-90">
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke="#e7dfd1"
          strokeWidth={stroke}
        />
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className="absolute font-bold tabular-nums"
        style={{
          fontSize: size === "lg" ? 15 : size === "sm" ? 11 : 13,
          color: tone,
        }}
      >
        {score}
      </span>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-faint">{hint}</p>
      ) : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs text-ink-soft">{description}</span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors",
          checked ? "border-primary bg-primary" : "border-line-strong bg-canvas-deep",
          disabled && "opacity-50",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-surface shadow transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl border border-line bg-surface-muted p-0.5",
        size === "sm" && "text-xs",
      )}
      role="tablist"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-[10px] px-3 py-1.5 font-semibold transition",
            size === "sm" && "px-2.5 py-1",
            option.value === value
              ? "bg-surface text-ink shadow-[0_1px_2px_rgba(48,45,41,.12)]"
              : "text-ink-soft hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Escape closes; focus moves into the dialog so keyboard users aren't stranded.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    dialogRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-[#2b271f]/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "panel relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-b-none p-5 outline-none sm:rounded-b-[18px] sm:p-6",
          "animate-rise thin-scroll",
          maxWidth,
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-surface-muted"
          >
            ✕
          </button>
        </div>
        {children}
        {footer ? <div className="mt-5 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}
