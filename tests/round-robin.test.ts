import { config as loadEnv } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for round-robin tests."
  );
}

const TEST_PASSWORD = "Test-Password-1234!";

describe("Round-robin lead assignment (M5-3)", () => {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createdTeamIds: string[] = [];
  const createdUserIds: string[] = [];

  async function createTeamWithMembers(
    label: string,
    agentCount: number
  ): Promise<{ teamId: string; adminId: string; agentIds: string[] }> {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { data: adminRes, error: adminErr } =
      await admin.auth.admin.createUser({
        email: `rr-${label}-admin-${suffix}@example.test`,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: `RR Admin ${label}`,
          team_name: `RR Team ${label} ${suffix}`,
        },
      });
    if (adminErr || !adminRes.user) {
      throw new Error(`Failed to create admin: ${adminErr?.message}`);
    }
    const adminId = adminRes.user.id;
    createdUserIds.push(adminId);

    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .select("team_id")
      .eq("id", adminId)
      .single<{ team_id: string }>();
    if (profErr || !profile) {
      throw new Error(`Admin profile not found: ${profErr?.message}`);
    }
    const teamId = profile.team_id;
    createdTeamIds.push(teamId);

    const agentIds: string[] = [];
    for (let i = 0; i < agentCount; i++) {
      const { data: agentRes, error: agentErr } =
        await admin.auth.admin.createUser({
          email: `rr-${label}-agent-${i}-${suffix}@example.test`,
          password: TEST_PASSWORD,
          email_confirm: true,
          user_metadata: { full_name: `RR Agent ${i}` },
        });
      if (agentErr || !agentRes.user) {
        throw new Error(`Failed to create agent ${i}: ${agentErr?.message}`);
      }
      const agentId = agentRes.user.id;
      createdUserIds.push(agentId);

      // Ensure the agent belongs to teamId with role = 'agent'
      const { data: agentProf } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", agentId)
        .single<{ team_id: string }>();

      const extraTeamId =
        agentProf && agentProf.team_id !== teamId ? agentProf.team_id : null;

      const { error: moveErr } = await admin
        .from("profiles")
        .update({ team_id: teamId, role: "agent" })
        .eq("id", agentId);
      if (moveErr) {
        throw new Error(
          `Failed to assign agent ${i} to team: ${moveErr.message}`
        );
      }
      if (extraTeamId) {
        await admin.from("teams").delete().eq("id", extraTeamId);
      }

      agentIds.push(agentId);
    }

    return { teamId, adminId, agentIds };
  }

  async function insertLead(teamId: string, name: string): Promise<string> {
    const { data, error } = await admin
      .from("leads")
      .insert({
        team_id: teamId,
        full_name: name,
        email: `${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}@example.test`,
        source: "website",
      })
      .select("id")
      .single<{ id: string }>();
    if (error || !data) {
      throw new Error(`Failed to insert lead: ${error?.message}`);
    }
    return data.id;
  }

  afterAll(async () => {
    if (createdTeamIds.length > 0) {
      await admin.from("teams").delete().in("id", createdTeamIds);
    }
    for (const userId of createdUserIds) {
      await admin.auth.admin.deleteUser(userId);
    }
  });

  it("assigns 3 new leads in a 3-agent team to 3 different agents", async () => {
    const { teamId, agentIds } = await createTeamWithMembers("3agents", 3);

    const assignedAgents: string[] = [];
    for (let i = 0; i < 3; i++) {
      const leadId = await insertLead(teamId, `Three Agent Lead ${i}`);
      const { data: assignedId, error } = await admin.rpc(
        "assign_lead_round_robin",
        { p_lead_id: leadId }
      );
      expect(error).toBeNull();
      expect(typeof assignedId).toBe("string");
      assignedAgents.push(assignedId as string);
    }

    expect(new Set(assignedAgents).size).toBe(3);
    for (const id of assignedAgents) {
      expect(agentIds).toContain(id);
    }
  });

  it("assigns leads to the single agent in a 1-agent team", async () => {
    const { teamId, agentIds } = await createTeamWithMembers("1agent", 1);
    const onlyAgentId = agentIds[0]!;

    const lead1 = await insertLead(teamId, "One Agent Lead 1");
    const lead2 = await insertLead(teamId, "One Agent Lead 2");

    const { data: assigned1, error: err1 } = await admin.rpc(
      "assign_lead_round_robin",
      { p_lead_id: lead1 }
    );
    const { data: assigned2, error: err2 } = await admin.rpc(
      "assign_lead_round_robin",
      { p_lead_id: lead2 }
    );

    expect(err1).toBeNull();
    expect(err2).toBeNull();
    expect(assigned1).toBe(onlyAgentId);
    expect(assigned2).toBe(onlyAgentId);
  });

  it("falls back to an admin when a team has no agents", async () => {
    const { teamId, adminId } = await createTeamWithMembers("0agents", 0);
    const leadId = await insertLead(teamId, "No Agent Lead");

    const { data: assignedId, error } = await admin.rpc(
      "assign_lead_round_robin",
      { p_lead_id: leadId }
    );

    expect(error).toBeNull();
    expect(assignedId).toBe(adminId);
  });

  it("assigns two leads submitted at the same moment without conflict", async () => {
    const { teamId, agentIds } = await createTeamWithMembers("concurrent", 2);
    const lead1 = await insertLead(teamId, "Concurrent Lead 1");
    const lead2 = await insertLead(teamId, "Concurrent Lead 2");

    const [res1, res2] = await Promise.all([
      admin.rpc("assign_lead_round_robin", { p_lead_id: lead1 }),
      admin.rpc("assign_lead_round_robin", { p_lead_id: lead2 }),
    ]);

    expect(res1.error).toBeNull();
    expect(res2.error).toBeNull();
    expect(agentIds).toContain(res1.data);
    expect(agentIds).toContain(res2.data);
    expect(res1.data).not.toBe(res2.data);
  });
});
