"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CSV_TEMPLATE_HEADERS,
  type CsvRowIssue,
  type ValidCsvLead,
} from "@/lib/leads/csv";
import {
  commitCsvImportAction,
  previewCsvImportAction,
} from "@/lib/leads/csv-actions";

interface LeadsCsvPanelProps {
  isAdmin: boolean;
}

export function LeadsCsvPanel({ isAdmin }: LeadsCsvPanelProps) {
  const router = useRouter();
  const [isPreviewPending, startPreviewTransition] = useTransition();
  const [isCommitPending, startCommitTransition] = useTransition();

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [validRows, setValidRows] = useState<ValidCsvLead[]>([]);
  const [failedRows, setFailedRows] = useState<CsvRowIssue[]>([]);
  const [duplicateRows, setDuplicateRows] = useState<CsvRowIssue[]>([]);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [hasPreview, setHasPreview] = useState(false);

  function handleDownloadTemplate() {
    const sampleRow = [
      "buyer",
      "Jordan Sample",
      "jordan.sample@example.com",
      "555-0199",
      "450000",
      "600000",
      "30-60 days",
      "Northside",
      "website",
    ];
    const csv = `${CSV_TEMPLATE_HEADERS.join(",")}\n${sampleRow.join(",")}\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nestflow-leads-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handlePreviewSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);

    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Please select a CSV file to preview.");
      return;
    }

    startPreviewTransition(async () => {
      const result = await previewCsvImportAction(formData);
      if (!result.ok) {
        setError(result.error);
        setHasPreview(false);
        return;
      }

      setValidRows(result.validRows);
      setFailedRows(result.failedRows);
      setDuplicateRows(result.duplicateRows);
      setTotalRows(
        result.validRows.length +
          result.failedRows.length +
          result.duplicateRows.length
      );
      setHasPreview(true);
    });
  }

  function handleCommitImport() {
    if (validRows.length === 0) return;
    setError(null);
    setStatusMessage(null);

    startCommitTransition(async () => {
      const result = await commitCsvImportAction(validRows);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setStatusMessage(
        `Imported ${result.importedCount} ${result.importedCount === 1 ? "lead" : "leads"}.`
      );
      setValidRows([]);
      setFailedRows([]);
      setDuplicateRows([]);
      setTotalRows(0);
      setHasPreview(false);
      router.refresh();
    });
  }

  return (
    <section
      aria-label="CSV export and import"
      className="mb-6 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--ink)]">
            CSV import &amp; export
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            {isAdmin
              ? "Export team leads or import up to 1,000 leads (2 MB max) from a CSV file."
              : "Export your assigned leads as a CSV file."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Download template
            </button>
          )}
          <a
            href="/api/leads/export"
            download="nestflow-leads.csv"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Export CSV
          </a>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-4 border-t border-[var(--hairline)] pt-4">
          <form
            onSubmit={handlePreviewSubmit}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="csv-file-input"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Upload leads CSV
              </label>
              <input
                id="csv-file-input"
                name="file"
                type="file"
                accept=".csv,text/csv"
                aria-describedby={error ? "csv-import-error" : "csv-file-hint"}
                className="mt-1.5 block min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] file:mr-3 file:rounded-[8px] file:border-0 file:bg-[var(--accent-soft)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              />
              <p
                id="csv-file-hint"
                className="mt-1 text-xs text-[var(--muted)]"
              >
                Required columns: type, full_name, and email or phone. Any
                team_id column is ignored.
              </p>
            </div>

            <button
              type="submit"
              disabled={isPreviewPending || isCommitPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {isPreviewPending ? "Validating CSV..." : "Preview CSV"}
            </button>
          </form>

          {error && (
            <div
              id="csv-import-error"
              role="alert"
              className="mt-4 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="mt-4 rounded-[10px] border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-4 py-3 text-sm font-medium text-[var(--accent)]"
            >
              {statusMessage}
            </div>
          )}

          {hasPreview && (
            <div className="mt-4 space-y-4 rounded-[12px] border border-[var(--hairline)] bg-[var(--bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className="font-medium text-[var(--ink)]">
                    Total rows: {totalRows}
                  </span>
                  <span className="font-medium text-[var(--accent)]">
                    Valid: {validRows.length}
                  </span>
                  <span className="font-medium text-[var(--warm-ink)]">
                    Duplicates skipped: {duplicateRows.length}
                  </span>
                  <span className="font-medium text-red-700">
                    Failed: {failedRows.length}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={validRows.length === 0 || isCommitPending}
                  onClick={handleCommitImport}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {isCommitPending
                    ? "Importing..."
                    : `Import ${validRows.length} valid ${validRows.length === 1 ? "lead" : "leads"}`}
                </button>
              </div>

              {(failedRows.length > 0 || duplicateRows.length > 0) && (
                <div className="overflow-x-auto rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)]">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                        <th className="px-4 py-2.5">Row</th>
                        <th className="px-4 py-2.5">Lead</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {duplicateRows.map((issue) => (
                        <tr key={`dup-${issue.rowNumber}`}>
                          <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                            {issue.rowNumber}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--ink)]">
                            {issue.label}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="inline-flex rounded-full bg-[var(--warm-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--warm-ink)]">
                              Duplicate
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-[var(--muted)]">
                            {issue.reason}
                          </td>
                        </tr>
                      ))}
                      {failedRows.map((issue) => (
                        <tr key={`fail-${issue.rowNumber}`}>
                          <td className="px-4 py-2.5 font-medium text-[var(--ink)]">
                            {issue.rowNumber}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--ink)]">
                            {issue.label}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
                              Failed
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-[var(--muted)]">
                            {issue.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
