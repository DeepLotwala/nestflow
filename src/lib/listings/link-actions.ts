"use server";

import { revalidatePath } from "next/cache";
import { linkListingSchema } from "@/lib/listings/link-schema";
import { createClient } from "@/lib/supabase/server";

export type LinkListingState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldError?: string;
};

export async function linkListingAction(
  _prevState: LinkListingState,
  formData: FormData
): Promise<LinkListingState> {
  if (formData.has("team_id") || formData.has("teamId")) {
    return { status: "error", message: "Unexpected team field in request." };
  }

  const payload: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION_")) continue;
    payload[key] = typeof value === "string" ? value : "";
  }

  const parsed = linkListingSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Select a valid listing to link.",
      fieldError: parsed.error.issues[0]?.message,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  const { leadId, listingId } = parsed.data;

  // Verify both lead and listing are visible to the current user via RLS and belong to the same team.
  const [{ data: lead, error: leadErr }, { data: listing, error: listingErr }] =
    await Promise.all([
      supabase
        .from("leads")
        .select("id, team_id")
        .eq("id", leadId)
        .single<{ id: string; team_id: string }>(),
      supabase
        .from("listings")
        .select("id, team_id, address")
        .eq("id", listingId)
        .single<{ id: string; team_id: string; address: string }>(),
    ]);

  if (leadErr || !lead || listingErr || !listing) {
    return {
      status: "error",
      message: "Lead or listing not found or you do not have access.",
    };
  }

  if (lead.team_id !== listing.team_id) {
    return {
      status: "error",
      message: "Lead and listing must belong to the same team.",
    };
  }

  const { error: insertErr } = await supabase.from("lead_listings").insert({
    lead_id: lead.id,
    listing_id: listing.id,
  });

  if (insertErr) {
    if (insertErr.code === "23505") {
      return { status: "success", message: "Listing is already linked." };
    }
    return { status: "error", message: "Could not link listing." };
  }

  await supabase.from("activities").insert({
    lead_id: lead.id,
    user_id: user.id,
    type: "system",
    body: `Linked listing: ${listing.address}`,
  });

  revalidatePath(`/leads/${lead.id}`);

  return { status: "success", message: "Listing linked." };
}

export async function unlinkListingAction(input: {
  leadId: string;
  listingId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = linkListingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid unlink request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const { leadId, listingId } = parsed.data;

  const [{ data: lead, error: leadErr }, { data: listing, error: listingErr }] =
    await Promise.all([
      supabase
        .from("leads")
        .select("id, team_id")
        .eq("id", leadId)
        .single<{ id: string; team_id: string }>(),
      supabase
        .from("listings")
        .select("id, team_id, address")
        .eq("id", listingId)
        .single<{ id: string; team_id: string; address: string }>(),
    ]);

  if (leadErr || !lead || listingErr || !listing) {
    return {
      ok: false,
      error: "Lead or listing not found or you do not have access.",
    };
  }

  const { error: deleteErr } = await supabase
    .from("lead_listings")
    .delete()
    .eq("lead_id", lead.id)
    .eq("listing_id", listing.id);

  if (deleteErr) {
    return { ok: false, error: "Could not unlink listing." };
  }

  await supabase.from("activities").insert({
    lead_id: lead.id,
    user_id: user.id,
    type: "system",
    body: `Unlinked listing: ${listing.address}`,
  });

  revalidatePath(`/leads/${lead.id}`);

  return { ok: true };
}
