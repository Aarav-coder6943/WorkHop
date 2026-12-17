import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import ApplicationDetailView from "./ApplicationDetailView";

export const metadata = { title: "Application · WorkHop" };

type Params = { params: Promise<{ id: string }> };

export default async function ApplicationPage({ params }: Params) {
  const { id } = await params;
  const { shell, user } = await requireSession();

  return (
    <AppShell active={user.role === "employer" ? "vacancies" : "applications"} user={shell}>
      <ApplicationDetailView applicationId={id} role={user.role} />
    </AppShell>
  );
}
