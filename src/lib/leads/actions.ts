"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { leadSchema } from "@/lib/leads/schema";
import { createClient } from "@/lib/supabase/server";

export type LeadFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<
    Record<
      | "type"
      | "fullName"
      | "email"
      | "phone"
      | "budgetMin"
      | "budgetMax"
      | "timeline"
      | "areaOfInterest"
      | "source"
      | "stageId"
      | "assignedTo",
      string
    >
  >;
};

function extractLeadPayload(formData: FormData): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION_") || key === "id") {
      continue;
    }
    payload[key] = typeof value === "string" ? value : "";
  }
  return payload;
}

function mapFieldErrors(error: z.ZodError): LeadFormState["fieldErrors"] {
  const fieldErrors: NonNullable<LeadFormState["fieldErrors"]> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in fieldErrors)) {
      fieldErrors[key as keyof NonNullable<LeadFormState["fieldErrors"]>] =
        issue.message;
    }
  }
  return fieldErrors;
}

async function resolveAssignedAgent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  role: "admin" | "agent",
  userId: string,
  teamId: string,
  requestedAssignedTo: string | null
): Promise<
  { ok: true; assignedTo: string | null } | { ok: false; error: string }
> {
  if (role === "agent") {
    if (requestedAssignedTo && requestedAssignedTo !== userId) {
      return {
        ok: false,
        error: "Agents can only assign leads to themselves.",
      };
    }
    return { ok: true, assignedTo: userId };
  }

  if (!requestedAssignedTo) {
    return { ok: true, assignedTo: null };
  }

  const { data: member } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", requestedAssignedTo)
    .eq("team_id", teamId)
    .maybeSingle<{ id: string }>();

  if (!member) {
    return { ok: false, error: "Selected agent is not in your team." };
  }

  return { ok: true, assignedTo: member.id };
}

export async function createLeadAction(
  _prevState: LeadFormState,
  formData: FormData
): Promise<LeadFormState> {
  if (formData.has("team_id") || formData.has("teamId")) {
    return {
      status: "error",
      message: "Unexpected team field in request.",
    };
  }

  const parsed = leadSchema.safeParse(extractLeadPayload(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: mapFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", user.id)
    .single<{ team_id: string; role: "admin" | "agent" }>();

  if (profileErr || !profile) {
    return { status: "error", message: "Team profile not found." };
  }

  const assignResult = await resolveAssignedAgent(
    supabase,
    profile.role,
    user.id,
    profile.team_id,
    parsed.data.assignedTo
  );
  if (!assignResult.ok) {
    return {
      status: "error",
      message: assignResult.error,
      fieldErrors: { assignedTo: assignResult.error },
    };
  }

  if (parsed.data.stageId) {
    const { data: stage } = await supabase
      .from("pipeline_stages")
      .select("id")
      .eq("id", parsed.data.stageId)
      .maybeSingle<{ id: string }>();
    if (!stage) {
      return {
        status: "error",
        message: "Selected stage was not found.",
        fieldErrors: { stageId: "Select a valid stage." },
      };
    }
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("leads")
    .insert({
      team_id: profile.team_id,
      type: parsed.data.type,
      full_name: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      budget_min: parsed.data.budgetMin,
      budget_max: parsed.data.budgetMax,
      timeline: parsed.data.timeline,
      area_of_interest: parsed.data.areaOfInterest,
      source: parsed.data.source,
      stage_id: parsed.data.stageId,
      assigned_to: assignResult.assignedTo,
    })
    .select("id")
    .single<{ id: string }>();

  if (insertErr || !inserted) {
    return {
      status: "error",
      message: "Could not create lead. Please try again.",
    };
  }

  revalidatePath("/leads");
  revalidatePath("/pipeline");
  redirect(`/leads/${inserted.id}`);
}

export async function updateLeadAction(
  _prevState: LeadFormState,
  formData: FormData
): Promise<LeadFormState> {
  if (formData.has("team_id") || formData.has("teamId")) {
    return {
      status: "error",
      message: "Unexpected team field in request.",
    };
  }

  const idParsed = z.string().uuid().safeParse(formData.get("id"));
  if (!idParsed.success) {
    return { status: "error", message: "Invalid lead ID." };
  }

  const parsed = leadSchema.safeParse(extractLeadPayload(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: mapFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", user.id)
    .single<{ team_id: string; role: "admin" | "agent" }>();

  if (profileErr || !profile) {
    return { status: "error", message: "Team profile not found." };
  }

  const assignResult = await resolveAssignedAgent(
    supabase,
    profile.role,
    user.id,
    profile.team_id,
    parsed.data.assignedTo
  );
  if (!assignResult.ok) {
    return {
      status: "error",
      message: assignResult.error,
      fieldErrors: { assignedTo: assignResult.error },
    };
  }

  if (parsed.data.stageId) {
    const { data: stage } = await supabase
      .from("pipeline_stages")
      .select("id")
      .eq("id", parsed.data.stageId)
      .maybeSingle<{ id: string }>();
    if (!stage) {
      return {
        status: "error",
        message: "Selected stage was not found.",
        fieldErrors: { stageId: "Select a valid stage." },
      };
    }
  }

  const leadId = idParsed.data;
  const { error: updateErr } = await supabase
    .from("leads")
    .update({
      type: parsed.data.type,
      full_name: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      budget_min: parsed.data.budgetMin,
      budget_max: parsed.data.budgetMax,
      timeline: parsed.data.timeline,
      area_of_interest: parsed.data.areaOfInterest,
      source: parsed.data.source,
      stage_id: parsed.data.stageId,
      assigned_to: assignResult.assignedTo,
      updated_at: new Date().toISOString(),
    })
    .eq("id", leadId);

  if (updateErr) {
    return {
      status: "error",
      message: "Could not update lead. Please try again.",
    };
  }

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/pipeline");
  redirect(`/leads/${leadId}`);
}
