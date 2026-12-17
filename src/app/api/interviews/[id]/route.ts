import { apiUser, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { requireSessionAccess } from "@/lib/interview-access";

type Params = { params: Promise<{ id: string }> };

/** GET /api/interviews/[id] — session, questions, answers and report. */
export const GET = handler(async (_request, { params }: Params) => {
  const { id } = await params;
  const user = await apiUser();
  const session = requireSessionAccess(id, user);
  const store = getStore();

  return ok({
    session,
    job: store.getJob(session.jobId),
    questions: store.listInterviewQuestions(session.id),
    answers: store.getInterviewAnswers(session.id),
    report: store.getInterviewReport(session.id),
  });
});
