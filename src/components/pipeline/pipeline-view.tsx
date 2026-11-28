"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { moveLeadStageAction } from "@/lib/pipeline/actions";

export type PipelineStage = {
  id: string;
  name: string;
  position: number;
};

export type PipelineLead = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  type: string;
  source: string;
  budgetMin: number | null;
  budgetMax: number | null;
  areaOfInterest: string | null;
  stageId: string | null;
  assignedToName: string | null;
};

type PipelineViewProps = {
  stages: PipelineStage[];
  initialLeads: PipelineLead[];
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

export function PipelineView({ stages, initialLeads }: PipelineViewProps) {
  const [view, setView] = useState<"board" | "list">("board");
  const [leads, setLeads] = useState<PipelineLead[]>(initialLeads);
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleStageChange(leadId: string, nextStageId: string) {
    const lead = leads.find((item) => item.id === leadId);
    const targetStage = stages.find((s) => s.id === nextStageId);
    if (!lead || !targetStage || lead.stageId === nextStageId) {
      return;
    }

    const previousStageId = lead.stageId;
    setErrorMessage(null);
    setPendingLeadId(leadId);
    setLeads((prev) =>
      prev.map((item) =>
        item.id === leadId ? { ...item, stageId: nextStageId } : item
      )
    );

    startTransition(async () => {
      const result = await moveLeadStageAction({
        leadId,
        stageId: nextStageId,
      });
      setPendingLeadId((current) => (current === leadId ? null : current));

      if (!result.ok) {
        setLeads((prev) =>
          prev.map((item) =>
            item.id === leadId ? { ...item, stageId: previousStageId } : item
          )
        );
        setErrorMessage(result.error);
        setAnnouncement(`Could not move ${lead.fullName}: ${result.error}`);
        return;
      }

      setAnnouncement(`Moved ${lead.fullName} to ${targetStage.name}.`);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Pipeline view mode"
          className="inline-flex rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          <button
            type="button"
            aria-pressed={view === "board"}
            onClick={() => setView("board")}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-[8px] px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              view === "board"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            Board view
          </button>
          <button
            type="button"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-[8px] px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              view === "list"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            List view
          </button>
        </div>

        <p className="text-sm text-[var(--muted)]">
          Use each card&apos;s stage selector or drag cards between columns.
        </p>
      </div>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {errorMessage}
        </div>
      )}

      {leads.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            No leads in your pipeline yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            Your {stages.length} pipeline stages are ready. Once leads are added
            or captured, they will appear here for stage tracking.
          </p>
        </div>
      ) : view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageLeads = leads.filter((l) => l.stageId === stage.id);
            const isDropTarget = dragOverStageId === stage.id;

            return (
              <section
                key={stage.id}
                aria-label={`${stage.name} stage (${stageLeads.length})`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStageId !== stage.id) {
                    setDragOverStageId(stage.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverStageId === stage.id) {
                    setDragOverStageId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStageId(null);
                  const droppedId =
                    e.dataTransfer.getData("text/plain") || draggedLeadId;
                  if (droppedId) {
                    handleStageChange(droppedId, stage.id);
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex w-72 shrink-0 flex-col rounded-[14px] border p-4 transition-colors duration-150 ${
                  isDropTarget
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
                }`}
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                    {stage.name}
                  </h2>
                  <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-3">
                  {stageLeads.length === 0 ? (
                    <p className="rounded-[10px] border border-dashed border-[var(--hairline)] px-3 py-6 text-center text-xs text-[var(--muted)]">
                      No leads in {stage.name}
                    </p>
                  ) : (
                    stageLeads.map((lead) => (
                      <article
                        key={lead.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", lead.id);
                          setDraggedLeadId(lead.id);
                        }}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStageId(null);
                        }}
                        className="space-y-3 rounded-[14px] border border-[var(--hairline)] bg-[var(--bg)] p-4"
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-[var(--ink)]">
                            <Link
                              href={`/leads/${lead.id}`}
                              className="underline-offset-4 hover:text-[var(--accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                            >
                              {lead.fullName}
                            </Link>
                          </h3>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            {lead.email ?? lead.phone ?? "No contact"}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-medium capitalize text-[var(--ink)]">
                            {lead.type}
                          </span>
                          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-medium capitalize text-[var(--accent)]">
                            {lead.source}
                          </span>
                        </div>

                        {(lead.budgetMin !== null ||
                          lead.budgetMax !== null ||
                          lead.areaOfInterest) && (
                          <div className="space-y-0.5 text-xs text-[var(--muted)]">
                            {(lead.budgetMin !== null ||
                              lead.budgetMax !== null) && (
                              <p>
                                {formatBudget(lead.budgetMin, lead.budgetMax)}
                              </p>
                            )}
                            {lead.areaOfInterest && (
                              <p>{lead.areaOfInterest}</p>
                            )}
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor={`board-stage-${lead.id}`}
                            className="mb-1 block text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                          >
                            Stage for {lead.fullName}
                          </label>
                          <select
                            id={`board-stage-${lead.id}`}
                            value={lead.stageId ?? ""}
                            disabled={pendingLeadId === lead.id}
                            onChange={(e) =>
                              handleStageChange(lead.id, e.target.value)
                            }
                            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                          >
                            {!lead.stageId && (
                              <option value="" disabled>
                                Select stage
                              </option>
                            )}
                            {stages.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Pipeline leads list</caption>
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
                      <label
                        htmlFor={`list-stage-${lead.id}`}
                        className="sr-only"
                      >
                        Stage for {lead.fullName}
                      </label>
                      <select
                        id={`list-stage-${lead.id}`}
                        value={lead.stageId ?? ""}
                        disabled={pendingLeadId === lead.id}
                        onChange={(e) =>
                          handleStageChange(lead.id, e.target.value)
                        }
                        className="min-h-[44px] rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                      >
                        {!lead.stageId && (
                          <option value="" disabled>
                            Select stage
                          </option>
                        )}
                        {stages.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4 text-sm capitalize text-[var(--ink)]">
                      {lead.source}
                    </td>
                    <td className="px-6 py-4 text-sm text-[var(--ink)]">
                      {formatBudget(lead.budgetMin, lead.budgetMax)}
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
      )}
    </div>
  );
}
