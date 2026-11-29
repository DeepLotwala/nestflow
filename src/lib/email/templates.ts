export const UNSUBSCRIBE_NOTE =
  "If you no longer wish to receive emails from us, reply with UNSUBSCRIBE or ask your agent to opt you out.";

export interface MergeVariables {
  leadName: string;
  agentName: string;
  area: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function replaceMergeTokens(
  text: string,
  vars: MergeVariables,
  escapeValues: boolean
): string {
  const leadName = escapeValues ? escapeHtml(vars.leadName) : vars.leadName;
  const agentName = escapeValues ? escapeHtml(vars.agentName) : vars.agentName;
  const area = escapeValues ? escapeHtml(vars.area) : vars.area;

  return text
    .replace(/\{\{\s*lead_name\s*\}\}/g, leadName)
    .replace(/\{\{\s*agent_name\s*\}\}/g, agentName)
    .replace(/\{\{\s*area\s*\}\}/g, area);
}

export function renderEmailSubject(
  subjectTemplate: string,
  vars: MergeVariables
): string {
  return replaceMergeTokens(subjectTemplate, vars, false);
}

export function renderEmailPlainText(
  bodyTemplate: string,
  vars: MergeVariables
): string {
  const rendered = replaceMergeTokens(bodyTemplate, vars, false);
  return `${rendered}\n\n---\n${UNSUBSCRIBE_NOTE}`;
}

export function renderEmailHtml(
  bodyTemplate: string,
  vars: MergeVariables
): string {
  const escapedTemplate = escapeHtml(bodyTemplate);
  const rendered = replaceMergeTokens(escapedTemplate, vars, true);
  const htmlBody = rendered.replace(/\r?\n/g, "<br />");
  return `<div>${htmlBody}<hr style="margin-top:24px;border:none;border-top:1px solid #eceae4;" /><p style="font-size:12px;color:#5b5f66;">${escapeHtml(UNSUBSCRIBE_NOTE)}</p></div>`;
}

export function checkLeadEmailEligibility(lead: {
  email: string | null;
  consent_contact: boolean;
  email_opt_out: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (!lead.email || !lead.email.trim()) {
    return { ok: false, reason: "Lead does not have an email address." };
  }
  if (!lead.consent_contact) {
    return {
      ok: false,
      reason: "Lead has not consented to contact.",
    };
  }
  if (lead.email_opt_out) {
    return { ok: false, reason: "Lead has opted out of email." };
  }
  return { ok: true };
}

export function isAllowedRecipientInDev(
  email: string,
  nodeEnv: string | undefined,
  allowlistEnv: string | undefined
): boolean {
  if (nodeEnv === "production") {
    return true;
  }

  const normalized = email.trim().toLowerCase();
  if (normalized.endsWith("@example.com")) {
    return true;
  }

  const allowlist = (allowlistEnv ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return allowlist.includes(normalized);
}
