"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import { Field } from "@/components/ui";

/** Chip-based skill editor with suggestions (never auto-claims skills). */
export function SkillsInput({
  label = "Skills",
  value,
  onChange,
  suggestions = [],
  hint,
  max = 40,
  placeholder = "Add a skill and press Enter",
}: {
  label?: string;
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  hint?: string;
  max?: number;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  const normalised = draft.trim().toLowerCase();
  const filtered = normalised
    ? suggestions
        .filter((s) => s.toLowerCase().includes(normalised))
        .filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()))
        .slice(0, 6)
    : [];

  const add = (skill: string) => {
    const next = skill.trim();
    if (!next || value.length >= max) return;
    if (value.some((s) => s.toLowerCase() === next.toLowerCase())) return;
    onChange([...value, next]);
    setDraft("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <Field label={label} hint={hint}>
        <input
          className="input"
          value={draft}
          placeholder={placeholder}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (filtered[0] && !value.some((s) => s.toLowerCase() === draft.trim().toLowerCase())) {
                add(filtered[0]);
              } else {
                add(draft);
              }
            } else if (event.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
        />
      </Field>

      {open && filtered.length > 0 ? (
        <ul className="panel thin-scroll absolute z-40 mt-1 max-h-48 w-full overflow-y-auto p-1">
          {filtered.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(suggestion)}
                className="w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-primary-soft hover:text-primary-strong"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {value.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium"
          >
            {skill}
            <button
              type="button"
              aria-label={`Remove ${skill}`}
              onClick={() => onChange(value.filter((s) => s !== skill))}
              className="text-ink-faint transition hover:text-danger"
            >
              ✕
            </button>
          </span>
        ))}
        {value.length === 0 ? (
          <span className="text-xs text-ink-faint">No skills added yet.</span>
        ) : null}
      </div>
      <p className={cn("mt-1 text-[11px] text-ink-faint", value.length >= max && "text-danger")}>
        {value.length}/{max}
      </p>
    </div>
  );
}
