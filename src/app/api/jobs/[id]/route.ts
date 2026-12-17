import {
  ApiError,
  apiRole,
  apiUser,
  handler,
  ok,
  readBody,
} from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { requireJobOwner } from "@/lib/authorization";
import { getStore } from "@/lib/db";
import { resolveLocation } from "@/lib/location";
import { explainMatch, scoreJob } from "@/lib/matching";
import { patchJobSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/jobs/[id] — full job detail (+ personalised match, saved and
 * application state for the signed-in candidate).
 * `?explain=ai` additionally requests an AI-written explanation (falls back to
 * the rule-based explanation automatically).
 */
export const GET = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const store = getStore();
  const job = store.getJobWithCompany(id);
  if (!job) {
    return ok({ error: "Job not found", found: false }, { status: 404 });
  }
  // Drafts are only visible to their owner employer (for editing) — everyone
  // else gets the same 404 as a missing job, so drafts never leak.
  if (job.status === "draft") {
    const owner = await getSessionUser();
    if (!owner || owner.role !== "employer" || job.createdBy !== owner.id) {
      return ok({ error: "Job not found", found: false }, { status: 404 });
    }
  }

  const user = await getSessionUser();
  const profile =
    user && user.role === "candidate" ? store.getCandidateProfile(user.id) : null;

  const wantsAi = new URL(request.url).searchParams.get("explain") === "ai";
  const match =
    profile && wantsAi
      ? await explainMatch(profile, job, profile.currentGeo)
      : scoreJob(profile, job, profile?.currentGeo ?? null);

  const application = user
    ? store.findApplication(job.id, user.id)
    : null;
  const saved = user ? store.isJobSaved(user.id, job.id) : false;

  return ok({
    found: true,
    job,
    match: profile ? match : null,
    saved,
    application: application
      ? { id: application.id, status: application.status, createdAt: application.createdAt }
      : null,
    canApply:
      Boolean(user && user.role === "candidate") &&
      job.status === "published" &&
      !application,
  });
});

/** PATCH /api/jobs/[id] — owner edits, publishes, pauses or closes a vacancy. */
export const PATCH = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("employer");
  const job = requireJobOwner(id, user);
  const input = await readBody(request, patchJobSchema);
  const store = getStore();

  const wantsLocation = Boolean(input.cityId || input.cityName);
  const location = wantsLocation ? resolveLocation(input.cityId, input.cityName) : null;
  if (wantsLocation && !location) {
    throw new ApiError(400, "Choose a location from the suggestions");
  }

  const next = store.updateJob(job.id, {
    ...(location
      ? {
          city: location.city,
          region: location.region,
          country: location.country,
          geo: { lat: location.lat, lng: location.lng },
        }
      : {}),
    title: input.title,
    profession: input.profession,
    description: input.description,
    responsibilities: input.responsibilities,
    requirements: input.requirements,
    skills: input.skills,
    experienceLevel: input.experienceLevel,
    minExperienceYears: input.minExperienceYears,
    employmentType: input.employmentType,
    workMode: input.workMode,
    salaryMin: input.salaryMin,
    salaryMax: input.salaryMax,
    currency: input.currency,
    salaryPeriod: input.salaryPeriod,
    openings: input.openings,
    status: input.status,
    interviewEnabled: input.interviewEnabled,
    applicationDeadline: input.applicationDeadline,
  });

  return ok({ job: next });
});

/** DELETE is intentionally not exposed: vacancies are closed, not erased. */
export const DELETE = handler(async (request, { params }: Params) => {
  const { id } = await params;
  await requireJobOwner(id, await apiUser());
  return ok(
    { error: `Vacancy ${id} is closed, not erased — PATCH status to "closed"` },
    { status: 405 },
  );
});
