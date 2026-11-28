"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addActivityAction,
  type ActivityFormState,
} from "@/lib/leads/activity-actions";

const initialState: ActivityFormState = {
  status: "idle",
};

type ActivityFormProps = {
  leadId: string;
};

export function ActivityForm({ leadId }: ActivityFormProps) {
  const [state, formAction, isPending] = useActionState(
    addActivityAction,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="space-y-4 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
    >
      <input type="hidden" name="leadId" value={leadId} />

      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
        Log activity
      </h2>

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

      <div className="space-y-2">
        <label
          htmlFor="activity-type"
          className="block text-sm font-medium text-[var(--ink)]"
        >
          Activity type
        </label>
        <select
          id="activity-type"
          name="type"
          defaultValue="note"
          aria-invalid={state.fieldErrors?.type ? true : undefined}
          aria-describedby={
            state.fieldErrors?.type ? "activity-type-error" : undefined
          }
          className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:max-w-xs"
        >
          <option value="note">Note</option>
          <option value="call">Call</option>
          <option value="email">Email</option>
        </select>
        {state.fieldErrors?.type && (
          <p
            id="activity-type-error"
            role="alert"
            className="text-sm text-[var(--danger)]"
          >
            {state.fieldErrors.type}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="activity-body"
          className="block text-sm font-medium text-[var(--ink)]"
        >
          Details
        </label>
        <textarea
          id="activity-body"
          name="body"
          rows={3}
          required
          aria-invalid={state.fieldErrors?.body ? true : undefined}
          aria-describedby={
            state.fieldErrors?.body ? "activity-body-error" : undefined
          }
          placeholder="Summarize the conversation, next step, or note..."
          className={`w-full rounded-[10px] border bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
            state.fieldErrors?.body
              ? "border-[var(--danger)]"
              : "border-[var(--control-border)]"
          }`}
        />
        {state.fieldErrors?.body && (
          <p
            id="activity-body-error"
            role="alert"
            className="text-sm text-[var(--danger)]"
          >
            {state.fieldErrors.body}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Add activity"}
      </button>
    </form>
  );
}
