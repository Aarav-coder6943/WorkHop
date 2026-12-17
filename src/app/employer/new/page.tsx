import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import JobForm from "@/components/JobForm";
import { requireSession } from "@/lib/auth";

export const metadata = { title: "Post a job · WorkHop" };

export default async function NewJobPage() {
  const { shell, user } = await requireSession();
  if (user.role !== "employer") redirect("/map");

  return (
    <AppShell active="vacancies" user={shell} title="Post a job">
      <JobForm />
    </AppShell>
  );
}
