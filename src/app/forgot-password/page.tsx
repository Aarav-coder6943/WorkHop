import { AuthShell } from "@/components/AuthShell";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata = { title: "Forgot password · WorkHop" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Recover your account"
      subtitle="Enter your email and we’ll generate a recovery link."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
