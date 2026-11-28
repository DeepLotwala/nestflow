import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalBudget = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined || val === "") {
      return undefined;
    }
    const num = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(num) || num < 0 || num > 100_000_000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid amount between $0 and $100,000,000.",
      });
      return z.NEVER;
    }
    return num;
  });

// Strict schema: rejects any unexpected fields such as team_id or role.
export const publicCaptureSchema = z
  .object({
    type: z.enum(["buyer", "seller", "relocation", "other"]),
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120, "Full name must be 120 characters or fewer."),
    email: z
      .string()
      .trim()
      .max(160, "Email must be 160 characters or fewer.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined))
      .refine((v) => !v || z.string().email().safeParse(v).success, {
        message: "Enter a valid email address.",
      }),
    phone: optionalText(30).refine(
      (v) => !v || /^[+()\-.\s\d]{7,30}$/.test(v),
      "Enter a valid phone number."
    ),
    budgetMin: optionalBudget,
    budgetMax: optionalBudget,
    timeline: optionalText(120),
    areaOfInterest: optionalText(160),
    consentContact: z.boolean().refine((v) => v === true, {
      message: "Please confirm you consent to be contacted.",
    }),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.email && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["email"],
        message: "Provide at least an email address or a phone number.",
      });
    }
    if (
      data.budgetMin !== undefined &&
      data.budgetMax !== undefined &&
      data.budgetMax < data.budgetMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["budgetMax"],
        message: "Maximum budget must be at least minimum budget.",
      });
    }
  });

export type PublicCaptureInput = z.infer<typeof publicCaptureSchema>;
