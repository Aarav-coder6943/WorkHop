import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { requireSession } from "@/lib/auth";

import InterviewView from "./InterviewView";

export const metadata = { title: "AI preliminary interview · WorkHop" };

type Params = { params: Promise<{ id: string }> };

export default async function InterviewPage({ params }: Params) {
  const { id } = await params;
  const { shell, user } = await requireSession();
  if (user.role !== "candidate") redirect("/map");

  return (
    <AppShell active="applications" user={shell} title="AI preliminary interview">
      <InterviewView id={id} />
    </AppShell>
  );
}
