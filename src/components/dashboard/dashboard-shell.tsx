import Link from "next/link";
import { signOutAction } from "@/lib/auth/actions";

type DashboardShellProps = {
  fullName: string;
  email: string;
  role: "admin" | "agent" | null;
  teamName: string | null;
};

const navItems = [
  { label: "Dashboard", href: "/dashboard", current: true },
  { label: "Leads", href: null, current: false },
  { label: "Pipeline", href: null, current: false },
  { label: "Tasks", href: null, current: false },
  { label: "Listings", href: null, current: false },
];

export function DashboardShell({
  fullName,
  email,
  role,
  teamName,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] md:flex-row">
      <aside
        aria-label="Workspace navigation"
        className="bg-[var(--sidebar)] text-[var(--sidebar-text)] md:w-[232px] md:shrink-0"
      >
        <div className="flex items-center justify-between px-6 py-5">
          <Link
            href="/dashboard"
            className="text-lg font-semibold tracking-[-0.02em] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            NestFlow
          </Link>
          {teamName && (
            <span className="truncate rounded-full bg-[var(--sidebar-active)] px-2.5 py-0.5 text-xs font-medium text-white md:hidden">
              {teamName}
            </span>
          )}
        </div>

        <nav className="flex gap-1 overflow-x-auto px-4 pb-4 md:flex-col md:px-3 md:pb-6">
          {navItems.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.current ? "page" : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-[10px] px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  item.current
                    ? "bg-[var(--sidebar-active)] text-white"
                    : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-active)] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ) : (
              <span
                key={item.label}
                aria-disabled="true"
                className="inline-flex min-h-[44px] shrink-0 cursor-not-allowed items-center justify-between rounded-[10px] px-3 py-2 text-sm text-[var(--sidebar-text)] opacity-60"
              >
                <span>{item.label}</span>
                <span className="ml-2 hidden text-xs md:inline">Soon</span>
              </span>
            )
          )}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 md:px-10">
            <form role="search" className="w-full max-w-xs">
              <label htmlFor="dashboard-search" className="sr-only">
                Search workspace
              </label>
              <input
                id="dashboard-search"
                type="search"
                placeholder="Search leads (coming soon)"
                disabled
                className="min-h-[44px] w-full cursor-not-allowed rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--muted)] opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              />
            </form>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {fullName}
                </p>
                <p className="text-xs text-[var(--muted)]">{email}</p>
              </div>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="w-full flex-1 space-y-8 px-6 py-8 md:px-10 md:py-10"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[32px] sm:leading-tight">
                Dashboard
              </h1>
              <p className="text-base text-[var(--muted)]">
                Welcome back, {fullName}.
              </p>
            </div>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Add lead (coming soon)
            </button>
          </div>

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
                No leads yet. Lead capture and list views are coming in the next
                milestone.
              </p>
            </div>
            <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
              <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                Pipeline
              </h3>
              <p className="mt-2 text-base text-[var(--ink)]">
                Your 7 default stages are ready for incoming buyer and seller
                leads.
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
        </main>
      </div>
    </div>
  );
}
