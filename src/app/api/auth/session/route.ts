import { handler, ok } from "@/lib/api";
import { getSessionUser, isDemoMode } from "@/lib/auth";
import { getStore } from "@/lib/db";

/** Lightweight session probe used by the client after hydration. */
export const GET = handler(async () => {
  const user = await getSessionUser();
  if (!user) return ok({ authenticated: false, user: null, mode: isDemoMode() ? "demo" : "live" });

  const store = getStore();
  const profile =
    user.role === "candidate"
      ? store.getCandidateProfile(user.id)
      : store.getEmployerProfile(user.id);
  const company =
    user.role === "employer" ? store.getCompanyByOwner(user.id) : null;

  return ok({
    authenticated: true,
    user: { id: user.id, email: user.email, role: user.role },
    profile,
    company,
    mode: isDemoMode() ? "demo" : "live",
  });
});
