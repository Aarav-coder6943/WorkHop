import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/AuthShell";
import { getSessionUser } from "@/lib/auth";
import { safeNext } from "@/lib/nav";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · WorkHop" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [params, user] = await Promise.all([searchParams, getSessionUser()]);
  if (user) redirect(safeNext(params.next));

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to pick up where you left off on the map."
      footer={
        <>
          New to WorkHop?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={safeNext(params.next)} />
    </AuthShell>
  );
}
