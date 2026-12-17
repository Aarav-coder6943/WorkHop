import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import JobForm from "@/components/JobForm";
import { requireSession } from "@/lib/auth";

export const metadata = { title: "Edit vacancy · WorkHop" };

type Params = { params: Promise<{ id: string }> };

export default async function EditJobPage({ params }: Params) {
  const { id } = await params;
  const { shell, user } = await requireSession();
  if (user.role !== "employer") redirect("/map");

  return (
    <AppShell active="vacancies" user={shell} title="Edit vacancy">
      <JobForm jobId={id} />
    </AppShell>
  );
}
