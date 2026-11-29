import { z } from "zod";

export const emailTemplateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Template name is required.")
      .max(100, "Template name must be 100 characters or fewer."),
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required.")
      .max(200, "Subject must be 200 characters or fewer."),
    body: z
      .string()
      .trim()
      .min(1, "Email body is required.")
      .max(5000, "Email body must be 5,000 characters or fewer."),
  })
  .strict();

export const deleteEmailTemplateSchema = z
  .object({
    id: z.string().uuid("Invalid template ID."),
  })
  .strict();

export const sendLeadEmailSchema = z
  .object({
    leadId: z.string().uuid("Invalid lead ID."),
    templateId: z.string().uuid("Please select an email template."),
  })
  .strict();

export const toggleEmailOptOutSchema = z
  .object({
    leadId: z.string().uuid("Invalid lead ID."),
    emailOptOut: z.boolean(),
  })
  .strict();
