import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import ProfileView from "./ProfileView";

export const metadata = { title: "Profile · WorkHop" };

export default async function ProfilePage() {
  const { shell, user } = await requireSession();
  if (user.role === "employer") redirect("/employer/profile");

  return (
    <AppShell active="profile" user={shell}>
      <ProfileView email={user.email} memberSince={user.createdAt} />
    </AppShell>
  );
}
