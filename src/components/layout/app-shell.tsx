import Link from "next/link";
import { isDemoMode } from "@/lib/demo";

export type NavSection =
  | "dashboard"
  | "leads"
  | "pipeline"
  | "tasks"
  | "listings"
  | "templates"
  | "team"
  | "audit"
  | "settings";

type AppShellProps = {
  activeNav: NavSection;
  fullName: string;
  email: string;
  teamName: string | null;
  isAdmin?: boolean;
  title: string;
  subtitle?: string;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
};

const navItems: Array<{
  id: NavSection;
  label: string;
  href: string | null;
  adminOnly?: boolean;
}> = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard" },
  { id: "leads", label: "Leads", href: "/leads" },
  { id: "pipeline", label: "Pipeline", href: "/pipeline" },
  { id: "tasks", label: "Tasks", href: "/tasks" },
  { id: "listings", label: "Listings", href: "/listings" },
  { id: "templates", label: "Templates", href: "/templates" },
  { id: "team", label: "Team", href: "/team", adminOnly: true },
  { id: "audit", label: "Audit log", href: "/audit-log", adminOnly: true },
  { id: "settings", label: "Settings", href: "/settings" },
];

export function AppShell({
  activeNav,
  fullName,
  email,
  teamName,
  isAdmin = false,
  title,
  subtitle,
  primaryAction,
  children,
}: AppShellProps) {
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);
  const demoMode = isDemoMode();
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
          {visibleNavItems.map((item) => {
            const isCurrent = item.id === activeNav;
            return item.href ? (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-[10px] px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isCurrent
                    ? "bg-[var(--sidebar-active)] text-white"
                    : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-active)] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ) : (
              <span
                key={item.id}
                aria-disabled="true"
                className="inline-flex min-h-[44px] shrink-0 cursor-not-allowed items-center justify-between rounded-[10px] px-3 py-2 text-sm text-[var(--sidebar-text)] opacity-60"
              >
                <span>{item.label}</span>
                <span className="ml-2 hidden text-xs md:inline">Soon</span>
              </span>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {demoMode && (
          <div
            role="status"
            className="border-b border-[var(--hairline)] bg-[var(--warm-soft)] px-6 py-2 text-center text-xs font-medium text-[var(--warm-ink)] md:px-10"
          >
            Demo with sample data — email sending is disabled.
          </div>
        )}
        <header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 md:px-10">
            <div className="flex items-center gap-3">
              {teamName && (
                <span className="hidden rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)] md:inline-flex">
                  {teamName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {fullName}
                </p>
                <p className="text-xs text-[var(--muted)]">{email}</p>
              </div>
              <form action="/auth/signout" method="post">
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
                {title}
              </h1>
              {subtitle && (
                <p className="text-base text-[var(--muted)]">{subtitle}</p>
              )}
            </div>
            {primaryAction}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
