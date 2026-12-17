import { ApiError, apiRole, handler, ok, readBody } from "@/lib/api";
import { COMPLETION_EVIDENCE_MIN_LENGTH } from "@/lib/career";
import { getStore } from "@/lib/db";
import { careerUpdateSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/career/[id] — progress a development task.
 * Completing a task requires concrete evidence: a skill is never claimed as
 * mastered without the candidate describing what they actually did.
 */
export const PATCH = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("candidate");
  const input = await readBody(request, careerUpdateSchema);
  const store = getStore();

  const task = store.listCareerTasks(user.id).find((t) => t.id === id);
  if (!task) throw new ApiError(404, "Task not found");

  if (input.status === "completed") {
    const evidence = (input.evidence ?? task.evidence).trim();
    if (evidence.length < COMPLETION_EVIDENCE_MIN_LENGTH) {
      throw new ApiError(
        400,
        `Describe the evidence for completing "${task.skill}" (at least ${COMPLETION_EVIDENCE_MIN_LENGTH} characters).`,
      );
    }
    const next = store.updateCareerTask(task.id, { status: "completed", evidence });
    return ok({ task: next });
  }

  const next = store.updateCareerTask(task.id, {
    status: input.status,
    evidence: input.evidence,
  });
  return ok({ task: next });
});
