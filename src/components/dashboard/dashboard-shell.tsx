import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";

type DashboardShellProps = {
  fullName: string;
  email: string;
  role: "admin" | "agent" | null;
  teamName: string | null;
};

export function DashboardShell({
  fullName,
  email,
  role,
  teamName,
}: DashboardShellProps) {
  return (
    <AppShell
      activeNav="dashboard"
      fullName={fullName}
      email={email}
      teamName={teamName}
      title="Dashboard"
      subtitle={`Welcome back, ${fullName}.`}
      primaryAction={
        <Link
          href="/leads"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          View leads
        </Link>
      }
    >
      <section
        aria-labelledby="workspace-summary-heading"
        className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
      >
        <h2
          id="workspace-summary-heading"
          className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
        >
          Workspace profile
        </h2>
        <dl className="mt-4 grid gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Team
            </dt>
            <dd className="mt-1.5 text-base font-medium text-[var(--ink)]">
              {teamName ?? "Unassigned"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Role
            </dt>
            <dd className="mt-1.5">
              <span
                className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-medium capitalize ${
                  role
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                }`}
              >
                {role ?? "Pending profile"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
              Member
            </dt>
            <dd className="mt-1.5 text-base font-medium text-[var(--ink)]">
              {fullName}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="next-steps-heading"
        className="grid gap-6 md:grid-cols-3"
      >
        <h2 id="next-steps-heading" className="sr-only">
          Workspace overview
        </h2>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Leads
          </h3>
          <p className="mt-2 text-base text-[var(--ink)]">
            Search and filter your team&apos;s leads by stage and source.
          </p>
        </div>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Pipeline
          </h3>
          <p className="mt-2 text-base text-[var(--ink)]">
            Your 7 default stages are ready for incoming buyer and seller leads.
          </p>
        </div>
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Follow-up tasks
          </h3>
          <p className="mt-2 text-base text-[var(--ink)]">
            You are all caught up. Speed-to-lead tasks will appear here.
          </p>
        </div>
      </section>
    </AppShell>
  );
}
