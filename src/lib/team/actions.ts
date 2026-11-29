"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "../supabase/admin";
import { requireUserProfile } from "../supabase/profile";
import { generateTemporaryPassword } from "./password";
import {
  addMemberSchema,
  changePasswordSchema,
  deactivateMemberSchema,
  toggleAcceptsLeadsSchema,
} from "./schema";

export type AddTeamMemberResult =
  | {
      ok: true;
      temporaryPassword: string;
      member: {
        id: string;
        fullName: string;
        email: string;
        role: "agent" | "admin";
      };
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<"fullName" | "email" | "role", string>>;
    };

export type TeamActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function addTeamMemberAction(
  formData: FormData,
): Promise<AddTeamMemberResult> {
  const { profile } = await requireUserProfile("/team");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can add team members." };
  }

  // Extract only allowed fields; any team_id sent in the form is ignored.
  const rawInput = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? ""),
  };

  const parsed = addMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"fullName" | "email" | "role", string>> =
      {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "fullName" || key === "email" || key === "role") {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid member details.",
      fieldErrors,
    };
  }

  const email = parsed.data.email.toLowerCase();
  const temporaryPassword = generateTemporaryPassword();
  const admin = createAdminClient();

  const { data, error: createError } = await admin.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    app_metadata: {
      team_id: profile.teamId,
      role: parsed.data.role,
    },
    user_metadata: {
      full_name: parsed.data.fullName,
    },
  });

  if (createError || !data.user) {
    const message = createError?.message ?? "Failed to create team member.";
    return {
      ok: false,
      error: message.toLowerCase().includes("already")
        ? "A user with this email already exists."
        : message,
    };
  }

  revalidatePath("/team");
  revalidatePath("/leads");
  revalidatePath("/tasks");

  return {
    ok: true,
    temporaryPassword,
    member: {
      id: data.user.id,
      fullName: parsed.data.fullName,
      email,
      role: parsed.data.role,
    },
  };
}

export async function toggleAcceptsLeadsAction(input: {
  memberId: string;
  acceptsLeads: boolean;
}): Promise<TeamActionResult> {
  const { supabase, profile } = await requireUserProfile("/team");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can update team members." };
  }

  const parsed = toggleAcceptsLeadsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ accepts_leads: parsed.data.acceptsLeads })
    .eq("id", parsed.data.memberId)
    .eq("team_id", profile.teamId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/team");
  return { ok: true };
}

export async function deactivateMemberAction(input: {
  memberId: string;
}): Promise<TeamActionResult> {
  const { supabase, profile } = await requireUserProfile("/team");

  if (profile.role !== "admin" || !profile.teamId) {
    return { ok: false, error: "Only team admins can deactivate members." };
  }

  const parsed = deactivateMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid member ID.",
    };
  }

  if (parsed.data.memberId === profile.id) {
    return { ok: false, error: "You cannot deactivate your own account." };
  }

  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", parsed.data.memberId)
    .eq("team_id", profile.teamId)
    .single<{ id: string; role: "admin" | "agent" }>();

  if (targetError || !target) {
    return { ok: false, error: "Team member not found." };
  }

  const admin = createAdminClient();

  if (target.role === "admin") {
    const { data: teamAdmins, error: adminsError } = await supabase
      .from("profiles")
      .select("id")
      .eq("team_id", profile.teamId)
      .eq("role", "admin");

    if (adminsError) {
      return { ok: false, error: "Unable to verify remaining admins." };
    }

    const otherAdminIds = (teamAdmins ?? [])
      .map((row) => row.id)
      .filter((id) => id !== target.id);

    let activeOtherAdmins = 0;
    const now = Date.now();
    for (const adminId of otherAdminIds) {
      const { data: userRes } = await admin.auth.admin.getUserById(adminId);
      const bannedUntil = (
        userRes?.user as { banned_until?: string | null } | undefined
      )?.banned_until;
      const isBanned =
        Boolean(bannedUntil) && new Date(bannedUntil!).getTime() > now;
      if (!isBanned) {
        activeOtherAdmins += 1;
      }
    }

    if (activeOtherAdmins === 0) {
      return {
        ok: false,
        error: "Cannot deactivate the last active admin in the team.",
      };
    }
  }

  const { error: banError } = await admin.auth.admin.updateUserById(
    parsed.data.memberId,
    { ban_duration: "876000h" },
  );

  if (banError) {
    return { ok: false, error: banError.message };
  }

  await supabase
    .from("profiles")
    .update({ accepts_leads: false })
    .eq("id", parsed.data.memberId)
    .eq("team_id", profile.teamId);

  revalidatePath("/team");
  return { ok: true };
}

export async function changePasswordAction(input: {
  newPassword: string;
  confirmPassword: string;
}): Promise<TeamActionResult> {
  const { supabase } = await requireUserProfile("/settings");

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid password.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
