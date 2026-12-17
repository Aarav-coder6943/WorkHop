"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { errorMessage, postJson } from "@/lib/client";
import { useToast } from "@/components/Toaster";
import { Field, Spinner } from "@/components/ui";

const DEMO_CANDIDATE = "priya@workhop.dev";
const DEMO_EMPLOYER = "ravi@workhop.dev";
const DEMO_PASSWORD = "Demo#12345";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { push } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (values?: { email: string; password: string }) => {
    const payload = values ?? { email: email.trim(), password };
    if (!payload.email || !payload.password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postJson<{ user: { role: string } }>("/api/auth/login", payload);
      push("Signed in", "success");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not sign in."));
      setBusy(false);
    }
  };

  const demoLogin = (role: "candidate" | "employer") => {
    const demoEmail = role === "candidate" ? DEMO_CANDIDATE : DEMO_EMPLOYER;
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    void submit({ email: demoEmail, password: DEMO_PASSWORD });
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field label="Email" htmlFor="login-email">
        <input
          id="login-email"
          type="email"
          className="input"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field label="Password" htmlFor="login-password">
        <div className="relative">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            className="input pr-16"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:underline"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </Field>

      <div className="-mt-1 flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
          Forgot password?
        </Link>
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Create account
        </Link>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? (
          <>
            <Spinner /> Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </button>

      <div className="relative py-1 text-center text-xs uppercase tracking-wider text-ink-faint">
        <span className="relative z-10 bg-surface px-2">or try the demo</span>
        <span className="absolute inset-x-0 top-1/2 -z-0 h-px bg-line" />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          className="btn btn-soft"
          onClick={() => demoLogin("candidate")}
          disabled={busy}
        >
          Demo candidate
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => demoLogin("employer")}
          disabled={busy}
        >
          Demo employer
        </button>
      </div>
      <p className="text-center text-xs text-ink-faint">
        Demo accounts are pre-filled with sample vacancies, clearly labelled “Sample”.
      </p>
    </form>
  );
}
