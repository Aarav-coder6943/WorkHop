import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import EmployerProfileView from "./EmployerProfileView";

export const metadata = { title: "Company profile · WorkHop" };

export default async function EmployerProfilePage() {
  const { shell, user } = await requireSession();
  if (user.role !== "employer") redirect("/profile");

  return (
    <AppShell active="employer-profile" user={shell}>
      <EmployerProfileView email={user.email} memberSince={user.createdAt} />
    </AppShell>
  );
}
