import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import SavedView from "./SavedView";

export const metadata = { title: "Saved · WorkHop" };

export default async function SavedPage() {
  const { shell } = await requireSession();

  return (
    <AppShell active="saved" user={shell}>
      <SavedView />
    </AppShell>
  );
}
