import { ApiError, apiRole, handler, ok } from "@/lib/api";
import { getStore } from "@/lib/db";
import { saveJobSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/** POST /api/jobs/[id]/save — toggle a saved job for the signed-in candidate. */
export const POST = handler(async (request, { params }: Params) => {
  const { id } = await params;
  const user = await apiRole("candidate");
  const store = getStore();

  const job = store.getJob(id);
  if (!job) throw new ApiError(404, "Job not found");

  let saved: boolean;
  const raw = await request.text();
  if (!raw) {
    saved = !store.isJobSaved(user.id, job.id);
  } else {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new ApiError(400, "Request body must be valid JSON");
    }
    const result = saveJobSchema.safeParse(parsed);
    if (!result.success) throw new ApiError(400, "Invalid request");
    saved = result.data.saved;
  }

  if (saved) store.saveJob(user.id, job.id);
  else store.unsaveJob(user.id, job.id);

  return ok({ saved });
});
