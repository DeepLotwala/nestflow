import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit log — NestFlow",
};

const PAGE_SIZE = 25;
const ALLOWED_TABLES = ["leads", "tasks", "listings", "profiles"] as const;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AuditLogPageProps = {
  searchParams: Promise<{ table?: string; user?: string; page?: string }>;
};

type AuditLogRow = {
  id: number;
  user_id: string | null;
  table_name: string;
  record_id: string | null;
  action: string;
  changed_fields: string[] | null;
  created_at: string;
};

type MemberOption = {
  id: string;
  full_name: string;
};

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function buildPageHref(params: {
  table: string;
  user: string;
  page: number;
}): string {
  const qs = new URLSearchParams();
  if (params.table) qs.set("table", params.table);
  if (params.user) qs.set("user", params.user);
  if (params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/audit-log?${query}` : "/audit-log";
}

export default async function AuditLogPage({
  searchParams,
}: AuditLogPageProps) {
  const { supabase, profile } = await requireUserProfile("/audit-log");

  if (profile.role !== "admin" || !profile.teamId) {
    redirect("/dashboard");
  }

  const rawParams = await searchParams;
  const tableFilter = ALLOWED_TABLES.includes(
    rawParams.table as (typeof ALLOWED_TABLES)[number]
  )
    ? (rawParams.table as string)
    : "";
  const userFilter =
    rawParams.user && UUID_RE.test(rawParams.user) ? rawParams.user : "";
  const parsedPage = Number.parseInt(rawParams.page ?? "1", 10);
  const currentPage =
    Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let auditQuery = supabase
    .from("audit_log")
    .select(
      "id, user_id, table_name, record_id, action, changed_fields, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (tableFilter) {
    auditQuery = auditQuery.eq("table_name", tableFilter);
  }
  if (userFilter) {
    auditQuery = auditQuery.eq("user_id", userFilter);
  }

  const [{ data: logs, count }, { data: members }] = await Promise.all([
    auditQuery.returns<AuditLogRow[]>(),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("team_id", profile.teamId)
      .order("full_name", { ascending: true })
      .returns<MemberOption[]>(),
  ]);

  const memberNameById = new Map<string, string>(
    (members ?? []).map((m) => [m.id, m.full_name])
  );

  const rows = logs ?? [];
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <AppShell
      activeNav="audit"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={true}
      title="Audit log"
      subtitle="Append-only record of inserts, updates, and deletes across your team."
    >
      <div className="space-y-6">
        <section
          aria-label="Filter audit log"
          className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          <form
            method="get"
            action="/audit-log"
            className="flex flex-wrap items-end gap-4"
          >
            <div className="min-w-[180px] flex-1">
              <label
                htmlFor="audit-table-filter"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Table
              </label>
              <select
                id="audit-table-filter"
                name="table"
                defaultValue={tableFilter}
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">All tables</option>
                {ALLOWED_TABLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[200px] flex-1">
              <label
                htmlFor="audit-user-filter"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                User
              </label>
              <select
                id="audit-user-filter"
                name="user"
                defaultValue={userFilter}
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">All users</option>
                {(members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                Apply filters
              </button>
              {(tableFilter || userFilter) && (
                <Link
                  href="/audit-log"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  Clear
                </Link>
              )}
            </div>
          </form>
        </section>

        <section
          aria-label="Audit log entries"
          className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          {rows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-base font-medium text-[var(--ink)]">
                No audit entries found
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {tableFilter || userFilter
                  ? "Try clearing the table or user filter."
                  : "Changes to leads, tasks, listings, and profiles will appear here."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--hairline)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                    <th className="px-5 py-3.5">Time</th>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Table</th>
                    <th className="px-5 py-3.5">Action</th>
                    <th className="px-5 py-3.5">Changed fields</th>
                    <th className="px-5 py-3.5">Record ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap px-5 py-3.5 text-[var(--muted)]">
                        {formatTimestamp(row.created_at)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[var(--ink)]">
                        {row.user_id
                          ? (memberNameById.get(row.user_id) ?? "Team member")
                          : "System"}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--ink)]">
                        {row.table_name}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                            row.action === "delete"
                              ? "bg-red-100 text-red-800"
                              : row.action === "update"
                                ? "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                                : "bg-[var(--accent-soft)] text-[var(--accent)]"
                          }`}
                        >
                          {row.action}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[var(--muted)]">
                        {row.changed_fields && row.changed_fields.length > 0
                          ? row.changed_fields.join(", ")
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[var(--muted)]">
                        {row.record_id ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalCount > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] px-5 py-4 text-sm">
              <p className="text-[var(--muted)]">
                Page {currentPage} of {totalPages} ({totalCount} entries)
              </p>
              <div className="flex items-center gap-2">
                {currentPage > 1 && (
                  <Link
                    href={buildPageHref({
                      table: tableFilter,
                      user: userFilter,
                      page: currentPage - 1,
                    })}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    Previous
                  </Link>
                )}
                {currentPage < totalPages && (
                  <Link
                    href={buildPageHref({
                      table: tableFilter,
                      user: userFilter,
                      page: currentPage + 1,
                    })}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
