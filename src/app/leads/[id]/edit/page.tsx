import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  LeadForm,
  type LeadStageOption,
  type TeamMemberOption,
} from "@/components/leads/lead-form";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit lead — NestFlow",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LeadRow = {
  id: string;
  type: "buyer" | "seller" | "relocation" | "other";
  full_name: string;
  email: string | null;
  phone: string | null;
  budget_min: number | null;
  budget_max: number | null;
  timeline: string | null;
  area_of_interest: string | null;
  source: string;
  stage_id: string | null;
  assigned_to: string | null;
};

type MemberRow = {
  id: string;
  full_name: string;
};

export default async function EditLeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireUserProfile(`/leads/${id}/edit`);

  if (!UUID_RE.test(id)) {
    notFound();
  }

  const [{ data: lead }, { data: stagesData }, { data: membersData }] =
    await Promise.all([
      supabase
        .from("leads")
        .select(
          "id, type, full_name, email, phone, budget_min, budget_max, timeline, area_of_interest, source, stage_id, assigned_to"
        )
        .eq("id", id)
        .maybeSingle<LeadRow>(),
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

  if (!lead) {
    notFound();
  }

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
      title={`Edit ${lead.full_name}`}
      subtitle="Update lead details, stage, or assignment."
      primaryAction={
        <Link
          href={`/leads/${lead.id}`}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Back to lead
        </Link>
      }
    >
      <LeadForm
        mode="edit"
        stages={stagesData ?? []}
        members={members}
        currentUserId={profile.id}
        currentUserRole={profile.role}
        initialData={{
          id: lead.id,
          type: lead.type,
          fullName: lead.full_name,
          email: lead.email,
          phone: lead.phone,
          budgetMin: lead.budget_min,
          budgetMax: lead.budget_max,
          timeline: lead.timeline,
          areaOfInterest: lead.area_of_interest,
          source: lead.source,
          stageId: lead.stage_id,
          assignedTo: lead.assigned_to,
        }}
      />
    </AppShell>
  );
}
