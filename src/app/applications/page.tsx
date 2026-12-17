import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import ApplicationsView from "./ApplicationsView";

export const metadata = { title: "Applications · WorkHop" };

type Search = { searchParams: Promise<{ highlight?: string }> };

export default async function ApplicationsPage({ searchParams }: Search) {
  const { shell, user, profile } = await requireSession();
  if (user.role === "employer") redirect("/employer/applicants");

  const { highlight } = await searchParams;

  return (
    <AppShell active="applications" user={shell}>
      <ApplicationsView highlight={highlight ?? null} name={profile?.fullName ?? shell.name} />
    </AppShell>
  );
}
