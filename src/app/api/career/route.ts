import { apiRole, created, enforceRateLimit, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { rankJobs } from "@/lib/matching";
import { suggestCareerTasks } from "@/lib/career";

/** GET /api/career — saved tasks plus fresh (unsaved) suggestions. */
export const GET = handler(async () => {
  const user = await apiRole("candidate");
  const store = getStore();
  const profile = store.getCandidateProfile(user.id);
  const tasks = store.listCareerTasks(user.id);

  const jobs = store.listJobs({ status: "open", limit: 200 });
  const ranked = rankJobs(profile, jobs, profile?.currentGeo ?? null);
  const suggestions = suggestCareerTasks(profile, ranked, tasks);

  const progress = {
    total: tasks.length,
    completed: tasks.filter((t) => t.status === "completed").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
  };

  return ok({ tasks, suggestions, progress, profileComplete: profile?.onboardingComplete ?? false });
});

/** POST /api/career — persist the current suggestions as tasks. */
export const POST = handler(async (request) => {
  enforceRateLimit(request, "career-generate", 10, 60_000);
  const user = await apiRole("candidate");
  const store = getStore();
  const profile = store.getCandidateProfile(user.id);

  const jobs = store.listJobs({ status: "open", limit: 200 });
  const ranked = rankJobs(profile, jobs, profile?.currentGeo ?? null);
  const existing = store.listCareerTasks(user.id);
  const suggestions = suggestCareerTasks(profile, ranked, existing);

  let createdCount = 0;
  for (const suggestion of suggestions) {
    if (store.findCareerTask(user.id, suggestion.skill, suggestion.targetRole)) continue;
    store.createCareerTask({
      userId: user.id,
      skill: suggestion.skill,
      targetRole: suggestion.targetRole,
      activity: suggestion.activity,
      rationale: suggestion.rationale,
    });
    createdCount += 1;
  }

  return created({
    created: createdCount,
    tasks: store.listCareerTasks(user.id),
  });
});
