"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const moveStageSchema = z.object({
  leadId: z.string().uuid("Invalid lead ID."),
  stageId: z.string().uuid("Invalid stage ID."),
});

export type MoveStageResult = { ok: true } | { ok: false; error: string };

type LeadLookup = {
  id: string;
  stage_id: string | null;
  pipeline_stages: { name: string } | { name: string }[] | null;
};

type StageLookup = {
  id: string;
  name: string;
};

export async function moveLeadStageAction(input: {
  leadId: string;
  stageId: string;
}): Promise<MoveStageResult> {
  const parsed = moveStageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid stage move request.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in to move a lead." };
  }

  const { leadId, stageId } = parsed.data;

  // Verify both the lead and target stage are accessible under RLS.
  const [
    { data: lead, error: leadErr },
    { data: targetStage, error: stageErr },
  ] = await Promise.all([
    supabase
      .from("leads")
      .select("id, stage_id, pipeline_stages(name)")
      .eq("id", leadId)
      .single<LeadLookup>(),
    supabase
      .from("pipeline_stages")
      .select("id, name")
      .eq("id", stageId)
      .single<StageLookup>(),
  ]);

  if (leadErr || !lead) {
    return { ok: false, error: "Lead not found or you do not have access." };
  }

  if (stageErr || !targetStage) {
    return { ok: false, error: "Target stage not found." };
  }

  if (lead.stage_id === stageId) {
    return { ok: true };
  }

  const fromStageName = lead.pipeline_stages
    ? Array.isArray(lead.pipeline_stages)
      ? (lead.pipeline_stages[0]?.name ?? null)
      : lead.pipeline_stages.name
    : null;

  const { error: updateErr } = await supabase
    .from("leads")
    .update({
      stage_id: stageId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", leadId);

  if (updateErr) {
    return { ok: false, error: "Could not update lead stage." };
  }

  const { error: activityErr } = await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: user.id,
    type: "status_change",
    body: `Moved from ${fromStageName ?? "Unstaged"} to ${targetStage.name}`,
  });

  if (activityErr) {
    return {
      ok: false,
      error: "Stage updated, but failed to log status change activity.",
    };
  }

  revalidatePath("/pipeline");
  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);

  return { ok: true };
}
