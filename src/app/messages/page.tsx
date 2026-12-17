import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import MessagesView from "./MessagesView";

export const metadata = { title: "Messages · WorkHop" };

export default async function MessagesPage() {
  const { shell } = await requireSession();

  return (
    <AppShell active="messages" user={shell}>
      <MessagesView />
    </AppShell>
  );
}
