import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ActivityForm } from "@/components/leads/activity-form";
import {
  LeadListingsPanel,
  type LinkedListingItem,
} from "@/components/leads/lead-listings-panel";
import {
  LeadTasksPanel,
  type LeadTaskItem,
} from "@/components/leads/lead-tasks-panel";
import {
  SendEmailPanel,
  type LeadEmailTemplateOption,
} from "@/components/leads/send-email-panel";
import { isDemoMode } from "@/lib/demo";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lead details — NestFlow",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LeadDetailRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  type: string;
  source: string;
  budget_min: number | null;
  budget_max: number | null;
  timeline: string | null;
  area_of_interest: string | null;
  consent_contact: boolean;
  first_contacted_at: string | null;
  created_at: string;
  pipeline_stages: { name: string } | { name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
  activities: ActivityRow[] | null;
  tasks: RawTaskRow[] | null;
  lead_listings: RawLinkedRow[] | null;
};

type ActivityRow = {
  id: string;
  type: string;
  body: string | null;
  created_at: string;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

type RawTaskRow = {
  id: string;
  title: string;
  due_at: string | null;
  completed_at: string | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

type RawLinkedRow = {
  listing_id: string;
};

function pickRelation<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function formatBudget(min: number | null, max: number | null): string {
  const fmt = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  if (min !== null && max !== null) {
    return `${fmt.format(min)} – ${fmt.format(max)}`;
  }
  if (min !== null) return `From ${fmt.format(min)}`;
  if (max !== null) return `Up to ${fmt.format(max)}`;
  return "—";
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatResponseTime(
  createdAt: string,
  firstContactedAt: string | null
): string {
  if (!firstContactedAt) return "Not contacted yet";
  const diffMs = Math.max(
    0,
    new Date(firstContactedAt).getTime() - new Date(createdAt).getTime()
  );
  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) {
    const seconds = Math.round(diffMs / 1000);
    return `${seconds}s`;
  }
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function formatActivityType(type: string): string {
  return type.replace(/_/g, " ");
}

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireUserProfile(`/leads/${id}`);

  if (!UUID_RE.test(id)) {
    notFound();
  }

  const [
    { data: lead },
    { data: allListings },
    { data: emailTemplates },
    { data: optOutRow },
  ] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "id, full_name, email, phone, type, source, budget_min, budget_max, timeline, area_of_interest, consent_contact, first_contacted_at, created_at, pipeline_stages(name), profiles(full_name), activities(id, type, body, created_at, profiles(full_name)), tasks(id, title, due_at, completed_at, profiles(full_name)), lead_listings(listing_id)"
      )
      .eq("id", id)
      .maybeSingle<LeadDetailRow>(),
    supabase
      .from("listings")
      .select("id, address, city, price, status")
      .order("created_at", { ascending: false })
      .returns<LinkedListingItem[]>(),
    supabase
      .from("email_templates")
      .select("id, name, subject, body")
      .order("created_at", { ascending: false })
      .returns<LeadEmailTemplateOption[]>(),
    supabase
      .from("leads")
      .select("email_opt_out")
      .eq("id", id)
      .maybeSingle<{ email_opt_out: boolean }>(),
  ]);

  if (!lead) {
    notFound();
  }

  const stageName = pickRelation(lead.pipeline_stages)?.name ?? null;
  const ownerName = pickRelation(lead.profiles)?.full_name ?? "Unassigned";
  const activities = [...(lead.activities ?? [])].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const tasks: LeadTaskItem[] = [...(lead.tasks ?? [])]
    .sort((a, b) => {
      if (!a.due_at && !b.due_at) return 0;
      if (!a.due_at) return 1;
      if (!b.due_at) return -1;
      return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
    })
    .map((t) => ({
      id: t.id,
      title: t.title,
      dueAt: t.due_at,
      completedAt: t.completed_at,
      assignedToName: pickRelation(t.profiles)?.full_name ?? null,
    }));
  const linkedIds = new Set(
    (lead.lead_listings ?? []).map((r) => r.listing_id)
  );
  const teamListings = allListings ?? [];
  const linkedListings = teamListings.filter((l) => linkedIds.has(l.id));
  const availableListings = teamListings.filter((l) => !linkedIds.has(l.id));

  return (
    <AppShell
      activeNav="leads"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      title={lead.full_name}
      subtitle={`${lead.type} lead · Source: ${lead.source}`}
      primaryAction={
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/leads/${lead.id}/edit`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Edit lead
          </Link>
          <Link
            href="/leads"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Back to leads
          </Link>
        </div>
      }
    >
      <section
        aria-labelledby="lead-details-heading"
        className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="lead-details-heading"
            className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
          >
            Lead summary
          </h2>
          <span
            className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-medium ${
              stageName
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
            }`}
          >
            {stageName ?? "Unstaged"}
          </span>
        </div>

        <dl className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Email
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {lead.email ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Phone
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {lead.phone ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Budget
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {formatBudget(lead.budget_min, lead.budget_max)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Area of interest
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {lead.area_of_interest ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Timeline
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {lead.timeline ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Owner
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">{ownerName}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              First response time
            </dt>
            <dd className="mt-1 text-base text-[var(--ink)]">
              {formatResponseTime(lead.created_at, lead.first_contacted_at)}
            </dd>
          </div>
        </dl>
      </section>

      <LeadListingsPanel
        leadId={lead.id}
        linkedListings={linkedListings}
        availableListings={availableListings}
      />

      <LeadTasksPanel leadId={lead.id} tasks={tasks} />

      <SendEmailPanel
        leadId={lead.id}
        leadName={lead.full_name}
        leadEmail={lead.email}
        areaOfInterest={lead.area_of_interest}
        consentContact={lead.consent_contact}
        emailOptOut={optOutRow?.email_opt_out ?? false}
        agentName={profile.fullName}
        demoMode={isDemoMode()}
        templates={emailTemplates ?? []}
      />

      <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
        <div className="lg:col-span-2">
          <ActivityForm leadId={lead.id} />
        </div>

        <section
          aria-labelledby="activity-timeline-heading"
          className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)] lg:col-span-3"
        >
          <h2
            id="activity-timeline-heading"
            className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
          >
            Activity timeline
          </h2>

          {activities.length === 0 ? (
            <div className="mt-4 rounded-[10px] border border-dashed border-[var(--hairline)] p-6 text-center">
              <p className="text-base font-medium text-[var(--ink)]">
                No activity yet
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Add a note, log a call or email, or move this lead in the
                pipeline to start the timeline.
              </p>
            </div>
          ) : (
            <ol className="mt-4 divide-y divide-[var(--hairline)]">
              {activities.map((activity) => {
                const author =
                  pickRelation(activity.profiles)?.full_name ?? "System";
                const isStatus = activity.type === "status_change";
                return (
                  <li key={activity.id} className="space-y-2 py-4 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          isStatus
                            ? "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                            : "bg-[var(--accent-soft)] text-[var(--accent)]"
                        }`}
                      >
                        {formatActivityType(activity.type)}
                      </span>
                      <span className="text-xs text-[var(--muted)]">
                        {author} · {formatDateTime(activity.created_at)}
                      </span>
                    </div>
                    {activity.body && (
                      <p className="text-base text-[var(--ink)]">
                        {activity.body}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </AppShell>
  );
}
