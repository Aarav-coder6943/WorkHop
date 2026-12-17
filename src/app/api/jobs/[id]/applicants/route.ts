import { apiRole, handler, ok } from "@/lib/api";
import { requireJobOwner } from "@/lib/authorization";
import { getStore } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/jobs/[id]/applicants — employer-only applicant list for one vacancy.
 * Candidates from other employers are never visible here.
 */
export const GET = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("employer");
  const job = requireJobOwner(id, user);
  const store = getStore();

  const applications = store.listApplicationsForJob(job.id).map((application) => {
    const session = store.getInterviewSessionByApplication(application.id);
    const report = session ? store.getInterviewReport(session.id) : null;
    return {
      ...application,
      events: store.listApplicationEvents(application.id),
      interview: session
        ? {
            sessionId: session.id,
            status: session.status,
            startedAt: session.startedAt,
            completedAt: session.completedAt,
            hasReport: Boolean(report),
            reportSummary: report?.summary ?? null,
            recommendation: report?.recommendation ?? null,
            evidenceCoverage: report?.evidenceCoverage ?? null,
            generatedBy: report?.generatedBy ?? null,
          }
        : null,
    };
  });

  return ok({ job, applications });
});
