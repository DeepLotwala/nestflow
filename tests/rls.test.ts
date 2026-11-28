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
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY for RLS tests."
  );
}

const TEST_PASSWORD = "Test-Password-1234!";

function createAnonClient(): SupabaseClient {
  return createClient(supabaseUrl!, anonKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

describe("Row-Level Security (M1-5)", () => {
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const createdUserIds: string[] = [];
  const createdTeamIds: string[] = [];

  let teamAId = "";
  let teamBId = "";

  let adminAUserId = "";
  let agentA1UserId = "";
  let agentA2UserId = "";
  let adminBUserId = "";

  let leadA1Id = "";
  let leadA2Id = "";
  let leadB1Id = "";
  let listingB1Id = "";

  let adminAClient: SupabaseClient;
  let agentA1Client: SupabaseClient;
  let adminBClient: SupabaseClient;

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const adminAEmail = `rls-admin-a-${suffix}@example.test`;
    const agentA1Email = `rls-agent-a1-${suffix}@example.test`;
    const agentA2Email = `rls-agent-a2-${suffix}@example.test`;
    const adminBEmail = `rls-admin-b-${suffix}@example.test`;

    // 1. Create Team A + Admin A via 0002_signup.sql trigger
    const { data: adminAData, error: adminAError } =
      await adminClient.auth.admin.createUser({
        email: adminAEmail,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: "Admin A",
          team_name: `RLS Team A ${suffix}`,
        },
      });
    if (adminAError || !adminAData.user) {
      throw new Error(`Failed to create Admin A: ${adminAError?.message}`);
    }
    adminAUserId = adminAData.user.id;
    createdUserIds.push(adminAUserId);

    const { data: adminAProfile, error: adminAProfileErr } = await adminClient
      .from("profiles")
      .select("team_id, role")
      .eq("id", adminAUserId)
      .single<{ team_id: string; role: string }>();
    if (adminAProfileErr || !adminAProfile) {
      throw new Error(
        `Admin A profile not created by trigger: ${adminAProfileErr?.message}`
      );
    }
    teamAId = adminAProfile.team_id;
    createdTeamIds.push(teamAId);

    // 2. Create Team B + Admin B via 0002_signup.sql trigger
    const { data: adminBData, error: adminBError } =
      await adminClient.auth.admin.createUser({
        email: adminBEmail,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: "Admin B",
          team_name: `RLS Team B ${suffix}`,
        },
      });
    if (adminBError || !adminBData.user) {
      throw new Error(`Failed to create Admin B: ${adminBError?.message}`);
    }
    adminBUserId = adminBData.user.id;
    createdUserIds.push(adminBUserId);

    const { data: adminBProfile, error: adminBProfileErr } = await adminClient
      .from("profiles")
      .select("team_id, role")
      .eq("id", adminBUserId)
      .single<{ team_id: string; role: string }>();
    if (adminBProfileErr || !adminBProfile) {
      throw new Error(
        `Admin B profile not created by trigger: ${adminBProfileErr?.message}`
      );
    }
    teamBId = adminBProfile.team_id;
    createdTeamIds.push(teamBId);

    // 3. Create Agent A1 and Agent A2 in Team A using app_metadata (server-only)
    const { data: agentA1Data, error: agentA1Error } =
      await adminClient.auth.admin.createUser({
        email: agentA1Email,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: "Agent A1" },
        app_metadata: { team_id: teamAId, role: "agent" },
      });
    if (agentA1Error || !agentA1Data.user) {
      throw new Error(`Failed to create Agent A1: ${agentA1Error?.message}`);
    }
    agentA1UserId = agentA1Data.user.id;
    createdUserIds.push(agentA1UserId);

    const { data: agentA2Data, error: agentA2Error } =
      await adminClient.auth.admin.createUser({
        email: agentA2Email,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: "Agent A2" },
        app_metadata: { team_id: teamAId, role: "agent" },
      });
    if (agentA2Error || !agentA2Data.user) {
      throw new Error(`Failed to create Agent A2: ${agentA2Error?.message}`);
    }
    agentA2UserId = agentA2Data.user.id;
    createdUserIds.push(agentA2UserId);

    // 4. Seed synthetic leads and a Team B listing via service-role client
    const { data: leads, error: leadsError } = await adminClient
      .from("leads")
      .insert([
        {
          team_id: teamAId,
          assigned_to: agentA1UserId,
          full_name: "Synthetic Lead A1",
          email: `lead-a1-${suffix}@example.test`,
          source: "website",
        },
        {
          team_id: teamAId,
          assigned_to: agentA2UserId,
          full_name: "Synthetic Lead A2",
          email: `lead-a2-${suffix}@example.test`,
          source: "referral",
        },
        {
          team_id: teamBId,
          assigned_to: adminBUserId,
          full_name: "Synthetic Lead B1",
          email: `lead-b1-${suffix}@example.test`,
          source: "website",
        },
      ])
      .select("id, full_name");

    if (leadsError || !leads || leads.length !== 3) {
      throw new Error(`Failed to seed leads: ${leadsError?.message}`);
    }

    leadA1Id = leads.find((l) => l.full_name === "Synthetic Lead A1")!.id;
    leadA2Id = leads.find((l) => l.full_name === "Synthetic Lead A2")!.id;
    leadB1Id = leads.find((l) => l.full_name === "Synthetic Lead B1")!.id;

    const { data: listingB, error: listingErr } = await adminClient
      .from("listings")
      .insert({
        team_id: teamBId,
        address: "100 Synthetic Maple Ave",
        city: "Austin",
        price: 450000,
      })
      .select("id")
      .single<{ id: string }>();
    if (listingErr || !listingB) {
      throw new Error(`Failed to seed Team B listing: ${listingErr?.message}`);
    }
    listingB1Id = listingB.id;

    // 5. Sign in as Admin A, Agent A1, and Admin B with anon clients
    adminAClient = createAnonClient();
    const { error: signInAdminAErr } =
      await adminAClient.auth.signInWithPassword({
        email: adminAEmail,
        password: TEST_PASSWORD,
      });
    if (signInAdminAErr) {
      throw new Error(`Admin A sign-in failed: ${signInAdminAErr.message}`);
    }

    agentA1Client = createAnonClient();
    const { error: signInAgentA1Err } =
      await agentA1Client.auth.signInWithPassword({
        email: agentA1Email,
        password: TEST_PASSWORD,
      });
    if (signInAgentA1Err) {
      throw new Error(`Agent A1 sign-in failed: ${signInAgentA1Err.message}`);
    }

    adminBClient = createAnonClient();
    const { error: signInAdminBErr } =
      await adminBClient.auth.signInWithPassword({
        email: adminBEmail,
        password: TEST_PASSWORD,
      });
    if (signInAdminBErr) {
      throw new Error(`Admin B sign-in failed: ${signInAdminBErr.message}`);
    }
  });

  afterAll(async () => {
    // Delete teams (cascades leads, listings, pipeline_stages, profiles)
    if (createdTeamIds.length > 0) {
      await adminClient.from("teams").delete().in("id", createdTeamIds);
    }

    // Delete auth users
    for (const userId of createdUserIds) {
      await adminClient.auth.admin.deleteUser(userId);
    }
  });

  it("prevents an agent from reading another agent's lead in the same team", async () => {
    const { data: visibleLeads, error: listErr } = await agentA1Client
      .from("leads")
      .select("id, assigned_to");

    expect(listErr).toBeNull();
    expect(visibleLeads?.map((l) => l.id)).toEqual([leadA1Id]);

    const { data: otherLead, error: singleErr } = await agentA1Client
      .from("leads")
      .select("id")
      .eq("id", leadA2Id)
      .maybeSingle();

    expect(singleErr).toBeNull();
    expect(otherLead).toBeNull();
  });

  it("prevents a user from reading any data from another team", async () => {
    // Team A agent cannot read Team B lead, team, profile, or listing
    const [bLeadAsAgentA, bTeamAsAgentA, bProfileAsAgentA, bListingAsAgentA] =
      await Promise.all([
        agentA1Client
          .from("leads")
          .select("id")
          .eq("id", leadB1Id)
          .maybeSingle(),
        agentA1Client
          .from("teams")
          .select("id")
          .eq("id", teamBId)
          .maybeSingle(),
        agentA1Client.from("profiles").select("id").eq("team_id", teamBId),
        agentA1Client
          .from("listings")
          .select("id")
          .eq("id", listingB1Id)
          .maybeSingle(),
      ]);

    expect(bLeadAsAgentA.data).toBeNull();
    expect(bTeamAsAgentA.data).toBeNull();
    expect(bProfileAsAgentA.data).toEqual([]);
    expect(bListingAsAgentA.data).toBeNull();

    // Team A admin also cannot read Team B data
    const [bLeadAsAdminA, bTeamAsAdminA, bListingAsAdminA] = await Promise.all([
      adminAClient.from("leads").select("id").eq("id", leadB1Id).maybeSingle(),
      adminAClient.from("teams").select("id").eq("id", teamBId).maybeSingle(),
      adminAClient
        .from("listings")
        .select("id")
        .eq("id", listingB1Id)
        .maybeSingle(),
    ]);

    expect(bLeadAsAdminA.data).toBeNull();
    expect(bTeamAsAdminA.data).toBeNull();
    expect(bListingAsAdminA.data).toBeNull();

    // Team B admin cannot read Team A leads or team
    const [aLeadsAsAdminB, aTeamAsAdminB] = await Promise.all([
      adminBClient.from("leads").select("id").in("id", [leadA1Id, leadA2Id]),
      adminBClient.from("teams").select("id").eq("id", teamAId).maybeSingle(),
    ]);

    expect(aLeadsAsAdminB.data).toEqual([]);
    expect(aTeamAsAdminB.data).toBeNull();
  });

  it("allows an admin to read all leads in their own team", async () => {
    const { data: teamALeads, error } = await adminAClient
      .from("leads")
      .select("id, team_id")
      .order("created_at", { ascending: true });

    expect(error).toBeNull();
    const ids = teamALeads?.map((l) => l.id) ?? [];
    expect(ids).toContain(leadA1Id);
    expect(ids).toContain(leadA2Id);
    expect(ids).not.toContain(leadB1Id);
    expect(teamALeads?.every((l) => l.team_id === teamAId)).toBe(true);
  });
});
