import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";

export type DateRangeKey = "7d" | "30d" | "all";

export type SourceMetric = {
  source: string;
  leadCount: number;
};

export type StageMetric = {
  stageId: string;
  stageName: string;
  position: number;
  leadCount: number;
};

type DashboardShellProps = {
  fullName: string;
  email: string;
  role: "admin" | "agent" | null;
  teamName: string | null;
  range: DateRangeKey;
  totalLeads: number;
  contactedLeads: number;
  avgResponseSeconds: number | null;
  bySource: SourceMetric[];
  byStage: StageMetric[];
};

function formatAvgResponse(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) {
    return "No contacted leads";
  }
  const totalSeconds = Math.max(0, Math.round(seconds));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

const RANGE_OPTIONS: Array<{ key: DateRangeKey; label: string }> = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "all", label: "All time" },
];

export function DashboardShell({
  fullName,
  email,
  role,
  teamName,
  range,
  totalLeads,
  contactedLeads,
  avgResponseSeconds,
  bySource,
  byStage,
}: DashboardShellProps) {
  const isAdmin = role === "admin";
  const maxSourceCount = Math.max(1, ...bySource.map((s) => s.leadCount));
  const maxStageCount = Math.max(1, ...byStage.map((s) => s.leadCount));

  return (
    <AppShell
      activeNav="dashboard"
      fullName={fullName}
      email={email}
      teamName={teamName}
      isAdmin={isAdmin}
      title="Dashboard"
      subtitle={
        isAdmin
          ? `Team overview for ${teamName ?? "your team"}.`
          : "Metrics for leads assigned to you."
      }
      primaryAction={
        <Link
          href="/leads/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          New lead
        </Link>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Dashboard date range"
          className="inline-flex flex-wrap gap-1 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-1.5 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          {RANGE_OPTIONS.map((opt) => {
            const isActive = opt.key === range;
            return (
              <Link
                key={opt.key}
                href={`/dashboard?range=${opt.key}`}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center justify-center rounded-[10px] px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isActive
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
        </nav>

        <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium capitalize text-[var(--accent)]">
          Scope: {isAdmin ? "Whole team" : "Assigned to you"}
        </span>
      </div>

      <section
        aria-labelledby="kpi-heading"
        className="grid gap-6 sm:grid-cols-3"
      >
        <h2 id="kpi-heading" className="sr-only">
          Key metrics
        </h2>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Total leads
          </p>
          <p className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink)]">
            {totalLeads}
          </p>
        </div>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Contacted leads
          </p>
          <p className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink)]">
            {contactedLeads}
          </p>
        </div>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Avg first-response time
          </p>
          <p className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink)]">
            {formatAvgResponse(avgResponseSeconds)}
          </p>
        </div>
      </section>

      {totalLeads === 0 ? (
        <section className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            No leads in this date range
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            {range !== "all"
              ? "Try switching to All time or add a new lead to see source and pipeline conversion metrics."
              : "Add your first lead or share your capture link to start tracking conversion."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {range !== "all" && (
              <Link
                href="/dashboard?range=all"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                View all time
              </Link>
            )}
            <Link
              href="/leads/new"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Create a lead
            </Link>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="source-heading"
            className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
          >
            <h2
              id="source-heading"
              className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
            >
              Leads by source
            </h2>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Leads grouped by source</caption>
                <thead className="border-b border-[var(--hairline)]">
                  <tr>
                    <th
                      scope="col"
                      className="pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Source
                    </th>
                    <th
                      scope="col"
                      className="pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Distribution
                    </th>
                    <th
                      scope="col"
                      className="pb-3 text-right text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Leads
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {bySource.map((row) => {
                    const widthPct = Math.round(
                      (row.leadCount / maxSourceCount) * 100
                    );
                    return (
                      <tr key={row.source}>
                        <td className="py-3.5 pr-4 text-sm font-medium capitalize text-[var(--ink)]">
                          {row.source.replace(/_/g, " ")}
                        </td>
                        <td className="w-full py-3.5 pr-4">
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 text-right text-sm font-medium text-[var(--ink)]">
                          {row.leadCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-labelledby="stage-heading"
            className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
          >
            <h2
              id="stage-heading"
              className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
            >
              Pipeline stages &amp; conversion
            </h2>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  Leads per pipeline stage and stage-to-next conversion
                </caption>
                <thead className="border-b border-[var(--hairline)]">
                  <tr>
                    <th
                      scope="col"
                      className="pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Stage
                    </th>
                    <th
                      scope="col"
                      className="pb-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Volume
                    </th>
                    <th
                      scope="col"
                      className="pb-3 text-right text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      Leads
                    </th>
                    <th
                      scope="col"
                      className="pb-3 pl-4 text-right text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                    >
                      To next
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {byStage.map((stage, idx) => {
                    const widthPct = Math.round(
                      (stage.leadCount / maxStageCount) * 100
                    );
                    const nextStage = byStage[idx + 1];
                    const conversionText =
                      nextStage && stage.leadCount > 0
                        ? `${Math.round((nextStage.leadCount / stage.leadCount) * 100)}%`
                        : "—";

                    return (
                      <tr key={stage.stageId}>
                        <td className="py-3.5 pr-4 text-sm font-medium text-[var(--ink)]">
                          {stage.stageName}
                        </td>
                        <td className="w-full py-3.5 pr-4">
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 text-right text-sm font-medium text-[var(--ink)]">
                          {stage.leadCount}
                        </td>
                        <td className="py-3.5 pl-4 text-right text-sm text-[var(--muted)]">
                          {conversionText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
