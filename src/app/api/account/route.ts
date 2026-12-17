import { z } from "zod";

import { ApiError, apiUser, enforceRateLimit, handler, ok, readBody } from "@/lib/api";
import { endSession } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const deleteSchema = z.object({
  password: z.string().min(1, "Confirm your password to delete the account"),
});

/**
 * Account deletion (data-retention control).
 * Requires the current password, deletes the session first, then cascades all
 * personal data: profiles, applications, messages, notifications, interviews.
 * Application history retained for employers is anonymised by cascade rules.
 */
export const DELETE = handler(async (request) => {
  enforceRateLimit(request, "account-delete", 3, 60_000);
  const user = await apiUser();
  const input = await readBody(request, deleteSchema);

  const record = getStore().getUserByEmail(user.email);
  if (!record || !verifyPassword(input.password, record.passwordHash)) {
    throw new ApiError(403, "Password is incorrect");
  }

  await endSession();
  getStore().deleteUser(user.id);
  return ok({ ok: true });
});
