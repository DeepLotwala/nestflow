import Link from "next/link";

export type LeadListItem = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  type: string;
  source: string;
  budgetMin: number | null;
  budgetMax: number | null;
  areaOfInterest: string | null;
  stageName: string | null;
  assignedToName: string | null;
  createdAt: string;
};

type LeadsTableProps = {
  leads: LeadListItem[];
  hasFilters: boolean;
};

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

export function LeadsTable({ leads, hasFilters }: LeadsTableProps) {
  if (leads.length === 0) {
    return (
      <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
          {hasFilters ? "No leads match your filters" : "No leads yet"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
          {hasFilters
            ? "Try adjusting your search query, stage, or source filter."
            : "Leads captured from your public form or added by your team will appear here."}
        </p>
        {hasFilters && (
          <div className="mt-6">
            <Link
              href="/leads"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Clear filters
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Team leads list</caption>
          <thead className="border-b border-[var(--hairline)] bg-[var(--bg)]">
            <tr>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Lead
              </th>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Stage
              </th>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Source
              </th>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Budget
              </th>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Area
              </th>
              <th
                scope="col"
                className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                Owner
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--hairline)]">
            {leads.map((lead) => (
              <tr
                key={lead.id}
                className="transition-colors duration-150 hover:bg-[var(--bg)]"
              >
                <td className="px-6 py-4">
                  <Link
                    href={`/leads/${lead.id}`}
                    className="font-medium text-[var(--ink)] underline-offset-4 hover:text-[var(--accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    {lead.fullName}
                  </Link>
                  <div className="mt-0.5 text-sm text-[var(--muted)]">
                    {lead.email ?? lead.phone ?? "No contact"}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      lead.stageName
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                    }`}
                  >
                    {lead.stageName ?? "Unstaged"}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm capitalize text-[var(--ink)]">
                  {lead.source}
                </td>
                <td className="px-6 py-4 text-sm text-[var(--ink)]">
                  {formatBudget(lead.budgetMin, lead.budgetMax)}
                </td>
                <td className="px-6 py-4 text-sm text-[var(--muted)]">
                  {lead.areaOfInterest ?? "—"}
                </td>
                <td className="px-6 py-4 text-sm text-[var(--muted)]">
                  {lead.assignedToName ?? "Unassigned"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
