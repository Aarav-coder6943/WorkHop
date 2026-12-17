import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import JobDetailView from "./JobDetailView";

export const metadata = { title: "Vacancy · WorkHop" };

type Params = { params: Promise<{ id: string }> };

export default async function JobPage({ params }: Params) {
  const { id } = await params;
  const { shell } = await requireSession();

  return (
    <AppShell active="map" user={shell}>
      <JobDetailView jobId={id} />
    </AppShell>
  );
}
