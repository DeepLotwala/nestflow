"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { FormField } from "@/components/ui/form-field";
import {
  createTaskAction,
  toggleTaskAction,
  type TaskFormState,
} from "@/lib/tasks/actions";

export type LeadTaskItem = {
  id: string;
  title: string;
  dueAt: string | null;
  completedAt: string | null;
  assignedToName: string | null;
};

const initialState: TaskFormState = {
  status: "idle",
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function isTaskOverdue(task: LeadTaskItem): boolean {
  if (task.completedAt || !task.dueAt) return false;
  return new Date(task.dueAt).getTime() < Date.now();
}

export function LeadTasksPanel({
  leadId,
  tasks,
}: {
  leadId: string;
  tasks: LeadTaskItem[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [isToggling, startToggle] = useTransition();

  const [state, formAction, isPending] = useActionState(
    createTaskAction,
    initialState
  );

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state]);

  function handleToggle(taskId: string, complete: boolean) {
    setToggleError(null);
    startToggle(async () => {
      const res = await toggleTaskAction({ taskId, complete });
      if (!res.ok) {
        setToggleError(res.error ?? "Could not update task.");
      }
    });
  }

  return (
    <section
      aria-labelledby="lead-tasks-heading"
      className="space-y-6 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
    >
      <h2
        id="lead-tasks-heading"
        className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
      >
        Follow-up tasks
      </h2>

      <form ref={formRef} action={formAction} noValidate className="space-y-4">
        <input type="hidden" name="leadId" value={leadId} />

        {state.status === "error" && state.message && (
          <div
            role="alert"
            className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
          >
            {state.message}
          </div>
        )}

        {state.status === "success" && state.message && (
          <div
            role="status"
            className="rounded-[10px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent)]"
          >
            {state.message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="task-title"
            name="title"
            type="text"
            label="Task title"
            required
            placeholder="e.g. Call back about showing"
            error={state.fieldErrors?.title}
          />
          <FormField
            id="task-due-at"
            name="dueAt"
            type="datetime-local"
            label="Due date and time"
            required
            error={state.fieldErrors?.dueAt}
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Adding task..." : "Add task"}
        </button>
      </form>

      {toggleError && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {toggleError}
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[var(--hairline)] p-6 text-center">
          <p className="text-base font-medium text-[var(--ink)]">
            No follow-up tasks yet
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Create a task above to schedule your next follow-up.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--hairline)]">
          {tasks.map((task) => {
            const overdue = isTaskOverdue(task);
            const isCompleted = Boolean(task.completedAt);

            return (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="space-y-1">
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
                    {overdue && (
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
                  <p className="text-sm text-[var(--muted)]">
                    Due {formatDateTime(task.dueAt)}
                    {task.assignedToName ? ` · ${task.assignedToName}` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isToggling}
                  onClick={() => handleToggle(task.id, !isCompleted)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                >
                  {isCompleted ? "Reopen" : "Mark complete"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
