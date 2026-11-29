import { z } from "zod";

export const createTaskSchema = z
  .object({
    leadId: z.string().uuid("Invalid lead ID."),
    title: z
      .string()
      .trim()
      .min(2, "Task title must be at least 2 characters.")
      .max(160, "Task title must be 160 characters or fewer."),
    dueAt: z
      .string()
      .trim()
      .min(1, "Select a due date and time.")
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Enter a valid due date and time.",
      }),
  })
  .strict();

export const toggleTaskSchema = z
  .object({
    taskId: z.string().uuid("Invalid task ID."),
    complete: z.boolean(),
  })
  .strict();

export const reassignTaskSchema = z
  .object({
    taskId: z.string().uuid("Invalid task ID."),
    assignedTo: z.string().uuid("Select a valid team member."),
  })
  .strict();
