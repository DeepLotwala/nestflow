import type { Metadata } from "next";
import {
  DashboardShell,
  type DateRangeKey,
  type SourceMetric,
  type StageMetric,
} from "@/components/dashboard/dashboard-shell";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard — NestFlow",
};

type DashboardPageProps = {
  searchParams: Promise<{ range?: string }>;
};

type SummaryRow = {
  total_leads: number;
  contacted_leads: number;
  avg_first_response_seconds: number | null;
};

type SourceRow = {
  source: string;
  lead_count: number;
};

type StageRow = {
  stage_id: string;
  stage_name: string;
  stage_position: number;
  lead_count: number;
};

function parseRange(raw: string | undefined): DateRangeKey {
  if (raw === "7d" || raw === "30d" || raw === "all") return raw;
  return "30d";
}

function getSinceIso(range: DateRangeKey): string | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : 30;
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const { supabase, profile } = await requireUserProfile("/dashboard");
  const params = await searchParams;
  const range = parseRange(params.range);
  const sinceIso = getSinceIso(range);

  const [{ data: summaryData }, { data: sourceData }, { data: stageData }] =
    await Promise.all([
      supabase.rpc("dashboard_summary", { p_since: sinceIso }),
      supabase.rpc("dashboard_leads_by_source", { p_since: sinceIso }),
      supabase.rpc("dashboard_stage_counts", { p_since: sinceIso }),
    ]);

  const summaryRows = (
    Array.isArray(summaryData) ? summaryData : []
  ) as SummaryRow[];
  const sourceRows = (
    Array.isArray(sourceData) ? sourceData : []
  ) as SourceRow[];
  const stageRows = (
    Array.isArray(stageData) ? stageData : []
  ) as StageRow[];

  const summary = summaryRows[0];
  const bySource: SourceMetric[] = sourceRows.map((r) => ({
    source: r.source,
    leadCount: Number(r.lead_count),
  }));
  const byStage: StageMetric[] = stageRows.map((r) => ({
    stageId: r.stage_id,
    stageName: r.stage_name,
    position: r.stage_position,
    leadCount: Number(r.lead_count),
  }));

  return (
    <DashboardShell
      fullName={profile.fullName}
      email={profile.email}
      role={profile.role}
      teamName={profile.teamName}
      range={range}
      totalLeads={Number(summary?.total_leads ?? 0)}
      contactedLeads={Number(summary?.contacted_leads ?? 0)}
      avgResponseSeconds={summary?.avg_first_response_seconds ?? null}
      bySource={bySource}
      byStage={byStage}
    />
  );
}
