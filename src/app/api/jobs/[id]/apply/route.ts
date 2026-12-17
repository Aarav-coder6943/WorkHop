import { ApiError, apiRole, created, enforceRateLimit, handler, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { scoreJob } from "@/lib/matching";
import { applySchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/** POST /api/jobs/[id]/apply — candidate submits an application. */
export const POST = handler(async (request, { params }: Params) => {
  const { id } = await params;
  enforceRateLimit(request, "apply", 15, 60_000);
  const user = await apiRole("candidate");
  const input = await readBody(request, applySchema);
  const store = getStore();

  const job = store.getJob(id);
  if (!job) throw new ApiError(404, "Job not found");
  if (job.status !== "published") {
    throw new ApiError(409, "This vacancy is no longer accepting applications");
  }
  if (store.findApplication(job.id, user.id)) {
    throw new ApiError(409, "You have already applied to this vacancy");
  }

  const profile = store.getCandidateProfile(user.id);
  const match = scoreJob(profile, job, profile?.currentGeo ?? null);

  const application = store.createApplication({
    jobId: job.id,
    candidateUserId: user.id,
    coverLetter: input.coverLetter,
    matchScore: profile ? match.score : null,
    matchSummary: profile ? match.summary : "",
  });

  // Notify the employer that a new application arrived.
  const company = store.getCompany(job.companyId);
  if (company) {
    store.createNotification({
      userId: company.ownerUserId,
      type: "application_received",
      title: "New application",
      body: `${profile?.fullName || "A candidate"} applied for ${job.title}.`,
      link: `/employer/applicants?job=${job.id}`,
    });
  }

  return created({ application, match });
});
