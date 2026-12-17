"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { errorMessage, postJson } from "@/lib/client";
import { useToast } from "@/components/Toaster";
import { Field, Spinner } from "@/components/ui";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { push } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== password;
  const tooShort = password.length > 0 && password.length < 8;

  const submit = async () => {
    if (mismatch || tooShort || !password) {
      setError("Enter a password of at least 8 characters and confirm it.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postJson<{ ok: boolean }>("/api/auth/reset", { token, password });
      push("Password updated — you’re signed in", "success");
      router.replace("/map");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not reset the password."));
      setBusy(false);
    }
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field
        label="New password"
        htmlFor="reset-password"
        error={tooShort ? "At least 8 characters, with a letter and a number." : null}
      >
        <input
          id="reset-password"
          type="password"
          className="input"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </Field>

      <Field
        label="Confirm new password"
        htmlFor="reset-confirm"
        error={mismatch ? "Passwords do not match." : null}
      >
        <input
          id="reset-confirm"
          type="password"
          className="input"
          autoComplete="new-password"
          placeholder="Repeat the password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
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
            <Spinner /> Updating…
          </>
        ) : (
          "Set new password"
        )}
      </button>

      <Link href="/login" className="text-center text-sm font-semibold text-primary hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
