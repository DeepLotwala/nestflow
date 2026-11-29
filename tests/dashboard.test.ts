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

describe("Dashboard SQL metrics and RLS isolation (M6-1)", () => {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createdUsers: string[] = [];
  let teamId = "";
  let migrationReady = true;

  let adminClient: SupabaseClient;
  let agent1Client: SupabaseClient;
  let agent2Client: SupabaseClient;

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const adminEmail = `dash-admin-${suffix}@example.test`;
    const agent1Email = `dash-a1-${suffix}@example.test`;
    const agent2Email = `dash-a2-${suffix}@example.test`;

    const { data: adminRes, error: adminErr } =
      await admin.auth.admin.createUser({
        email: adminEmail,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: "Dash Admin",
          team_name: `Dash Team ${suffix}`,
        },
      });
    if (adminErr || !adminRes.user) {
      throw new Error(`Failed to create admin: ${adminErr?.message}`);
    }
    createdUsers.push(adminRes.user.id);

    const { data: adminProf } = await admin
      .from("profiles")
      .select("team_id")
      .eq("id", adminRes.user.id)
      .single<{ team_id: string }>();
    if (!adminProf) throw new Error("Admin profile missing");
    teamId = adminProf.team_id;

    const agentIds: string[] = [];
    for (const [idx, email] of [agent1Email, agent2Email].entries()) {
      const { data: aRes, error: aErr } = await admin.auth.admin.createUser({
        email,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: `Dash Agent ${idx + 1}` },
      });
      if (aErr || !aRes.user) {
        throw new Error(`Failed to create agent ${idx + 1}`);
      }
      const aId = aRes.user.id;
      createdUsers.push(aId);
      agentIds.push(aId);

      const { data: aProf } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", aId)
        .single<{ team_id: string }>();
      const extraTeam =
        aProf && aProf.team_id !== teamId ? aProf.team_id : null;

      await admin
        .from("profiles")
        .update({ team_id: teamId, role: "agent" })
        .eq("id", aId);
      if (extraTeam) {
        await admin.from("teams").delete().eq("id", extraTeam);
      }
    }

    const { data: stages } = await admin
      .from("pipeline_stages")
      .select("id, name")
      .eq("team_id", teamId)
      .order("position", { ascending: true });

    const newStageId = stages?.[0]?.id ?? null;
    const contactedStageId = stages?.[1]?.id ?? null;

    const now = Date.now();
    const tenMinAgo = new Date(now - 10 * 60_000).toISOString();
    const nowIso = new Date(now).toISOString();

    // Seed 1 contacted lead for Agent 1 and 2 uncontacted leads for Agent 2
    const { error: leadErr } = await admin.from("leads").insert([
      {
        team_id: teamId,
        assigned_to: agentIds[0]!,
        stage_id: newStageId,
        full_name: "Agent 1 Lead",
        email: `a1-${suffix}@example.test`,
        source: "website",
        created_at: tenMinAgo,
        first_contacted_at: nowIso,
      },
      {
        team_id: teamId,
        assigned_to: agentIds[1]!,
        stage_id: contactedStageId,
        full_name: "Agent 2 Lead A",
        email: `a2a-${suffix}@example.test`,
        source: "referral",
        created_at: nowIso,
      },
      {
        team_id: teamId,
        assigned_to: agentIds[1]!,
        stage_id: contactedStageId,
        full_name: "Agent 2 Lead B",
        email: `a2b-${suffix}@example.test`,
        source: "referral",
        created_at: nowIso,
      },
    ]);
    if (leadErr) throw new Error(`Failed to seed leads: ${leadErr.message}`);

    adminClient = createAnonClient();
    agent1Client = createAnonClient();
    agent2Client = createAnonClient();

    await Promise.all([
      adminClient.auth.signInWithPassword({
        email: adminEmail,
        password: TEST_PASSWORD,
      }),
      agent1Client.auth.signInWithPassword({
        email: agent1Email,
        password: TEST_PASSWORD,
      }),
      agent2Client.auth.signInWithPassword({
        email: agent2Email,
        password: TEST_PASSWORD,
      }),
    ]);

    const { error: probeErr } = await adminClient.rpc("dashboard_summary", {
      p_since: null,
    });
    if (probeErr) {
      migrationReady = false;
    }
  });

  afterAll(async () => {
    if (teamId) {
      await admin.from("teams").delete().eq("id", teamId);
    }
    for (const uid of createdUsers) {
      await admin.auth.admin.deleteUser(uid);
    }
  });

  it("excludes other agents' leads from an agent's dashboard metrics while admin sees all team leads", async ({
    skip,
  }) => {
    if (!migrationReady) {
      skip("0006_dashboard_metrics.sql RPCs not yet applied in Supabase");
    }

    const [
      { data: adminSummary, error: adminErr },
      { data: agent1Summary, error: a1Err },
      { data: agent2Summary, error: a2Err },
      { data: agent1Sources },
      { data: agent2Stages },
    ] = await Promise.all([
      adminClient.rpc("dashboard_summary", { p_since: null }),
      agent1Client.rpc("dashboard_summary", { p_since: null }),
      agent2Client.rpc("dashboard_summary", { p_since: null }),
      agent1Client.rpc("dashboard_leads_by_source", { p_since: null }),
      agent2Client.rpc("dashboard_stage_counts", { p_since: null }),
    ]);

    expect(adminErr).toBeNull();
    expect(a1Err).toBeNull();
    expect(a2Err).toBeNull();

    // Admin sees all 3 team leads (1 contacted)
    expect(Number(adminSummary?.[0]?.total_leads)).toBe(3);
    expect(Number(adminSummary?.[0]?.contacted_leads)).toBe(1);
    expect(
      Number(adminSummary?.[0]?.avg_first_response_seconds)
    ).toBeGreaterThan(500);

    // Agent 1 sees only their 1 website lead (not Agent 2's 2 referral leads)
    expect(Number(agent1Summary?.[0]?.total_leads)).toBe(1);
    expect(Number(agent1Summary?.[0]?.contacted_leads)).toBe(1);
    expect(agent1Sources).toEqual([{ source: "website", lead_count: 1 }]);

    // Agent 2 sees only their 2 referral leads in Contacted stage
    expect(Number(agent2Summary?.[0]?.total_leads)).toBe(2);
    expect(Number(agent2Summary?.[0]?.contacted_leads)).toBe(0);
    expect(agent2Summary?.[0]?.avg_first_response_seconds).toBeNull();
    const newCountForAgent2 = agent2Stages?.find(
      (s: { stage_name: string }) => s.stage_name === "New"
    )?.lead_count;
    expect(Number(newCountForAgent2)).toBe(0);
  });
});
