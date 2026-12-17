import { ApiError, apiRole, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { interviewAnswerSchema } from "@/lib/validation";
import { requireSessionAccess } from "@/lib/interview-access";

type Params = { params: Promise<{ id: string }> };

/** POST /api/interviews/[id]/answers — save an answer and advance progress. */
export const POST = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("candidate");
  const session = requireSessionAccess(id, user);
  if (session.status === "completed") {
    throw new ApiError(409, "This interview is already complete");
  }

  const input = await readBody(request, interviewAnswerSchema);
  const store = getStore();
  const questions = store.listInterviewQuestions(session.id);
  const question = questions.find((q) => q.id === input.questionId);
  if (!question) throw new ApiError(404, "Question not found");

  store.saveInterviewAnswer(question.id, input.answer);
  const nextIndex = Math.min(question.orderIndex + 1, questions.length);
  const updated = store.updateInterviewSession(session.id, {
    currentQuestion: Math.max(session.currentQuestion, nextIndex),
  });

  return ok({ session: updated, saved: true });
});
