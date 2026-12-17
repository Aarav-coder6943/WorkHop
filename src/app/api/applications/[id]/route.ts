import {
  ApiError,
  apiUser,
  handler,
  ok,
  readBody,
} from "@/lib/api";
import { requireApplicationAccess } from "@/lib/authorization";
import { getStore } from "@/lib/db";
import { applicationStatusSchema, APPLICATION_STATUSES } from "@/lib/validation";
import type { ApplicationStatus } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

const EMPLOYER_ALLOWED: ApplicationStatus[] = [
  "under_review",
  "interview_invited",
  "interview_completed",
  "shortlisted",
  "offer_made",
  "rejected",
];

const CANDIDATE_ALLOWED: ApplicationStatus[] = ["withdrawn"];

/** GET /api/applications/[id] — full detail for an authorised party. */
export const GET = handler(async (_request, { params }: Params) => {
  const { id } = await params;
  const user = await apiUser();
  const application = requireApplicationAccess(id, user);
  const store = getStore();

  const job = store.getJobWithCompany(application.jobId);
  const events = store.listApplicationEvents(application.id);
  const session = store.getInterviewSessionByApplication(application.id);
  const report = session ? store.getInterviewReport(session.id) : null;

  const candidate =
    user.role === "employer"
      ? (() => {
          const profile = store.getCandidateProfile(application.candidateUserId);
          return profile
            ? {
                fullName: profile.fullName,
                profession: profile.profession,
                experienceLevel: profile.experienceLevel,
                yearsExperience: profile.yearsExperience,
                skills: profile.skills,
                qualifications: profile.qualifications,
                headline: profile.headline,
                city: profile.currentCity,
                visibility: profile.profileVisibility,
              }
            : null;
        })()
      : null;

  return ok({ application, job, events, candidate, interview: session, report });
});

/**
 * PATCH /api/applications/[id]
 *  - candidate may withdraw their own application
 *  - employer may move it through the hiring pipeline
 * Every change writes an audit event and notifies the other party.
 */
export const PATCH = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiUser();
  const application = requireApplicationAccess(id, user);
  const input = await readBody(request, applicationStatusSchema);
  const store = getStore();

  if (application.status === "withdrawn") {
    throw new ApiError(409, "This application has been withdrawn");
  }

  const allowed =
    user.role === "employer" ? EMPLOYER_ALLOWED : CANDIDATE_ALLOWED;
  if (!allowed.includes(input.status)) {
    throw new ApiError(
      403,
      user.role === "employer"
        ? `Employers cannot set status to "${input.status}"`
        : "You can only withdraw your own application",
    );
  }
  if (!APPLICATION_STATUSES.includes(input.status)) {
    throw new ApiError(400, "Unknown status");
  }

  const updated = store.updateApplication(application.id, { status: input.status });
  store.addApplicationEvent({
    applicationId: application.id,
    fromStatus: application.status,
    toStatus: input.status,
    actorUserId: user.id,
    note: input.note,
  });

  const job = store.getJob(application.jobId);
  const profile = store.getCandidateProfile(application.candidateUserId);
  const company = job ? store.getCompany(job.companyId) : null;

  if (user.role === "employer") {
    store.createNotification({
      userId: application.candidateUserId,
      type: "application_status",
      title: "Application updated",
      body: `Your application for ${job?.title ?? "a role"} is now: ${input.status.replace("_", " ")}.`,
      link: `/applications?highlight=${application.id}`,
    });
  } else {
    store.createNotification({
      userId: company?.ownerUserId ?? application.candidateUserId,
      type: "application_withdrawn",
      title: "Application withdrawn",
      body: `${profile?.fullName ?? "A candidate"} withdrew their application for ${job?.title ?? "a role"}.`,
      link: job ? `/employer/applicants?job=${job.id}` : "/employer",
    });
  }

  return ok({ application: updated });
});
