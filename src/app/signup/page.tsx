import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create account — NestFlow",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your team"
      subtitle="Set up a NestFlow workspace for your real estate team."
    >
      <SignupForm />
    </AuthShell>
  );
}
