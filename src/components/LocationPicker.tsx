"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { Field } from "@/components/ui";

export interface CityOption {
  id: string;
  label: string;
  name: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
}

/**
 * Location picker backed by the offline gazetteer (`/api/cities`).
 * Free typing is resolved server-side; no external geocoding is used.
 */
export function LocationPicker({
  label,
  value,
  onChange,
  placeholder = "Search city or country",
  hint,
  id,
  required,
}: {
  label: string;
  value: CityOption | null;
  onChange: (city: CityOption | null) => void;
  placeholder?: string;
  hint?: string;
  id?: string;
  required?: boolean;
}) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [results, setResults] = useState<CityOption[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // The term whose results are already in. `loading` is derived by comparing
  // this with the current query, so the search effect never has to write state
  // before its debounce timer — which would cascade an extra render per
  // keystroke. Every write to `settledTerm` happens in an async callback.
  const [settledTerm, setSettledTerm] = useState<string | null>(null);
  const term = query.trim();
  const loading = term.length > 0 && settledTerm !== term;
  const wrap = useRef<HTMLDivElement>(null);
  // Monotonic ticket so a superseded request cannot settle the term of the
  // one that replaced it.
  const requestSeq = useRef(0);

  // Sync the input when the caller changes the selected city (or clears it).
  // This is React's "adjusting state when props change" pattern, which needs an
  // effect because the new value arrives from outside the component. The label
  // is also marked settled so the reconciled text does not look like a pending
  // search.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prop -> state reconcile
    setQuery(value?.label ?? "");
    setSettledTerm(value?.label?.trim() || null);
  }, [value?.label]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    // No term, or a term that is already settled (a picked suggestion or a
    // value reconciled from the `value` prop): nothing to search, nothing to
    // clear, no timer to schedule.
    if (term.length < 1 || term === settledTerm) return;

    const requested = term;
    const ticket = ++requestSeq.current;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cities?q=${encodeURIComponent(requested)}`);
        const data = (await response.json()) as { results: CityOption[] };
        setResults(data.results);
        setActive(0);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        // Only the newest request settles the term; a superseded one leaves
        // `loading` true so the spinner does not flicker mid-typing.
        if (requestSeq.current === ticket) setSettledTerm(requested);
      }
    }, 160);
    return () => window.clearTimeout(timer);
  }, [term, settledTerm]);

  const choose = (city: CityOption) => {
    onChange(city);
    setQuery(city.label);
    // Already-resolved: no need to re-search the label we just picked.
    setSettledTerm(city.label.trim());
    setOpen(false);
  };

  const fieldId = id ?? `location-${label.replace(/\W+/g, "-").toLowerCase()}`;

  return (
    <div ref={wrap} className="relative">
      <Field label={label} htmlFor={fieldId} hint={hint}>
        <input
          id={fieldId}
          className="input"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`${fieldId}-list`}
          autoComplete="off"
          required={required}
          value={query}
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            onChange(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (event.key === "Enter" && open && results[active]) {
              event.preventDefault();
              choose(results[active]!);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </Field>

      {open && term.length > 0 && (results.length > 0 || loading) ? (
        <ul
          id={`${fieldId}-list`}
          role="listbox"
          className="panel thin-scroll absolute z-40 mt-1 max-h-60 w-full overflow-y-auto p-1"
        >
          {loading && results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-ink-soft">Searching…</li>
          ) : (
            results.map((city, index) => (
              <li key={city.id} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(city)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                    index === active ? "bg-primary-soft text-primary-strong" : "text-ink",
                  )}
                >
                  <span aria-hidden className="text-ink-faint">
                    ◎
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{city.label}</span>
                    <span className="block truncate text-xs text-ink-soft">
                      {city.region ? `${city.region} · ` : ""}
                      {city.country}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
