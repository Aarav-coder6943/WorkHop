"use client";

import Link from "next/link";
import { useState } from "react";

import { errorMessage, postJson } from "@/lib/client";
import { Field, Spinner } from "@/components/ui";

interface ForgotResponse {
  ok: boolean;
  message: string;
  resetUrl: string | null;
  mode: "demo" | "live";
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<ForgotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await postJson<ForgotResponse>("/api/auth/forgot", { email: email.trim() });
      setResult(data);
    } catch (err) {
      setError(errorMessage(err, "Could not start account recovery."));
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="grid gap-4">
        <p role="status" className="rounded-xl bg-primary-soft px-3 py-3 text-sm text-primary-strong">
          {result.message}
        </p>

        {result.resetUrl ? (
          <div className="rounded-xl border border-line bg-surface-muted p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              Demo mode — no email provider configured
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              In production this link is emailed to you instead of shown here.
            </p>
            <Link
              href={result.resetUrl.replace(/^https?:\/\/[^/]+/, "")}
              className="btn btn-primary mt-3 w-full"
            >
              Open recovery link
            </Link>
            <p className="mt-2 break-all font-mono text-[11px] text-ink-faint">
              {result.resetUrl}
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">
            If an account exists for that address, a recovery link is on its way.
          </p>
        )}

        <div className="flex items-center justify-between text-sm">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Back to sign in
          </Link>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setResult(null)}
          >
            Try another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field
        label="Email"
        htmlFor="forgot-email"
        hint="We’ll send a one-hour recovery link."
      >
        <input
          id="forgot-email"
          type="email"
          className="input"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? (
          <>
            <Spinner /> Sending…
          </>
        ) : (
          "Send recovery link"
        )}
      </button>

      <Link href="/login" className="text-center text-sm font-semibold text-primary hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
