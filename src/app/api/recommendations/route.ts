import { apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { rankJobs, explainMatch } from "@/lib/matching";

/**
 * GET /api/recommendations
 *  - `?limit=8` top matches for the candidate's profile
 *  - `?mode=beyond` opportunities outside the top matches, so candidates can
 *    always discover beyond their recommendations (sorted by recency).
 *  - `?explain=<jobId>` returns a (possibly AI-written) explanation for one job.
 */
export const GET = handler(async (request) => {
  const user = await apiRole("candidate");
  const url = new URL(request.url);
  const store = getStore();
  const profile = store.getCandidateProfile(user.id);

  const explainId = url.searchParams.get("explain");
  if (explainId) {
    const job = store.getJob(explainId);
    if (!job || job.status !== "published") return ok({ error: "Job not found" }, { status: 404 });
    const match = await explainMatch(profile, job, profile?.currentGeo ?? null);
    return ok({ jobId: job.id, match });
  }

  const jobs = store.listJobs({ status: "open", limit: 500 });
  const ranked = rankJobs(profile, jobs, profile?.currentGeo ?? null);

  const mode = url.searchParams.get("mode") ?? "top";
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 8) || 8, 30);

  const decorate = ({ job, match }: (typeof ranked)[number]) => ({
    ...job,
    matchScore: match.score,
    matchSummary: match.summary,
    matchSource: match.source,
    missingSkills: match.missingSkills,
    matchedSkills: match.matchedSkills,
    distanceKm: match.distanceKm,
    saved: store.isJobSaved(user.id, job.id),
    applied: Boolean(store.findApplication(job.id, user.id)),
  });

  if (mode === "beyond") {
    const topIds = new Set(ranked.slice(0, limit).map((r) => r.job.id));
    const beyond = ranked
      .filter((r) => !topIds.has(r.job.id))
      .sort(
        (a, b) =>
          new Date(b.job.publishedAt ?? b.job.createdAt).getTime() -
          new Date(a.job.publishedAt ?? a.job.createdAt).getTime(),
      )
      .slice(0, limit)
      .map(decorate);
    return ok({ jobs: beyond, mode: "beyond", personalized: Boolean(profile) });
  }

  return ok({
    jobs: ranked.slice(0, limit).map(decorate),
    mode: "top",
    personalized: Boolean(profile),
    totalOpen: jobs.length,
  });
});
