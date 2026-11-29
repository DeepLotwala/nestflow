"use server";

import { revalidatePath } from "next/cache";
import {
  createTaskSchema,
  reassignTaskSchema,
  toggleTaskSchema,
} from "@/lib/tasks/schema";
import { createClient } from "@/lib/supabase/server";

export type TaskFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"title" | "dueAt", string>>;
};

export async function createTaskAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  if (formData.has("team_id") || formData.has("teamId")) {
    return { status: "error", message: "Unexpected team field in request." };
  }

  const payload: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION_")) continue;
    payload[key] = typeof value === "string" ? value : "";
  }

  const parsed = createTaskSchema.safeParse(payload);
  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: {
        title: flattened.title?.[0],
        dueAt: flattened.dueAt?.[0],
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  // Load profile and lead in parallel through the user's own session; fail if lead is not visible.
  const [{ data: profile, error: profileErr }, { data: lead, error: leadErr }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("team_id")
        .eq("id", user.id)
        .single<{ team_id: string }>(),
      supabase
        .from("leads")
        .select("id")
        .eq("id", parsed.data.leadId)
        .single<{ id: string }>(),
    ]);

  if (profileErr || !profile) {
    return { status: "error", message: "Team profile not found." };
  }

  if (leadErr || !lead) {
    return {
      status: "error",
      message: "Lead not found or you do not have access.",
    };
  }

  const dueIso = new Date(parsed.data.dueAt).toISOString();

  const { error: insertErr } = await supabase.from("tasks").insert({
    team_id: profile.team_id,
    lead_id: lead.id,
    assigned_to: user.id,
    title: parsed.data.title,
    due_at: dueIso,
  });

  if (insertErr) {
    return {
      status: "error",
      message: "Could not create task. Please try again.",
    };
  }

  revalidatePath(`/leads/${lead.id}`);
  revalidatePath("/tasks");

  return { status: "success", message: "Follow-up task added." };
}

export async function toggleTaskAction(input: {
  taskId: string;
  complete: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = toggleTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid task request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .select("id, title, lead_id, completed_at")
    .eq("id", parsed.data.taskId)
    .single<{
      id: string;
      title: string;
      lead_id: string | null;
      completed_at: string | null;
    }>();

  if (taskErr || !task) {
    return { ok: false, error: "Task not found or you do not have access." };
  }

  const nextCompletedAt = parsed.data.complete
    ? new Date().toISOString()
    : null;

  const { error: updateErr } = await supabase
    .from("tasks")
    .update({ completed_at: nextCompletedAt })
    .eq("id", task.id);

  if (updateErr) {
    return { ok: false, error: "Could not update task." };
  }

  if (parsed.data.complete && task.lead_id) {
    await supabase.from("activities").insert({
      lead_id: task.lead_id,
      user_id: user.id,
      type: "system",
      body: `Completed task: ${task.title}`,
    });
  }

  if (task.lead_id) {
    revalidatePath(`/leads/${task.lead_id}`);
  }
  revalidatePath("/tasks");

  return { ok: true };
}

export async function reassignTaskAction(input: {
  taskId: string;
  assignedTo: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = reassignTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid task reassignment request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", user.id)
    .single<{ team_id: string; role: "admin" | "agent" }>();

  if (!profile || profile.role !== "admin") {
    return { ok: false, error: "Only admins can reassign tasks." };
  }

  const { data: member } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", parsed.data.assignedTo)
    .eq("team_id", profile.team_id)
    .maybeSingle<{ id: string }>();

  if (!member) {
    return { ok: false, error: "Selected team member not found." };
  }

  const { data: task, error: updateErr } = await supabase
    .from("tasks")
    .update({ assigned_to: member.id })
    .eq("id", parsed.data.taskId)
    .select("lead_id")
    .single<{ lead_id: string | null }>();

  if (updateErr || !task) {
    return { ok: false, error: "Could not reassign task." };
  }

  if (task.lead_id) {
    revalidatePath(`/leads/${task.lead_id}`);
  }
  revalidatePath("/tasks");

  return { ok: true };
}
