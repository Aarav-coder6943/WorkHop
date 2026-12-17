import { apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { scoreJob } from "@/lib/matching";

/** GET /api/saved — saved jobs for the signed-in candidate. */
export const GET = handler(async () => {
  const user = await apiRole("candidate");
  const store = getStore();
  const profile = store.getCandidateProfile(user.id);

  const ids = store.listSavedJobIds(user.id);
  const jobs = ids
    .map((id) => store.getJob(id))
    .filter((job): job is NonNullable<typeof job> => job !== null && job.status !== "draft")
    .map((job) => {
      const match = scoreJob(profile, job, profile?.currentGeo ?? null);
      const company = store.getCompany(job.companyId);
      return {
        ...job,
        companyName: company?.name ?? "Employer",
        companySample: company?.isSample ?? false,
        matchScore: profile ? match.score : null,
        savedAt: null as string | null,
      };
    });

  return ok({ jobs, profileComplete: profile?.onboardingComplete ?? false });
});
