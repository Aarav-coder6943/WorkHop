import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import ThreadView from "./ThreadView";

export const metadata = { title: "Conversation · WorkHop" };

type Params = { params: Promise<{ id: string }> };

export default async function ThreadPage({ params }: Params) {
  const { id } = await params;
  const { shell, user } = await requireSession();

  return (
    <AppShell active="messages" user={shell} title="Conversation">
      <ThreadView conversationId={id} userId={user.id} />
    </AppShell>
  );
}
