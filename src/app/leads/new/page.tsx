import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import {
  LeadForm,
  type LeadStageOption,
  type TeamMemberOption,
} from "@/components/leads/lead-form";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New lead — NestFlow",
};

type MemberRow = {
  id: string;
  full_name: string;
};

export default async function NewLeadPage() {
  const { supabase, profile } = await requireUserProfile("/leads/new");

  const [{ data: stagesData }, { data: membersData }] = await Promise.all([
    supabase
      .from("pipeline_stages")
      .select("id, name")
      .order("position", { ascending: true })
      .returns<LeadStageOption[]>(),
    supabase
      .from("profiles")
      .select("id, full_name")
      .order("full_name", { ascending: true })
      .returns<MemberRow[]>(),
  ]);

  const members: TeamMemberOption[] = (membersData ?? []).map((m) => ({
    id: m.id,
    fullName: m.full_name,
  }));

  return (
    <AppShell
      activeNav="leads"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      title="New lead"
      subtitle="Add a lead to your team's pipeline."
      primaryAction={
        <Link
          href="/leads"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Back to leads
        </Link>
      }
    >
      <LeadForm
        mode="create"
        stages={stagesData ?? []}
        members={members}
        currentUserId={profile.id}
        currentUserRole={profile.role}
      />
    </AppShell>
  );
}
