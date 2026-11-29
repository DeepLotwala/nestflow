import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings — NestFlow",
};

export default async function SettingsPage() {
  const { profile } = await requireUserProfile("/settings");

  return (
    <AppShell
      activeNav="settings"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={profile.role === "admin"}
      title="Settings"
      subtitle="Manage your account security and password."
    >
      <ChangePasswordForm />
    </AppShell>
  );
}
