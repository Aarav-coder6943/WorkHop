import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getStore } from "@/lib/db";
import { randomToken } from "@/lib/password";
import type { CandidateProfile, Company, EmployerProfile, Role, User } from "@/lib/types";

export const SESSION_COOKIE = "workhop_session";
const SESSION_DAYS = 30;

export function sessionExpiry(): string {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** Reads the current session user from the HTTP-only session cookie. */
export async function getSessionUser(): Promise<User | null> {
  const store = getStore();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = store.getSession(token);
  if (!session) return null;
  return store.getUserById(session.userId);
}

export async function startSession(user: User): Promise<void> {
  const store = getStore();
  const token = randomToken();
  store.createSession(token, user.id, sessionExpiry());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) getStore().deleteSession(token);
  jar.delete(SESSION_COOKIE);
}

/** Server-side guard used by pages: redirects to login when unauthenticated. */
export async function requireUser(redirectTo = "/login"): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect(redirectTo);
  return user;
}

export async function requireRole(role: Role): Promise<User> {
  const user = await requireUser();
  if (user.role !== role) redirect(role === "employer" ? "/employer" : "/map");
  return user;
}

export function isDemoMode(): boolean {
  return (process.env.WORKHOP_DATA_MODE ?? "local") !== "supabase";
}

export interface SessionContext {
  user: User;
  /** Shape expected by `<AppShell>`. */
  shell: { role: Role; name: string; email: string };
  /** Candidate profile (null until the candidate completes onboarding). */
  profile: CandidateProfile | null;
  /** Employer profile + company (employer accounts only). */
  employerProfile: EmployerProfile | null;
  company: Company | null;
}

/**
 * Server-side session context for app pages: user, display name and the
 * role-specific profile in one call. Redirects to `/login` when signed out.
 */
export async function requireSession(): Promise<SessionContext> {
  const user = await requireUser();
  const store = getStore();
  const profile = user.role === "candidate" ? store.getCandidateProfile(user.id) : null;
  const employerProfile =
    user.role === "employer" ? store.getEmployerProfile(user.id) : null;
  const company = user.role === "employer" ? store.getCompanyByOwner(user.id) : null;

  const name =
    profile?.fullName ||
    employerProfile?.fullName ||
    user.email.split("@")[0] ||
    user.email;

  return {
    user,
    shell: { role: user.role, name, email: user.email },
    profile,
    employerProfile,
    company,
  };
}
