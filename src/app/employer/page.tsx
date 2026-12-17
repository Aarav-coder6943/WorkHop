import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import VacanciesView from "./VacanciesView";

export const metadata = { title: "Vacancies · WorkHop" };

export default async function EmployerPage() {
  const { shell, user } = await requireSession();
  if (user.role !== "employer") redirect("/applications");

  return (
    <AppShell active="vacancies" user={shell}>
      <VacanciesView />
    </AppShell>
  );
}
