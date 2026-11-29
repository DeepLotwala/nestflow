"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createEmailTemplateAction,
  deleteEmailTemplateAction,
  updateEmailTemplateAction,
} from "@/lib/email/actions";

export interface EmailTemplateItem {
  id: string;
  name: string;
  subject: string;
  body: string;
}

interface TemplatesManagerProps {
  templates: EmailTemplateItem[];
  isAdmin: boolean;
}

export function TemplatesManager({
  templates,
  isAdmin,
}: TemplatesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"name" | "subject" | "body", string>>
  >({});

  function resetForm() {
    setEditingId(null);
    setName("");
    setSubject("");
    setBody("");
    setError(null);
    setFieldErrors({});
  }

  function startEdit(template: EmailTemplateItem) {
    setEditingId(template.id);
    setName(template.name);
    setSubject(template.subject);
    setBody(template.body);
    setError(null);
    setFieldErrors({});
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = editingId
        ? await updateEmailTemplateAction(editingId, { name, subject, body })
        : await createEmailTemplateAction({ name, subject, body });

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      resetForm();
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await deleteEmailTemplateAction(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (editingId === id) {
        resetForm();
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {isAdmin && (
        <section
          aria-label={editingId ? "Edit email template" : "New email template"}
          className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)]">
                {editingId ? "Edit template" : "Create email template"}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                Supported merge fields:{" "}
                <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-xs">
                  {"{{lead_name}}"}
                </code>
                ,{" "}
                <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-xs">
                  {"{{agent_name}}"}
                </code>
                ,{" "}
                <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-xs">
                  {"{{area}}"}
                </code>
                .
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="template-name"
                  className="block text-sm font-medium text-[var(--ink)]"
                >
                  Template name
                </label>
                <input
                  id="template-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "template-name-error" : undefined
                  }
                  placeholder="Initial Buyer Intro"
                  className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                />
                {fieldErrors.name && (
                  <p
                    id="template-name-error"
                    className="mt-1 text-xs text-red-700"
                  >
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="template-subject"
                  className="block text-sm font-medium text-[var(--ink)]"
                >
                  Subject
                </label>
                <input
                  id="template-subject"
                  name="subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.subject)}
                  aria-describedby={
                    fieldErrors.subject ? "template-subject-error" : undefined
                  }
                  placeholder="Homes in {{area}} for {{lead_name}}"
                  className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                />
                {fieldErrors.subject && (
                  <p
                    id="template-subject-error"
                    className="mt-1 text-xs text-red-700"
                  >
                    {fieldErrors.subject}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="template-body"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Body
              </label>
              <textarea
                id="template-body"
                name="body"
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-invalid={Boolean(fieldErrors.body)}
                aria-describedby={
                  fieldErrors.body ? "template-body-error" : undefined
                }
                placeholder={
                  "Hi {{lead_name}},\n\nI'm {{agent_name}} and would love to help with your search in {{area}}."
                }
                className="mt-1.5 w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              />
              {fieldErrors.body && (
                <p
                  id="template-body-error"
                  className="mt-1 text-xs text-red-700"
                >
                  {fieldErrors.body}
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {isPending
                ? "Saving..."
                : editingId
                  ? "Save template"
                  : "Create template"}
            </button>
          </form>
        </section>
      )}

      <section
        aria-label="Email templates list"
        className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
      >
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Team templates
        </h2>

        {templates.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              No email templates yet
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {isAdmin
                ? "Create your first template above so agents can send consistent emails from lead pages."
                : "Ask a team admin to create email templates."}
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--hairline)]">
            {templates.map((template) => (
              <li
                key={template.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    {template.name}
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    Subject: {template.subject}
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-[var(--ink)]">
                    {template.body}
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => startEdit(template)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(template.id)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
