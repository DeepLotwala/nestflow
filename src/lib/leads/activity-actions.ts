"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ActivityFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"type" | "body", string>>;
};

const addActivitySchema = z.object({
  leadId: z.string().uuid("Invalid lead ID."),
  type: z.enum(["note", "call", "email"], {
    message: "Select Note, Call, or Email.",
  }),
  body: z
    .string()
    .trim()
    .min(1, "Enter details for this activity.")
    .max(2000, "Details must be 2000 characters or fewer."),
});

export async function addActivityAction(
  _prevState: ActivityFormState,
  formData: FormData
): Promise<ActivityFormState> {
  const parsed = addActivitySchema.safeParse({
    leadId: formData.get("leadId"),
    type: formData.get("type"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: {
        type: flattened.type?.[0],
        body: flattened.body?.[0],
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "You must be signed in to log an activity.",
    };
  }

  const { leadId, type, body } = parsed.data;

  // Verify access under RLS and check first_contacted_at on the server.
  const { data: lead, error: leadErr } = await supabase
    .from("leads")
    .select("id, first_contacted_at")
    .eq("id", leadId)
    .single<{ id: string; first_contacted_at: string | null }>();

  if (leadErr || !lead) {
    return {
      status: "error",
      message: "Lead not found or you do not have access.",
    };
  }

  const { error: insertErr } = await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: user.id,
    type,
    body,
  });

  if (insertErr) {
    return {
      status: "error",
      message: "Could not save activity. Please try again.",
    };
  }

  // Server-side rule: first call or email sets first_contacted_at if empty.
  if ((type === "call" || type === "email") && !lead.first_contacted_at) {
    const now = new Date().toISOString();
    await supabase
      .from("leads")
      .update({
        first_contacted_at: now,
        updated_at: now,
      })
      .eq("id", leadId);
  }

  revalidatePath(`/leads/${leadId}`);

  return {
    status: "success",
    message: "Activity logged.",
  };
}
