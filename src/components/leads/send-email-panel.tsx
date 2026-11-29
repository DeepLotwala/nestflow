"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  sendLeadEmailAction,
  toggleLeadEmailOptOutAction,
} from "@/lib/email/actions";
import {
  checkLeadEmailEligibility,
  renderEmailPlainText,
  renderEmailSubject,
} from "@/lib/email/templates";

export interface LeadEmailTemplateOption {
  id: string;
  name: string;
  subject: string;
  body: string;
}

interface SendEmailPanelProps {
  leadId: string;
  leadName: string;
  leadEmail: string | null;
  areaOfInterest: string | null;
  consentContact: boolean;
  emailOptOut: boolean;
  agentName: string;
  demoMode?: boolean;
  templates: LeadEmailTemplateOption[];
}

export function SendEmailPanel({
  leadId,
  leadName,
  leadEmail,
  areaOfInterest,
  consentContact,
  emailOptOut,
  agentName,
  demoMode = false,
  templates,
}: SendEmailPanelProps) {
  const router = useRouter();
  const [isSending, startSendTransition] = useTransition();
  const [isTogglingOptOut, startOptOutTransition] = useTransition();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const eligibility = checkLeadEmailEligibility({
    email: leadEmail,
    consent_contact: consentContact,
    email_opt_out: emailOptOut,
  });

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) ?? null;

  const mergeVars = {
    leadName,
    agentName,
    area: areaOfInterest?.trim() || "your area",
  };

  function handleSend() {
    if (!selectedTemplateId || !eligibility.ok) return;
    setError(null);
    setSuccessMessage(null);

    startSendTransition(async () => {
      const result = await sendLeadEmailAction({
        leadId,
        templateId: selectedTemplateId,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSuccessMessage(`Email sent to ${leadEmail}.`);
      router.refresh();
    });
  }

  function handleToggleOptOut() {
    setError(null);
    setSuccessMessage(null);

    startOptOutTransition(async () => {
      const result = await toggleLeadEmailOptOutAction({
        leadId,
        emailOptOut: !emailOptOut,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="send-email-heading"
      className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="send-email-heading"
            className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
          >
            Send email
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Pick a team template, preview the merge fields, and send via Resend.
          </p>
        </div>

        <button
          type="button"
          disabled={isTogglingOptOut}
          onClick={handleToggleOptOut}
          aria-pressed={emailOptOut}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {isTogglingOptOut
            ? "Updating..."
            : emailOptOut
              ? "Opted out — Re-enable email"
              : "Mark email opt-out"}
        </button>
      </div>

      {demoMode && (
        <div
          role="note"
          className="mt-4 rounded-[10px] border border-[var(--hairline)] bg-[var(--warm-soft)] px-4 py-3 text-sm font-medium text-[var(--warm-ink)]"
        >
          Email sending is disabled in demo mode.
        </div>
      )}

      {!eligibility.ok && (
        <div
          role="note"
          className="mt-4 rounded-[10px] border border-[var(--hairline)] bg-[var(--warm-soft)] px-4 py-3 text-sm font-medium text-[var(--warm-ink)]"
        >
          Cannot send email: {eligibility.reason}
        </div>
      )}

      {templates.length === 0 ? (
        <div className="mt-4 rounded-[10px] border border-dashed border-[var(--hairline)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--ink)]">
            No email templates available
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Ask a team admin to create a template on the Templates page.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="email-template-select"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Email template
              </label>
              <select
                id="email-template-select"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={
                demoMode || !eligibility.ok || !selectedTemplate || isSending
              }
              onClick={handleSend}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {isSending ? "Sending..." : "Send email"}
            </button>
          </div>

          {selectedTemplate && (
            <div
              aria-label="Email preview"
              className="rounded-[12px] border border-[var(--hairline)] bg-[var(--bg)] p-4 space-y-2"
            >
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                Preview
              </p>
              <p className="text-sm font-semibold text-[var(--ink)]">
                Subject:{" "}
                {renderEmailSubject(selectedTemplate.subject, mergeVars)}
              </p>
              <p className="whitespace-pre-wrap text-sm text-[var(--ink)]">
                {renderEmailPlainText(selectedTemplate.body, mergeVars)}
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-[10px] border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-4 py-3 text-sm font-medium text-[var(--accent)]"
            >
              {successMessage}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
