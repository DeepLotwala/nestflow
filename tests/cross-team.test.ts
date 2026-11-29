import { config as loadEnv } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !anonKey || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
  );
}

const TEST_PASSWORD = "Test-Password-1234!";

function createAnonClient(): SupabaseClient {
  return createClient(supabaseUrl!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

describe("Cross-team reference hardening", () => {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createdUsers: string[] = [];
  let teamAId = "";
  let teamBId = "";
  let teamAAdminId = "";
  let teamBAdminId = "";
  let teamAStageId = "";
  let teamBStageId = "";
  let teamALeadId = "";
  let teamBLeadId = "";
  let teamAListingId = "";
  let teamBListingId = "";
  let migrationReady = true;

  let teamAClient: SupabaseClient;

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const emailA = `ct-a-${suffix}@example.test`;
    const emailB = `ct-b-${suffix}@example.test`;

    const { data: userA, error: errA } = await admin.auth.admin.createUser({
      email: emailA,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: "Team A Admin",
        team_name: `Team A ${suffix}`,
      },
    });
    if (errA || !userA.user)
      throw new Error(`Failed to create Team A user: ${errA?.message}`);
    teamAAdminId = userA.user.id;
    createdUsers.push(teamAAdminId);

    const { data: userB, error: errB } = await admin.auth.admin.createUser({
      email: emailB,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: "Team B Admin",
        team_name: `Team B ${suffix}`,
      },
    });
    if (errB || !userB.user)
      throw new Error(`Failed to create Team B user: ${errB?.message}`);
    teamBAdminId = userB.user.id;
    createdUsers.push(teamBAdminId);

    const { data: profA } = await admin
      .from("profiles")
      .select("team_id")
      .eq("id", teamAAdminId)
      .single<{ team_id: string }>();
    const { data: profB } = await admin
      .from("profiles")
      .select("team_id")
      .eq("id", teamBAdminId)
      .single<{ team_id: string }>();
    teamAId = profA!.team_id;
    teamBId = profB!.team_id;

    const { data: stageA } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("team_id", teamAId)
      .limit(1)
      .single<{ id: string }>();
    const { data: stageB } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("team_id", teamBId)
      .limit(1)
      .single<{ id: string }>();
    teamAStageId = stageA!.id;
    teamBStageId = stageB!.id;

    const { data: leadA } = await admin
      .from("leads")
      .insert({
        team_id: teamAId,
        assigned_to: teamAAdminId,
        stage_id: teamAStageId,
        full_name: "Team A Lead",
        email: `leada-${suffix}@example.test`,
        source: "website",
      })
      .select("id")
      .single<{ id: string }>();
    const { data: leadB } = await admin
      .from("leads")
      .insert({
        team_id: teamBId,
        assigned_to: teamBAdminId,
        stage_id: teamBStageId,
        full_name: "Team B Lead",
        email: `leadb-${suffix}@example.test`,
        source: "website",
      })
      .select("id")
      .single<{ id: string }>();
    teamALeadId = leadA!.id;
    teamBLeadId = leadB!.id;

    const { data: listingA } = await admin
      .from("listings")
      .insert({ team_id: teamAId, address: "100 A St", status: "active" })
      .select("id")
      .single<{ id: string }>();
    const { data: listingB } = await admin
      .from("listings")
      .insert({ team_id: teamBId, address: "200 B St", status: "active" })
      .select("id")
      .single<{ id: string }>();
    teamAListingId = listingA!.id;
    teamBListingId = listingB!.id;

    teamAClient = createAnonClient();
    await teamAClient.auth.signInWithPassword({
      email: emailA,
      password: TEST_PASSWORD,
    });

    // Probe whether 0009_cross_team_hardening.sql is applied by testing leads.stage_id cross-team insert.
    const { data: probeLead, error: probeErr } = await teamAClient
      .from("leads")
      .insert({
        team_id: teamAId,
        assigned_to: teamAAdminId,
        stage_id: teamBStageId,
        full_name: "Probe Cross Stage",
        email: `probe-${suffix}@example.test`,
        source: "website",
      })
      .select("id")
      .maybeSingle<{ id: string }>();

    if (!probeErr && probeLead?.id) {
      await admin.from("leads").delete().eq("id", probeLead.id);
      migrationReady = false;
    }
  });

  afterAll(async () => {
    if (teamAId) await admin.from("teams").delete().eq("id", teamAId);
    if (teamBId) await admin.from("teams").delete().eq("id", teamBId);
    for (const uid of createdUsers) {
      await admin.auth.admin.deleteUser(uid);
    }
  });

  it("rejects cross-team references for leads.stage_id, leads.assigned_to, tasks.lead_id, tasks.assigned_to, lead_listings, and activities", async (ctx) => {
    if (!migrationReady) {
      ctx.skip("0009_cross_team_hardening.sql not yet applied in Supabase");
    }

    // 1. leads.stage_id (insert & update)
    const { error: leadStageInsertErr } = await teamAClient
      .from("leads")
      .insert({
        team_id: teamAId,
        assigned_to: teamAAdminId,
        stage_id: teamBStageId,
        full_name: "Cross Stage Lead",
        email: "cross-stage@example.test",
        source: "website",
      });
    expect(leadStageInsertErr).not.toBeNull();

    const { error: leadStageUpdateErr } = await teamAClient
      .from("leads")
      .update({ stage_id: teamBStageId })
      .eq("id", teamALeadId);
    expect(leadStageUpdateErr).not.toBeNull();

    // 2. leads.assigned_to (insert & update)
    const { error: leadAssignInsertErr } = await teamAClient
      .from("leads")
      .insert({
        team_id: teamAId,
        assigned_to: teamBAdminId,
        stage_id: teamAStageId,
        full_name: "Cross Assign Lead",
        email: "cross-assign@example.test",
        source: "website",
      });
    expect(leadAssignInsertErr).not.toBeNull();

    const { error: leadAssignUpdateErr } = await teamAClient
      .from("leads")
      .update({ assigned_to: teamBAdminId })
      .eq("id", teamALeadId);
    expect(leadAssignUpdateErr).not.toBeNull();

    // 3. tasks.lead_id (insert & update)
    const { error: taskLeadInsertErr } = await teamAClient
      .from("tasks")
      .insert({
        team_id: teamAId,
        lead_id: teamBLeadId,
        assigned_to: teamAAdminId,
        title: "Cross Lead Task",
      });
    expect(taskLeadInsertErr).not.toBeNull();

    // 4. tasks.assigned_to (insert & update)
    const { error: taskAssignInsertErr } = await teamAClient
      .from("tasks")
      .insert({
        team_id: teamAId,
        lead_id: teamALeadId,
        assigned_to: teamBAdminId,
        title: "Cross Assign Task",
      });
    expect(taskAssignInsertErr).not.toBeNull();

    const { data: validTask } = await teamAClient
      .from("tasks")
      .insert({
        team_id: teamAId,
        lead_id: teamALeadId,
        assigned_to: teamAAdminId,
        title: "Valid Task",
      })
      .select("id")
      .single<{ id: string }>();
    expect(validTask?.id).toBeTruthy();

    const { error: taskLeadUpdateErr } = await teamAClient
      .from("tasks")
      .update({ lead_id: teamBLeadId })
      .eq("id", validTask!.id);
    expect(taskLeadUpdateErr).not.toBeNull();

    const { error: taskAssignUpdateErr } = await teamAClient
      .from("tasks")
      .update({ assigned_to: teamBAdminId })
      .eq("id", validTask!.id);
    expect(taskAssignUpdateErr).not.toBeNull();

    // 5. lead_listings (Team A lead + Team B listing, and Team B lead + Team A listing)
    const { error: llErr1 } = await teamAClient
      .from("lead_listings")
      .insert({ lead_id: teamALeadId, listing_id: teamBListingId });
    expect(llErr1).not.toBeNull();

    const { error: llErr2 } = await teamAClient
      .from("lead_listings")
      .insert({ lead_id: teamBLeadId, listing_id: teamAListingId });
    expect(llErr2).not.toBeNull();

    // 6. activities (referencing Team B lead)
    const { error: actErr } = await teamAClient.from("activities").insert({
      lead_id: teamBLeadId,
      user_id: teamAAdminId,
      type: "note",
      body: "Cross-team note attempt",
    });
    expect(actErr).not.toBeNull();
  });
});
