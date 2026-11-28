"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type StageOption = {
  id: string;
  name: string;
};

type LeadsFiltersProps = {
  initialQuery: string;
  initialStage: string;
  initialSource: string;
  stages: StageOption[];
  sources: string[];
};

export function LeadsFilters({
  initialQuery,
  initialStage,
  initialSource,
  stages,
  sources,
}: LeadsFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(initialQuery);
  const [stage, setStage] = useState(initialStage);
  const [source, setSource] = useState(initialSource);

  function applyFilters(
    nextQuery: string,
    nextStage: string,
    nextSource: string
  ) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    if (nextStage) params.set("stage", nextStage);
    if (nextSource) params.set("source", nextSource);

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/leads?${qs}` : "/leads");
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters(query, stage, source);
  }

  function handleReset() {
    setQuery("");
    setStage("");
    setSource("");
    startTransition(() => {
      router.replace("/leads");
    });
  }

  const hasActiveFilters = Boolean(query.trim() || stage || source);

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Filter leads"
      className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="leads-search"
            className="block text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
          >
            Search
          </label>
          <input
            id="leads-search"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, email, or area"
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="leads-stage"
            className="block text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
          >
            Stage
          </label>
          <select
            id="leads-stage"
            name="stage"
            value={stage}
            onChange={(e) => {
              const nextStage = e.target.value;
              setStage(nextStage);
              applyFilters(query, nextStage, source);
            }}
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <option value="">All stages</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="leads-source"
            className="block text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
          >
            Source
          </label>
          <select
            id="leads-source"
            name="source"
            value={source}
            onChange={(e) => {
              const nextSource = e.target.value;
              setSource(nextSource);
              applyFilters(query, stage, nextSource);
            }}
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <option value="">All sources</option>
            {sources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
          >
            {isPending ? "Filtering..." : "Apply"}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] px-3 py-2 text-sm font-medium text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
