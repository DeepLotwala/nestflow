"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addTeamMemberAction,
  deactivateMemberAction,
  toggleAcceptsLeadsAction,
} from "@/lib/team/actions";

export interface TeamMemberItem {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "agent";
  acceptsLeads: boolean;
  isDeactivated: boolean;
}

interface TeamMembersClientProps {
  members: TeamMemberItem[];
  currentUserId: string;
}

export function TeamMembersClient({
  members,
  currentUserId,
}: TeamMembersClientProps) {
  const router = useRouter();
  const [isAddPending, startAddTransition] = useTransition();
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"fullName" | "email" | "role", string>>
  >({});
  const [actionError, setActionError] = useState<string | null>(null);

  const [createdNotice, setCreatedNotice] = useState<{
    fullName: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeAdminCount = members.filter(
    (m) => m.role === "admin" && !m.isDeactivated,
  ).length;

  function handleAddSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setActionError(null);
    setCopied(false);

    const form = event.currentTarget;
    const formData = new FormData(form);

    startAddTransition(async () => {
      const result = await addTeamMemberAction(formData);
      if (!result.ok) {
        setFormError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      setCreatedNotice({
        fullName: result.member.fullName,
        email: result.member.email,
        temporaryPassword: result.temporaryPassword,
      });
      form.reset();
      router.refresh();
    });
  }

  async function handleCopyPassword() {
    if (!createdNotice) return;
    try {
      await navigator.clipboard.writeText(createdNotice.temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function handleToggleAcceptsLeads(member: TeamMemberItem) {
    setActionError(null);
    setPendingMemberId(member.id);
    try {
      const result = await toggleAcceptsLeadsAction({
        memberId: member.id,
        acceptsLeads: !member.acceptsLeads,
      });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setPendingMemberId(null);
    }
  }

  async function handleDeactivate(member: TeamMemberItem) {
    setActionError(null);
    setPendingMemberId(member.id);
    try {
      const result = await deactivateMemberAction({ memberId: member.id });
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setPendingMemberId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* One-time temporary password banner */}
      {createdNotice && (
        <section
          role="status"
          aria-live="polite"
          className="rounded-[14px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[var(--accent)]">
                Member added: {createdNotice.fullName}
              </h2>
              <p className="text-sm text-[var(--ink)]">
                Share this temporary password privately with{" "}
                <span className="font-medium">{createdNotice.email}</span> and
                ask them to change it in Settings after their first login. It
                will only be shown once.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <code className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2 font-mono text-sm font-semibold text-[var(--ink)]">
                  {createdNotice.temporaryPassword}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPassword}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {copied ? "Copied" : "Copy password"}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreatedNotice(null)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Add member form */}
      <section
        aria-label="Add team member"
        className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-5"
      >
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Add team member
        </h2>
        <p className="mt-0.5 text-sm text-[var(--muted)]">
          Create an account for a new agent or admin on your team.
        </p>

        <form onSubmit={handleAddSubmit} className="mt-4 space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="member-full-name"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Full name
              </label>
              <input
                id="member-full-name"
                name="fullName"
                type="text"
                required
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={
                  fieldErrors.fullName ? "member-full-name-error" : undefined
                }
                placeholder="Jordan Taylor"
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              />
              {fieldErrors.fullName && (
                <p
                  id="member-full-name-error"
                  className="mt-1 text-xs text-red-700"
                >
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="member-email"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Email
              </label>
              <input
                id="member-email"
                name="email"
                type="email"
                required
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? "member-email-error" : undefined
                }
                placeholder="jordan@example.com"
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              />
              {fieldErrors.email && (
                <p
                  id="member-email-error"
                  className="mt-1 text-xs text-red-700"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="member-role"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Role
              </label>
              <select
                id="member-role"
                name="role"
                defaultValue="agent"
                aria-invalid={Boolean(fieldErrors.role)}
                aria-describedby={
                  fieldErrors.role ? "member-role-error" : undefined
                }
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="agent">Agent</option>
                <option value="admin">Admin</option>
              </select>
              {fieldErrors.role && (
                <p id="member-role-error" className="mt-1 text-xs text-red-700">
                  {fieldErrors.role}
                </p>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {formError}
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={isAddPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {isAddPending ? "Adding member..." : "Add member"}
            </button>
          </div>
        </form>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionError}
        </div>
      )}

      {/* Members list */}
      <section
        aria-label="Team members list"
        className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)]"
      >
        {members.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              No team members found
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Use the form above to add your first team member.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--hairline)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Accepts leads</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {members.map((member) => {
                  const isSelf = member.id === currentUserId;
                  const isLastActiveAdmin =
                    member.role === "admin" &&
                    !member.isDeactivated &&
                    activeAdminCount <= 1;
                  const isBusy = pendingMemberId === member.id;

                  return (
                    <tr key={member.id}>
                      <td className="px-5 py-3.5 font-medium text-[var(--ink)]">
                        {member.fullName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--muted)]">
                        {member.email || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            member.role === "admin"
                              ? "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                              : "bg-[var(--accent-soft)] text-[var(--accent)]"
                          }`}
                        >
                          {member.role === "admin" ? "Admin" : "Agent"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          disabled={member.isDeactivated || isBusy}
                          onClick={() => handleToggleAcceptsLeads(member)}
                          aria-pressed={member.acceptsLeads}
                          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          {member.acceptsLeads ? "Yes — Pause" : "No — Resume"}
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            member.isDeactivated
                              ? "bg-red-100 text-red-800"
                              : "bg-[var(--accent-soft)] text-[var(--accent)]"
                          }`}
                        >
                          {member.isDeactivated ? "Deactivated" : "Active"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={
                            member.isDeactivated ||
                            isSelf ||
                            isLastActiveAdmin ||
                            isBusy
                          }
                          onClick={() => handleDeactivate(member)}
                          title={
                            isSelf
                              ? "You cannot deactivate your own account"
                              : isLastActiveAdmin
                                ? "Cannot deactivate the last active admin"
                                : undefined
                          }
                          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          {member.isDeactivated
                            ? "Deactivated"
                            : isBusy
                              ? "Updating..."
                              : "Deactivate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
