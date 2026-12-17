import {
  ApiError,
  apiRole,
  apiUser,
  created,
  enforceRateLimit,
  handler,
  ok,
  readBody,
} from "@/lib/api";
import { getStore } from "@/lib/db";
import { resolveLocation } from "@/lib/location";
import { scoreJob } from "@/lib/matching";
import { createJobSchema } from "@/lib/validation";
import type { EmploymentType, ExperienceLevel, WorkMode } from "@/lib/types";

export const createSchema = createJobSchema;

/**
 * GET /api/jobs — filtered job search used by the map and list view.
 * Public (published listings only) but personalised when the caller is signed
 * in as a candidate: match scores and distances are added server-side.
 */
export const GET = handler(async (request) => {
  const url = new URL(request.url);
  const sp = url.searchParams;
  const list = (key: string) =>
    sp
      .getAll(key)
      .flatMap((v) => v.split(","))
      .map((v) => v.trim())
      .filter(Boolean);

  const number = (key: string): number | undefined => {
    const raw = sp.get(key);
    if (raw == null || raw === "") return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };

  const store = getStore();
  const items = store.listJobs({
    query: sp.get("q")?.trim() || undefined,
    professions: list("profession"),
    employmentTypes: list("type") as EmploymentType[],
    workModes: list("mode") as WorkMode[],
    experienceLevels: list("level") as ExperienceLevel[],
    city: sp.get("city")?.trim() || undefined,
    salaryMin: number("salaryMin"),
    salaryMax: number("salaryMax"),
    maxRequiredYears: number("maxYears"),
    status: "open",
    limit: number("limit") ?? 500,
  });

  let user = null;
  try {
    user = await apiUser();
  } catch {
    user = null;
  }
  const profile = user && user.role === "candidate" ? store.getCandidateProfile(user.id) : null;

  const originLat = number("originLat");
  const originLng = number("originLng");
  const origin =
    originLat != null && originLng != null
      ? { lat: originLat, lng: originLng }
      : profile?.currentGeo ?? null;

  const savedIds = user ? new Set(store.listSavedJobIds(user.id)) : new Set<string>();
  const appliedIds = user
    ? new Set(
        store
          .listApplicationsForCandidate(user.id)
          .map((a) => a.jobId),
      )
    : new Set<string>();

  const distanceFilter = number("distanceKm");
  const enriched = items.map((job) => {
    const match = scoreJob(profile, job, origin);
    return {
      ...job,
      matchScore: profile ? match.score : null,
      matchSummary: profile ? match.summary : null,
      matchSource: profile ? match.source : null,
      missingSkills: profile ? match.missingSkills : [],
      distanceKm: match.distanceKm,
      saved: savedIds.has(job.id),
      applied: appliedIds.has(job.id),
    };
  });

  const visible = distanceFilter
    ? enriched.filter((j) => j.distanceKm == null || j.distanceKm <= distanceFilter)
    : enriched;

  const sort = sp.get("sort") ?? (profile ? "match" : "recent");
  visible.sort((a, b) => {
    if (sort === "salary") return (b.salaryMax ?? -1) - (a.salaryMax ?? -1);
    if (sort === "recent")
      return new Date(b.publishedAt ?? b.createdAt).getTime() - new Date(a.publishedAt ?? a.createdAt).getTime();
    return (b.matchScore ?? 0) - (a.matchScore ?? 0);
  });

  return ok({
    jobs: visible,
    total: visible.length,
    personalized: Boolean(profile),
    mode: process.env.WORKHOP_DATA_MODE === "supabase" ? "supabase" : "demo",
  });
});

/** POST /api/jobs — employer creates a vacancy. */
export const POST = handler(async (request) => {
  enforceRateLimit(request, "job-create", 20, 60_000);
  const user = await apiRole("employer");
  const input = await readBody(request, createSchema);
  const store = getStore();

  const company = store.getCompanyByOwner(user.id);
  if (!company) {
    throw new ApiError(409, "Create your company profile before posting vacancies");
  }

  const location = resolveLocation(input.cityId, input.cityName);
  if (!location) {
    throw new ApiError(400, "Choose a location from the suggestions");
  }

  const job = store.createJob({
    companyId: company.id,
    createdBy: user.id,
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
    city: location.city,
    region: location.region,
    country: location.country,
    lat: location.lat,
    lng: location.lng,
    salaryMin: input.salaryMin,
    salaryMax: input.salaryMax,
    currency: input.currency,
    salaryPeriod: input.salaryPeriod,
    openings: input.openings,
    status: input.status,
    interviewEnabled: input.interviewEnabled,
    applicationDeadline: input.applicationDeadline,
  });

  return created({ job });
});
