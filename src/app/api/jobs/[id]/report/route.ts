import { ApiError, apiRole, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { jobReportSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/** POST /api/jobs/[id]/report — report a suspicious or abusive listing. */
export const POST = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("candidate");
  const input = await readBody(request, jobReportSchema);
  const store = getStore();

  const job = store.getJob(id);
  if (!job) throw new ApiError(404, "Job not found");

  const report = store.createJobReport({
    jobId: job.id,
    reporterUserId: user.id,
    reason: input.reason,
    details: input.details,
  });

  return ok({ reported: true, report: { id: report.id, status: report.status } });
});
