import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/AuthShell";
import { getSessionUser } from "@/lib/auth";
import { safeNext } from "@/lib/nav";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Create account · WorkHop" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [params, user] = await Promise.all([searchParams, getSessionUser()]);
  if (user) redirect(safeNext(params.next));

  return (
    <AuthShell
      title="Create your account"
      subtitle="Two short steps, then straight to the map."
      footer={
        <>
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={safeNext(params.next)} />
    </AuthShell>
  );
}
