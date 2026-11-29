import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import {
  PipelineView,
  type PipelineLead,
  type PipelineStage,
} from "@/components/pipeline/pipeline-view";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pipeline — NestFlow",
};

type RawPipelineLead = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  type: string;
  source: string;
  budget_min: number | null;
  budget_max: number | null;
  area_of_interest: string | null;
  stage_id: string | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

function pickRelation<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function PipelinePage() {
  const { supabase, profile } = await requireUserProfile("/pipeline");

  const [{ data: stagesData }, { data: leadsData }] = await Promise.all([
    supabase
      .from("pipeline_stages")
      .select("id, name, position")
      .order("position", { ascending: true })
      .returns<PipelineStage[]>(),
    supabase
      .from("leads")
      .select(
        "id, full_name, email, phone, type, source, budget_min, budget_max, area_of_interest, stage_id, profiles(full_name)"
      )
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<RawPipelineLead[]>(),
  ]);

  const stages = stagesData ?? [];
  const leads: PipelineLead[] = (leadsData ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    type: row.type,
    source: row.source,
    budgetMin: row.budget_min,
    budgetMax: row.budget_max,
    areaOfInterest: row.area_of_interest,
    stageId: row.stage_id,
    assignedToName: pickRelation(row.profiles)?.full_name ?? null,
  }));

  return (
    <AppShell
      activeNav="pipeline"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={profile.role === "admin"}
      title="Pipeline"
      subtitle="Move leads through each stage using the board or list view."
      primaryAction={
        <Link
          href="/leads"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          View all leads
        </Link>
      }
    >
      <PipelineView stages={stages} initialLeads={leads} />
    </AppShell>
  );
}
