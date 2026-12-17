import { apiUser, handler, ok } from "@/lib/api";
import { requireConversationAccess } from "@/lib/authorization";
import { getStore } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

/** GET /api/conversations/[id] — thread contents (participants only). */
export const GET = handler(async (_request, { params }: Params) => {
  const { id } = await params;
  const user = await apiUser();
  const conversation = requireConversationAccess(id, user);
  const store = getStore();

  store.markConversationRead(conversation.id, user.id);

  const otherId =
    conversation.candidateUserId === user.id
      ? conversation.employerUserId
      : conversation.candidateUserId;
  const otherProfile = store.getCandidateProfile(otherId);
  const otherEmployer = store.getEmployerProfile(otherId);

  return ok({
    conversation,
    messages: store.listMessages(conversation.id),
    other: {
      id: otherId,
      name: otherProfile?.fullName || otherEmployer?.fullName || "WorkHop user",
      role: otherProfile ? "candidate" : "employer",
    },
    job: conversation.jobId ? store.getJob(conversation.jobId) : null,
  });
});
