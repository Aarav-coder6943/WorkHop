import { ApiError, enforceRateLimit, handler, ok, readBody } from "@/lib/api";
import { isDemoMode, startSession } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation";

export const POST = handler(async (request) => {
  enforceRateLimit(request, "login", 10, 60_000);
  const input = await readBody(request, loginSchema);
  const store = getStore();
  const record = store.getUserByEmail(input.email);
  if (!record || !verifyPassword(input.password, record.passwordHash)) {
    // Identical message for unknown email and wrong password.
    throw new ApiError(401, "Email or password is incorrect");
  }
  await startSession(record.user);
  return ok({
    user: { id: record.user.id, email: record.user.email, role: record.user.role },
    mode: isDemoMode() ? "demo" : "live",
  });
});
