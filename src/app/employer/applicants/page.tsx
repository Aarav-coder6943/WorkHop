import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import ApplicantsView from "./ApplicantsView";

export const metadata = { title: "Applicants · WorkHop" };

type Search = { searchParams: Promise<{ job?: string }> };

export default async function ApplicantsPage({ searchParams }: Search) {
  const { shell, user } = await requireSession();
  if (user.role !== "employer") redirect("/applications");

  const { job } = await searchParams;

  return (
    <AppShell active="vacancies" user={shell} title="Applicants">
      <ApplicantsView jobId={job ?? null} />
    </AppShell>
  );
}
