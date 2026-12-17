import { ApiError } from "@/lib/api";
import { getStore } from "@/lib/db";
import type { Application, Job, User } from "@/lib/types";

/**
 * Server-side authorization checks.
 *
 * These run in every route handler that touches private data and are mirrored
 * by Row Level Security policies in `supabase/migrations/0002_rls.sql`, so
 * visibility is never decided by the frontend alone.
 */

export function getJobOr404(jobId: string): Job {
  const job = getStore().getJob(jobId);
  if (!job) throw new ApiError(404, "Job not found");
  return job;
}

/** Employer-only: the job must belong to their own company. */
export function requireJobOwner(jobId: string, user: User): Job {
  const job = getJobOr404(jobId);
  if (user.role !== "employer") throw new ApiError(403, "Employer account required");
  const company = getStore().getCompany(job.companyId);
  if (!company || company.ownerUserId !== user.id) {
    throw new ApiError(403, "You do not manage this vacancy");
  }
  return job;
}

/**
 * Application access:
 *  - the candidate who submitted it, or
 *  - the employer who owns the job it belongs to.
 * Anyone else gets 404 (the record is treated as non-existent).
 */
export function requireApplicationAccess(applicationId: string, user: User): Application {
  const store = getStore();
  const application = store.getApplication(applicationId);
  if (!application) throw new ApiError(404, "Application not found");

  if (user.role === "candidate" && application.candidateUserId === user.id) {
    return application;
  }
  if (user.role === "employer") {
    const job = store.getJob(application.jobId);
    const company = job ? store.getCompany(job.companyId) : null;
    if (company && company.ownerUserId === user.id) return application;
  }
  throw new ApiError(404, "Application not found");
}

export function requireConversationAccess(conversationId: string, user: User) {
  const conversation = getStore().getConversation(conversationId);
  if (!conversation) throw new ApiError(404, "Conversation not found");
  if (
    conversation.candidateUserId !== user.id &&
    conversation.employerUserId !== user.id
  ) {
    throw new ApiError(404, "Conversation not found");
  }
  return conversation;
}

export function requireCompany(user: User) {
  if (user.role !== "employer") throw new ApiError(403, "Employer account required");
  const company = getStore().getCompanyByOwner(user.id);
  if (!company) {
    throw new ApiError(409, "Create your company profile before posting vacancies");
  }
  return company;
}
