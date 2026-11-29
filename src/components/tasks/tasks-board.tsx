"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reassignTaskAction, toggleTaskAction } from "@/lib/tasks/actions";

export type TaskBoardItem = {
  id: string;
  title: string;
  dueAt: string | null;
  completedAt: string | null;
  leadId: string | null;
  leadName: string | null;
  assignedTo: string | null;
  assignedToName: string | null;
};

export type TeamMemberOption = {
  id: string;
  fullName: string;
};

type TaskTab = "due_today" | "overdue" | "upcoming" | "completed";

function formatDateTime(iso: string | null): string {
  if (!iso) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function classifyTask(
  task: TaskBoardItem,
  nowMs: number,
  startOfTodayMs: number,
  endOfTodayMs: number
): TaskTab {
  if (task.completedAt) return "completed";
  if (!task.dueAt) return "upcoming";
  const dueMs = new Date(task.dueAt).getTime();
  if (dueMs < nowMs && dueMs < startOfTodayMs) return "overdue";
  if (dueMs < nowMs) return "overdue";
  if (dueMs >= startOfTodayMs && dueMs <= endOfTodayMs) return "due_today";
  return "upcoming";
}

type TasksBoardProps = {
  tasks: TaskBoardItem[];
  isAdmin: boolean;
  members: TeamMemberOption[];
};

export function TasksBoard({ tasks, isAdmin, members }: TasksBoardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TaskTab>("due_today");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const now = new Date();
  const nowMs = now.getTime();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  const grouped: Record<TaskTab, TaskBoardItem[]> = {
    due_today: [],
    overdue: [],
    upcoming: [],
    completed: [],
  };

  for (const task of tasks) {
    grouped[classifyTask(task, nowMs, startOfToday, endOfToday)].push(task);
  }

  const tabs: Array<{ id: TaskTab; label: string; emptyText: string }> = [
    {
      id: "due_today",
      label: "Due today",
      emptyText: "No tasks due today.",
    },
    {
      id: "overdue",
      label: "Overdue",
      emptyText: "No overdue tasks. Everything is on track.",
    },
    {
      id: "upcoming",
      label: "Upcoming",
      emptyText: "No upcoming tasks scheduled.",
    },
    {
      id: "completed",
      label: "Completed",
      emptyText: "No completed tasks yet.",
    },
  ];

  const activeConfig = tabs.find((t) => t.id === activeTab)!;
  const visibleTasks = grouped[activeTab];

  function handleToggle(taskId: string, complete: boolean) {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleTaskAction({ taskId, complete });
      if (!res.ok) {
        setActionError(res.error ?? "Could not update task.");
        return;
      }
      router.refresh();
    });
  }

  function handleReassign(taskId: string, assignedTo: string) {
    setActionError(null);
    startTransition(async () => {
      const res = await reassignTaskAction({ taskId, assignedTo });
      if (!res.ok) {
        setActionError(res.error ?? "Could not reassign task.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div
        role="group"
        aria-label="Task views"
        className="flex flex-wrap gap-2 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-2 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
      >
        {tabs.map((tab) => {
          const isCurrent = tab.id === activeTab;
          const count = grouped[tab.id].length;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                isCurrent
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  isCurrent
                    ? "bg-white/20 text-white"
                    : "bg-[var(--accent-soft)] text-[var(--accent)]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {actionError}
        </div>
      )}

      {visibleTasks.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            {activeConfig.label}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            {activeConfig.emptyText}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <ul className="divide-y divide-[var(--hairline)]">
            {visibleTasks.map((task) => {
              const isCompleted = Boolean(task.completedAt);
              const isOverdue =
                !isCompleted &&
                Boolean(task.dueAt) &&
                new Date(task.dueAt!).getTime() < nowMs;

              return (
                <li
                  key={task.id}
                  className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-base font-medium ${
                          isCompleted
                            ? "text-[var(--muted)] line-through"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {task.title}
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center rounded-full bg-[var(--warm-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--warm-ink)]">
                          Overdue
                        </span>
                      )}
                      {isCompleted && (
                        <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent)]">
                          Completed
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--muted)]">
                      {task.leadId && task.leadName ? (
                        <Link
                          href={`/leads/${task.leadId}`}
                          className="font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          {task.leadName}
                        </Link>
                      ) : (
                        <span>No linked lead</span>
                      )}
                      <span>Due {formatDateTime(task.dueAt)}</span>
                      {!isAdmin && task.assignedToName && (
                        <span>Assigned to {task.assignedToName}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {isAdmin && (
                      <div>
                        <label
                          htmlFor={`task-assign-${task.id}`}
                          className="sr-only"
                        >
                          Assign {task.title}
                        </label>
                        <select
                          id={`task-assign-${task.id}`}
                          value={task.assignedTo ?? ""}
                          disabled={isPending}
                          onChange={(e) =>
                            handleReassign(task.id, e.target.value)
                          }
                          className="min-h-[44px] rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                        >
                          {!task.assignedTo && (
                            <option value="" disabled>
                              Unassigned
                            </option>
                          )}
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.fullName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggle(task.id, !isCompleted)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                    >
                      {isCompleted ? "Reopen" : "Mark complete"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
