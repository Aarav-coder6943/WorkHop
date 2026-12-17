import { ApiError, apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { generateInterviewReport, reportToStored } from "@/lib/interview";
import { requireSessionAccess } from "@/lib/interview-access";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/interviews/[id]/complete — finish the interview and produce a
 * structured report with evidence and clarification areas.
 * The report is advisory; employers must review the quoted evidence.
 */
export const POST = handler(async (_request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("candidate");
  const session = requireSessionAccess(id, user);
  const store = getStore();

  const job = store.getJob(session.jobId);
  if (!job) throw new ApiError(404, "Job not found");

  const questions = store.listInterviewQuestions(session.id);
  const answers = store.getInterviewAnswers(session.id);
  const answerByQuestion = new Map(answers.map((a) => [a.questionId, a.answer]));
  const pairs = questions.map((question) => ({
    question,
    answer: answerByQuestion.get(question.id) ?? "",
  }));

  const answeredCount = pairs.filter((p) => p.answer.trim().length >= 10).length;
  if (answeredCount === 0) {
    throw new ApiError(400, "Answer at least one question before completing the interview");
  }

  const { report, source, note } = await generateInterviewReport(job, pairs);
  store.saveInterviewReport(reportToStored(session.id, report, source));
  const completed = store.updateInterviewSession(session.id, {
    status: "completed",
    completedAt: new Date().toISOString(),
    currentQuestion: questions.length,
  });

  const application = store.getApplication(session.applicationId);
  if (application && application.status === "interview_invited") {
    store.updateApplication(application.id, { status: "interview_completed" });
    store.addApplicationEvent({
      applicationId: application.id,
      fromStatus: "interview_invited",
      toStatus: "interview_completed",
      actorUserId: user.id,
      note: "AI preliminary interview completed",
    });
  }

  const company = store.getCompany(job.companyId);
  if (company) {
    const profile = store.getCandidateProfile(session.candidateUserId);
    store.createNotification({
      userId: company.ownerUserId,
      type: "interview_completed",
      title: "Interview completed",
      body: `${profile?.fullName ?? "A candidate"} completed the preliminary interview for ${job.title}.`,
      link: `/employer/applicants?job=${job.id}`,
    });
  }

  const stored = store.getInterviewReport(session.id);
  return ok({
    session: completed,
    report: stored,
    source,
    note: note ?? null,
    advisory: true,
  });
});
