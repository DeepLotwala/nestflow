import { z } from "zod";

export const addMemberSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required.")
      .max(120, "Full name must be 120 characters or fewer."),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(254, "Email must be 254 characters or fewer."),
    role: z.enum(["agent", "admin"], {
      message: "Role must be agent or admin.",
    }),
  })
  .strict();

export const toggleAcceptsLeadsSchema = z
  .object({
    memberId: z.string().uuid("Invalid member ID."),
    acceptsLeads: z.boolean(),
  })
  .strict();

export const deactivateMemberSchema = z
  .object({
    memberId: z.string().uuid("Invalid member ID."),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
