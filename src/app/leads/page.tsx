import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import {
  LeadsFilters,
  type StageOption,
} from "@/components/leads/leads-filters";
import { LeadsTable, type LeadListItem } from "@/components/leads/leads-table";
import { LeadsCsvPanel } from "@/components/leads/leads-csv-panel";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leads — NestFlow",
};

type LeadsPageProps = {
  searchParams: Promise<{ q?: string; stage?: string; source?: string }>;
};

type RawLeadRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  type: string;
  source: string;
  budget_min: number | null;
  budget_max: number | null;
  area_of_interest: string | null;
  created_at: string;
  pipeline_stages: { name: string } | { name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

const DEFAULT_SOURCES = [
  "website",
  "referral",
  "open_house",
  "social",
  "other",
];
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pickRelation<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function LeadsPage({ searchParams }: LeadsPageProps) {
  const { supabase, profile } = await requireUserProfile("/leads");
  const params = await searchParams;

  const rawQuery = params.q?.trim() ?? "";
  const stageFilter =
    params.stage && UUID_RE.test(params.stage) ? params.stage : "";
  const sourceFilter = params.source?.trim() ?? "";

  const { data: stagesData } = await supabase
    .from("pipeline_stages")
    .select("id, name")
    .order("position", { ascending: true })
    .returns<StageOption[]>();

  const stages = stagesData ?? [];

  let leadsQuery = supabase
    .from("leads")
    .select(
      "id, full_name, email, phone, type, source, budget_min, budget_max, area_of_interest, created_at, pipeline_stages(name), profiles(full_name)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (rawQuery) {
    // Strip PostgREST filter delimiters so user input cannot alter the .or() expression.
    const safeQuery = rawQuery.replace(/[,()]/g, " ").trim();
    if (safeQuery) {
      leadsQuery = leadsQuery.or(
        `full_name.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%,area_of_interest.ilike.%${safeQuery}%`
      );
    }
  }

  if (stageFilter) {
    leadsQuery = leadsQuery.eq("stage_id", stageFilter);
  }

  if (sourceFilter) {
    leadsQuery = leadsQuery.eq("source", sourceFilter);
  }

  const { data: leadsData } = await leadsQuery.returns<RawLeadRow[]>();

  const leads: LeadListItem[] = (leadsData ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    type: row.type,
    source: row.source,
    budgetMin: row.budget_min,
    budgetMax: row.budget_max,
    areaOfInterest: row.area_of_interest,
    stageName: pickRelation(row.pipeline_stages)?.name ?? null,
    assignedToName: pickRelation(row.profiles)?.full_name ?? null,
    createdAt: row.created_at,
  }));

  const sources = Array.from(
    new Set([...DEFAULT_SOURCES, ...leads.map((l) => l.source)])
  );
  const hasFilters = Boolean(rawQuery || stageFilter || sourceFilter);

  return (
    <AppShell
      activeNav="leads"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={profile.role === "admin"}
      title="Leads"
      subtitle="Search and filter leads across your pipeline."
      primaryAction={
        <Link
          href="/leads/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          New lead
        </Link>
      }
    >
      <LeadsCsvPanel isAdmin={profile.role === "admin"} />
      <LeadsFilters
        initialQuery={rawQuery}
        initialStage={stageFilter}
        initialSource={sourceFilter}
        stages={stages}
        sources={sources}
      />
      <LeadsTable leads={leads} hasFilters={hasFilters} />
    </AppShell>
  );
}
