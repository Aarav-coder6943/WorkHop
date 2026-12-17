import { enforceRateLimit, handler, ok, readBody } from "@/lib/api";
import { isDemoMode } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { randomToken } from "@/lib/password";
import { forgotSchema } from "@/lib/validation";

const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * Account recovery.
 *
 * In demo mode (no mail provider configured) the reset link is returned in the
 * response and clearly labelled, instead of silently dropping the email.
 * Configure a mail provider in production and return the generic message.
 */
export const POST = handler(async (request) => {
  enforceRateLimit(request, "forgot", 6, 60_000);
  const input = await readBody(request, forgotSchema);
  const store = getStore();
  const record = store.getUserByEmail(input.email.trim().toLowerCase());

  const demo = isDemoMode();
  let resetUrl: string | null = null;

  if (record) {
    const token = randomToken(24);
    store.createPasswordReset(
      token,
      record.user.id,
      new Date(Date.now() + RESET_TTL_MS).toISOString(),
    );
    if (demo) {
      const origin = request.headers.get("origin") ?? "http://localhost:3000";
      resetUrl = `${origin}/reset-password?token=${token}`;
    }
  }

  return ok({
    ok: true,
    message: demo
      ? "Recovery link generated. Email delivery is not configured in demo mode — use the link below."
      : "If an account exists for that email, a recovery link has been sent.",
    resetUrl,
    mode: demo ? "demo" : "live",
  });
});
