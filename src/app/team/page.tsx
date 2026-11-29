import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  TeamMembersClient,
  type TeamMemberItem,
} from "@/components/team/team-members-client";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Team — NestFlow",
};

type ProfileRow = {
  id: string;
  full_name: string;
  role: "admin" | "agent";
  accepts_leads: boolean;
};

export default async function TeamPage() {
  const { supabase, profile } = await requireUserProfile("/team");

  if (profile.role !== "admin" || !profile.teamId) {
    redirect("/dashboard");
  }

  const { data: rows } = await supabase
    .from("profiles")
    .select("id, full_name, role, accepts_leads")
    .eq("team_id", profile.teamId)
    .order("created_at", { ascending: true })
    .returns<ProfileRow[]>();

  const admin = createAdminClient();
  const now = Date.now();

  const members: TeamMemberItem[] = await Promise.all(
    (rows ?? []).map(async (row) => {
      const { data: userRes } = await admin.auth.admin.getUserById(row.id);
      const authUser = userRes?.user as
        | { email?: string; banned_until?: string | null }
        | undefined;
      const isDeactivated = Boolean(
        authUser?.banned_until &&
          new Date(authUser.banned_until).getTime() > now,
      );

      return {
        id: row.id,
        fullName: row.full_name,
        email: authUser?.email ?? "",
        role: row.role,
        acceptsLeads: row.accepts_leads,
        isDeactivated,
      };
    }),
  );

  return (
    <AppShell
      activeNav="team"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={true}
      title="Team"
      subtitle="Manage team members, lead routing availability, and access."
    >
      <TeamMembersClient members={members} currentUserId={profile.id} />
    </AppShell>
  );
}
