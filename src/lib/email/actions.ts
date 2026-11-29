"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "../demo";
import { checkRateLimit } from "../rate-limit";
import { requireUserProfile } from "../supabase/profile";
import {
  deleteEmailTemplateSchema,
  emailTemplateSchema,
  sendLeadEmailSchema,
  toggleEmailOptOutSchema,
} from "./schema";
import {
  checkLeadEmailEligibility,
  isAllowedRecipientInDev,
  renderEmailHtml,
  renderEmailPlainText,
  renderEmailSubject,
} from "./templates";

export type EmailActionResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<"name" | "subject" | "body", string>>;
    };

export async function createEmailTemplateAction(input: {
  name: string;
  subject: string;
  body: string;
}): Promise<EmailActionResult> {
  const { supabase, profile } = await requireUserProfile("/templates");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can create email templates." };
  }

  const parsed = emailTemplateSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"name" | "subject" | "body", string>> =
      {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "name" || key === "subject" || key === "body") {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid template.",
      fieldErrors,
    };
  }

  const { error } = await supabase.from("email_templates").insert({
    team_id: profile.teamId,
    name: parsed.data.name,
    subject: parsed.data.subject,
    body: parsed.data.body,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/templates");
  return { ok: true };
}

export async function updateEmailTemplateAction(
  id: string,
  input: { name: string; subject: string; body: string }
): Promise<EmailActionResult> {
  const { supabase, profile } = await requireUserProfile("/templates");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can edit email templates." };
  }

  const idCheck = deleteEmailTemplateSchema.safeParse({ id });
  if (!idCheck.success) {
    return { ok: false, error: "Invalid template ID." };
  }

  const parsed = emailTemplateSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"name" | "subject" | "body", string>> =
      {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "name" || key === "subject" || key === "body") {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid template.",
      fieldErrors,
    };
  }

  const { error } = await supabase
    .from("email_templates")
    .update({
      name: parsed.data.name,
      subject: parsed.data.subject,
      body: parsed.data.body,
      updated_at: new Date().toISOString(),
    })
    .eq("id", idCheck.data.id)
    .eq("team_id", profile.teamId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/templates");
  return { ok: true };
}

export async function deleteEmailTemplateAction(
  id: string
): Promise<EmailActionResult> {
  const { supabase, profile } = await requireUserProfile("/templates");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can delete email templates." };
  }

  const parsed = deleteEmailTemplateSchema.safeParse({ id });
  if (!parsed.success) {
    return { ok: false, error: "Invalid template ID." };
  }

  const { error } = await supabase
    .from("email_templates")
    .delete()
    .eq("id", parsed.data.id)
    .eq("team_id", profile.teamId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/templates");
  return { ok: true };
}

export async function toggleLeadEmailOptOutAction(input: {
  leadId: string;
  emailOptOut: boolean;
}): Promise<EmailActionResult> {
  const parsed = toggleEmailOptOutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid opt-out request." };
  }

  const { supabase } = await requireUserProfile(`/leads/${parsed.data.leadId}`);

  const { error } = await supabase
    .from("leads")
    .update({ email_opt_out: parsed.data.emailOptOut })
    .eq("id", parsed.data.leadId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/leads/${parsed.data.leadId}`);
  return { ok: true };
}

type LeadEmailRow = {
  id: string;
  full_name: string;
  email: string | null;
  area_of_interest: string | null;
  consent_contact: boolean;
  email_opt_out: boolean;
  first_contacted_at: string | null;
};

type TemplateRow = {
  id: string;
  name: string;
  subject: string;
  body: string;
};

export async function sendLeadEmailAction(input: {
  leadId: string;
  templateId: string;
}): Promise<EmailActionResult> {
  const parsed = sendLeadEmailSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid email request.",
    };
  }

  const { supabase, profile } = await requireUserProfile(
    `/leads/${parsed.data.leadId}`
  );

  // Per-user rate limit: max 10 emails per minute.
  const rate = checkRateLimit(`send-email:${profile.id}`, 10, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Too many emails sent. Please wait ${rate.retryAfterSeconds}s and try again.`,
    };
  }

  if (isDemoMode()) {
    return {
      ok: false,
      error: "Email sending is disabled in demo mode.",
    };
  }

  // Load lead through the user's RLS session.
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select(
      "id, full_name, email, area_of_interest, consent_contact, email_opt_out, first_contacted_at"
    )
    .eq("id", parsed.data.leadId)
    .maybeSingle<LeadEmailRow>();

  if (leadError || !lead) {
    return { ok: false, error: "Lead not found or not accessible." };
  }

  const eligibility = checkLeadEmailEligibility(lead);
  if (!eligibility.ok) {
    return { ok: false, error: eligibility.reason };
  }

  const recipientEmail = lead.email!.trim();
  if (
    !isAllowedRecipientInDev(
      recipientEmail,
      process.env.NODE_ENV,
      process.env.EMAIL_ALLOWLIST
    )
  ) {
    return {
      ok: false,
      error:
        "In development, emails can only be sent to @example.com addresses or addresses in EMAIL_ALLOWLIST.",
    };
  }

  const { data: template, error: templateError } = await supabase
    .from("email_templates")
    .select("id, name, subject, body")
    .eq("id", parsed.data.templateId)
    .maybeSingle<TemplateRow>();

  if (templateError || !template) {
    return { ok: false, error: "Email template not found." };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error: "RESEND_API_KEY is not configured on the server.",
    };
  }

  const vars = {
    leadName: lead.full_name,
    agentName: profile.fullName,
    area: lead.area_of_interest?.trim() || "your area",
  };

  const renderedSubject = renderEmailSubject(template.subject, vars);
  const renderedHtml = renderEmailHtml(template.body, vars);
  const renderedText = renderEmailPlainText(template.body, vars);
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "NestFlow <onboarding@resend.dev>";

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [recipientEmail],
      subject: renderedSubject,
      html: renderedHtml,
      text: renderedText,
    }),
  });

  if (!resendResponse.ok) {
    const errText = await resendResponse.text().catch(() => "");
    return {
      ok: false,
      error: errText
        ? `Failed to send email via Resend: ${errText}`
        : "Failed to send email via Resend.",
    };
  }

  const { error: activityError } = await supabase.from("activities").insert({
    lead_id: lead.id,
    user_id: profile.id,
    type: "email",
    body: `Sent "${renderedSubject}" using template "${template.name}"`,
  });

  if (activityError) {
    return { ok: false, error: activityError.message };
  }

  if (!lead.first_contacted_at) {
    await supabase
      .from("leads")
      .update({ first_contacted_at: new Date().toISOString() })
      .eq("id", lead.id);
  }

  revalidatePath(`/leads/${lead.id}`);
  revalidatePath("/dashboard");
  return { ok: true };
}
