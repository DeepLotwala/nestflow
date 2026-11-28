import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in — NestFlow",
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : undefined;

  return (
    <AuthShell
      title="Sign in to NestFlow"
      subtitle="Access your team pipeline, leads, and follow-up tasks."
    >
      <LoginForm
        nextPath={nextPath}
        callbackError={params.error === "auth_callback_failed"}
      />
    </AuthShell>
  );
}
