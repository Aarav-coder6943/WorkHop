import { ApiError, apiUser, created, enforceRateLimit, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { conversationCreateSchema } from "@/lib/validation";

/**
 * GET /api/conversations — mailbox for the signed-in user.
 * POST /api/conversations — open a thread from an application (either side).
 */
export const GET = handler(async () => {
  const user = await apiUser();
  const store = getStore();
  return ok({ conversations: store.listConversations(user.id) });
});

export const POST = handler(async (request) => {
  enforceRateLimit(request, "conversation-create", 20, 60_000);
  const user = await apiUser();
  const input = await readBody(request, conversationCreateSchema);
  const store = getStore();

  if (!input.applicationId) {
    throw new ApiError(400, "Start a conversation from an application");
  }

  const application = store.getApplication(input.applicationId);
  if (!application) throw new ApiError(404, "Application not found");

  const job = store.getJob(application.jobId);
  const company = job ? store.getCompany(job.companyId) : null;
  if (!job || !company) throw new ApiError(404, "Job not found");

  const isCandidate = application.candidateUserId === user.id && user.role === "candidate";
  const isEmployer =
    company.ownerUserId === user.id && user.role === "employer";
  if (!isCandidate && !isEmployer) throw new ApiError(404, "Application not found");

  const conversation = store.getOrCreateConversation({
    jobId: job.id,
    applicationId: application.id,
    candidateUserId: application.candidateUserId,
    employerUserId: company.ownerUserId,
  });

  if (input.body) {
    store.addMessage({
      conversationId: conversation.id,
      senderUserId: user.id,
      body: input.body,
    });
    const otherId = isCandidate ? company.ownerUserId : application.candidateUserId;
    store.createNotification({
      userId: otherId,
      type: "message",
      title: "New message",
      body: `Regarding ${job.title}`,
      link: `/messages/${conversation.id}`,
    });
  }

  return created({ conversation });
});
