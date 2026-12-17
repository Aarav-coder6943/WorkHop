import { apiUser, created, enforceRateLimit, handler, readBody } from "@/lib/api";
import { requireConversationAccess } from "@/lib/authorization";
import { getStore } from "@/lib/db";
import { messageSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/** POST /api/conversations/[id]/messages — send a message in the thread. */
export const POST = handler(async (request, { params }: Params) => {
  const { id } = await params;
  enforceRateLimit(request, "message", 30, 60_000);
  const user = await apiUser();
  const conversation = requireConversationAccess(id, user);
  const input = await readBody(request, messageSchema);
  const store = getStore();

  const message = store.addMessage({
    conversationId: conversation.id,
    senderUserId: user.id,
    body: input.body,
  });

  const otherId =
    conversation.candidateUserId === user.id
      ? conversation.employerUserId
      : conversation.candidateUserId;
  const job = conversation.jobId ? store.getJob(conversation.jobId) : null;
  store.createNotification({
    userId: otherId,
    type: "message",
    title: "New message",
    body: job ? `Re: ${job.title}` : "You have a new message",
    link: `/messages/${conversation.id}`,
  });

  return created({ message });
});
