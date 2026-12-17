import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import CareerView from "./CareerView";

export const metadata = { title: "Career · WorkHop" };

export default async function CareerPage() {
  const { shell } = await requireSession();

  return (
    <AppShell active="career" user={shell}>
      <CareerView />
    </AppShell>
  );
}
