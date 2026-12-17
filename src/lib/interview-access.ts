import { ApiError } from "@/lib/api";
import { getStore } from "@/lib/db";
import type { InterviewSession, User } from "@/lib/types";

/**
 * Interview access control: the candidate who took the interview, or the
 * employer who owns the job. Everyone else receives 404.
 */
export function requireSessionAccess(id: string, user: User): InterviewSession {
  const store = getStore();
  const session = store.getInterviewSession(id);
  if (!session) throw new ApiError(404, "Interview not found");

  if (user.role === "candidate" && session.candidateUserId === user.id) return session;

  if (user.role === "employer") {
    const job = store.getJob(session.jobId);
    const company = job ? store.getCompany(job.companyId) : null;
    if (company && company.ownerUserId === user.id) return session;
  }
  throw new ApiError(404, "Interview not found");
}
