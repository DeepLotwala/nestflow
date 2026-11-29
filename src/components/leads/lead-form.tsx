"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField } from "@/components/ui/form-field";
import {
  createLeadAction,
  updateLeadAction,
  type LeadFormState,
} from "@/lib/leads/actions";

export type LeadStageOption = {
  id: string;
  name: string;
};

export type TeamMemberOption = {
  id: string;
  fullName: string;
};

export type LeadFormInitialData = {
  id: string;
  type: "buyer" | "seller" | "relocation" | "other";
  fullName: string;
  email: string | null;
  phone: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  timeline: string | null;
  areaOfInterest: string | null;
  source: string;
  stageId: string | null;
  assignedTo: string | null;
};

type LeadFormProps = {
  mode: "create" | "edit";
  stages: LeadStageOption[];
  members: TeamMemberOption[];
  currentUserId: string;
  currentUserRole: "admin" | "agent" | null;
  initialData?: LeadFormInitialData;
};

const initialState: LeadFormState = {
  status: "idle",
};

const SOURCE_OPTIONS = [
  { value: "website", label: "Website" },
  { value: "referral", label: "Referral" },
  { value: "open_house", label: "Open house" },
  { value: "social", label: "Social" },
  { value: "other", label: "Other" },
];

export function LeadForm({
  mode,
  stages,
  members,
  currentUserId,
  currentUserRole,
  initialData,
}: LeadFormProps) {
  const action = mode === "edit" ? updateLeadAction : createLeadAction;
  const [state, formAction, isPending] = useActionState(action, initialState);

  const isAdmin = currentUserRole === "admin";
  const agentOptions = isAdmin
    ? members
    : members.filter((m) => m.id === currentUserId);

  const defaultAssignedTo = isAdmin
    ? (initialData?.assignedTo ?? "")
    : currentUserId;

  const cancelHref =
    mode === "edit" && initialData ? `/leads/${initialData.id}` : "/leads";

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-6 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)] sm:p-8"
    >
      {mode === "edit" && initialData && (
        <input type="hidden" name="id" value={initialData.id} />
      )}

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {state.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="lead-type"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Lead type
          </label>
          <select
            id="lead-type"
            name="type"
            defaultValue={initialData?.type ?? "buyer"}
            aria-invalid={state.fieldErrors?.type ? true : undefined}
            aria-describedby={
              state.fieldErrors?.type ? "lead-type-error" : undefined
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
            <option value="relocation">Relocation</option>
            <option value="other">Other</option>
          </select>
          {state.fieldErrors?.type && (
            <p
              id="lead-type-error"
              role="alert"
              className="text-sm text-[var(--danger)]"
            >
              {state.fieldErrors.type}
            </p>
          )}
        </div>

        <FormField
          id="lead-full-name"
          name="fullName"
          type="text"
          label="Full name"
          required
          defaultValue={initialData?.fullName ?? ""}
          error={state.fieldErrors?.fullName}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="lead-email"
          name="email"
          type="email"
          label="Email address"
          defaultValue={initialData?.email ?? ""}
          hint="Email or phone required."
          error={state.fieldErrors?.email}
        />

        <FormField
          id="lead-phone"
          name="phone"
          type="tel"
          label="Phone number"
          defaultValue={initialData?.phone ?? ""}
          error={state.fieldErrors?.phone}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="lead-budget-min"
          name="budgetMin"
          type="number"
          min="0"
          step="1000"
          label="Minimum budget (USD)"
          defaultValue={initialData?.budgetMin ?? ""}
          error={state.fieldErrors?.budgetMin}
        />

        <FormField
          id="lead-budget-max"
          name="budgetMax"
          type="number"
          min="0"
          step="1000"
          label="Maximum budget (USD)"
          defaultValue={initialData?.budgetMax ?? ""}
          error={state.fieldErrors?.budgetMax}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="lead-area"
          name="areaOfInterest"
          type="text"
          label="Area of interest"
          defaultValue={initialData?.areaOfInterest ?? ""}
          error={state.fieldErrors?.areaOfInterest}
        />

        <FormField
          id="lead-timeline"
          name="timeline"
          type="text"
          label="Timeline"
          defaultValue={initialData?.timeline ?? ""}
          error={state.fieldErrors?.timeline}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label
            htmlFor="lead-source"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Source
          </label>
          <select
            id="lead-source"
            name="source"
            defaultValue={initialData?.source ?? "website"}
            aria-invalid={state.fieldErrors?.source ? true : undefined}
            aria-describedby={
              state.fieldErrors?.source ? "lead-source-error" : undefined
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {SOURCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {state.fieldErrors?.source && (
            <p
              id="lead-source-error"
              role="alert"
              className="text-sm text-[var(--danger)]"
            >
              {state.fieldErrors.source}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="lead-stage"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Stage
          </label>
          <select
            id="lead-stage"
            name="stageId"
            defaultValue={initialData?.stageId ?? stages[0]?.id ?? ""}
            aria-invalid={state.fieldErrors?.stageId ? true : undefined}
            aria-describedby={
              state.fieldErrors?.stageId ? "lead-stage-error" : undefined
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <option value="">Unstaged</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {state.fieldErrors?.stageId && (
            <p
              id="lead-stage-error"
              role="alert"
              className="text-sm text-[var(--danger)]"
            >
              {state.fieldErrors.stageId}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="lead-assigned-to"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Assigned agent
          </label>
          <select
            id="lead-assigned-to"
            name="assignedTo"
            defaultValue={defaultAssignedTo}
            aria-invalid={state.fieldErrors?.assignedTo ? true : undefined}
            aria-describedby={
              state.fieldErrors?.assignedTo
                ? "lead-assigned-to-error"
                : undefined
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {isAdmin && <option value="">Unassigned</option>}
            {agentOptions.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}
              </option>
            ))}
          </select>
          {state.fieldErrors?.assignedTo && (
            <p
              id="lead-assigned-to-error"
              role="alert"
              className="text-sm text-[var(--danger)]"
            >
              {state.fieldErrors.assignedTo}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {mode === "edit"
            ? isPending
              ? "Saving changes..."
              : "Save changes"
            : isPending
              ? "Creating lead..."
              : "Create lead"}
        </button>

        <Link
          href={cancelHref}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
