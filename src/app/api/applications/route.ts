import { ApiError, apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";

/**
 * GET /api/applications
 *  - candidates: their own applications (with job + employer context)
 *  - employers: applications for one of their own vacancies (`?job=<id>`)
 *
 * `?job=` is employer-scoped, so it is rejected outright for candidates rather
 * than being ignored: a caller must never get a successful response for a
 * question they are not entitled to ask.
 */
export const GET = handler(async (request) => {
  const url = new URL(request.url);
  const jobId = url.searchParams.get("job");
  const store = getStore();

  try {
    const user = await apiRole("candidate");
    if (jobId) {
      throw new ApiError(403, "Listing applicants requires an employer account");
    }
    const applications = store.listApplicationsForCandidate(user.id);
    return ok({ applications, role: "candidate" });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403) throw error;
  }

  const employer = await apiRole("employer");
  if (!jobId) {
    throw new ApiError(400, "Provide ?job=<jobId> to list applicants");
  }
  const job = store.getJob(jobId);
  const company = job ? store.getCompany(job.companyId) : null;
  if (!job || !company || company.ownerUserId !== employer.id) {
    throw new ApiError(404, "Job not found");
  }
  const applications = store.listApplicationsForJob(jobId);
  return ok({ applications, role: "employer", job });
});
