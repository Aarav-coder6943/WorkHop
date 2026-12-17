import Link from "next/link";

import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata = { title: "Set a new password · WorkHop" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthShell title="Set a new password" subtitle="This recovery link is incomplete.">
        <div className="grid gap-4 text-center">
          <p className="text-sm text-ink-soft">
            Open the link from your recovery email — it contains a one-hour token.
          </p>
          <Link href="/forgot-password" className="btn btn-primary">
            Request a new link
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a password you haven’t used before. All existing sessions are signed out."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
