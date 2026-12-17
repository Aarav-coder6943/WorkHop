import { ApiError, enforceRateLimit, handler, ok, readBody } from "@/lib/api";
import { endSession, startSession } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { resetSchema } from "@/lib/validation";

export const POST = handler(async (request) => {
  enforceRateLimit(request, "reset", 8, 60_000);
  const input = await readBody(request, resetSchema);
  const store = getStore();

  const reset = store.getPasswordReset(input.token);
  if (!reset) throw new ApiError(400, "This recovery link is invalid or has expired");

  const user = store.getUserById(reset.userId);
  if (!user) throw new ApiError(400, "This recovery link is invalid or has expired");

  store.updateUserPassword(user.id, hashPassword(input.password));
  store.deletePasswordReset(input.token);
  store.deleteSessionsForUser(user.id);

  await endSession();
  await startSession(user);
  return ok({ ok: true, user: { id: user.id, email: user.email, role: user.role } });
});
