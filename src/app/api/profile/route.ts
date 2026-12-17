import { apiRole, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { candidateProfileSchema } from "@/lib/validation";

/** GET /api/profile — the signed-in user's own profile (private). */
export const GET = handler(async () => {
  const user = await apiRole("candidate");
  const store = getStore();
  const profile = store.getCandidateProfile(user.id);
  return ok({ user, profile, role: user.role });
});

/** PATCH /api/profile — update the candidate's own profile. */
export const PATCH = handler(async (request) => {
  const user = await apiRole("candidate");
  const input = await readBody(request, candidateProfileSchema);
  const store = getStore();
  const profile = store.upsertCandidateProfile(user.id, input);
  return ok({ profile });
});
