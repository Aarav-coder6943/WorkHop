import { apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";

/**
 * GET /api/employer/jobs — the signed-in employer's own vacancies (any status)
 * with applicant counts, so the dashboard can show real pipeline numbers.
 * Employers only ever see vacancies from companies they own; the demo employer
 * owns the whole sample set, so their dashboard shows every sample pipeline.
 */
export const GET = handler(async () => {
  const user = await apiRole("employer");
  const store = getStore();
  const companies = store.listCompaniesByOwner(user.id);
  const jobs = companies.flatMap((company) => store.listCompanyJobs(company.id));

  const activeStatuses = new Set([
    "submitted",
    "under_review",
    "interview_invited",
    "interview_completed",
    "shortlisted",
  ]);

  const vacancies = jobs.map((job) => {
    const applications = store.listApplicationsForJob(job.id);
    return {
      ...job,
      applicants: applications.length,
      active: applications.filter((application) => activeStatuses.has(application.status)).length,
      interviews: applications.filter((application) => application.status.startsWith("interview"))
        .length,
      offers: applications.filter((application) => application.status === "offer_made").length,
    };
  });

  // The response keeps a primary `company` for the dashboard header; `companies`
  // carries the full ownership set for multi-company (sample) employers.
  return ok({ jobs: vacancies, company: companies[0] ?? null, companies });
});
