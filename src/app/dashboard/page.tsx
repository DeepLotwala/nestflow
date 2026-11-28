import type { Metadata } from "next";
import { requireUserProfile } from "@/lib/supabase/profile";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard — NestFlow",
};

export default async function DashboardPage() {
  const { profile } = await requireUserProfile("/dashboard");

  return (
    <DashboardShell
      fullName={profile.fullName}
      email={profile.email}
      role={profile.role}
      teamName={profile.teamName}
    />
  );
}
