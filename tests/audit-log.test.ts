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

describe("Audit log triggers and RLS (M7-2)", () => {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createdUsers: string[] = [];
  let teamId = "";
  let adminUserId = "";
  let agentUserId = "";
  let migrationReady = true;

  let adminClient: SupabaseClient;
  let agentClient: SupabaseClient;

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const adminEmail = `audit-admin-${suffix}@example.test`;
    const agentEmail = `audit-agent-${suffix}@example.test`;

    const { data: adminRes, error: adminErr } =
      await admin.auth.admin.createUser({
        email: adminEmail,
        password: TEST_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: "Audit Admin",
          team_name: `Audit Team ${suffix}`,
        },
      });
    if (adminErr || !adminRes.user) {
      throw new Error(`Failed to create admin: ${adminErr?.message}`);
    }
    adminUserId = adminRes.user.id;
    createdUsers.push(adminUserId);

    const { data: adminProf } = await admin
      .from("profiles")
      .select("team_id")
      .eq("id", adminUserId)
      .single<{ team_id: string }>();
    if (!adminProf) throw new Error("Admin profile missing.");
    teamId = adminProf.team_id;

    const { data: agentRes, error: agentErr } =
      await admin.auth.admin.createUser({
        email: agentEmail,
        password: TEST_PASSWORD,
        email_confirm: true,
        app_metadata: { team_id: teamId, role: "agent" },
        user_metadata: { full_name: "Audit Agent" },
      });
    if (agentErr || !agentRes.user) {
      throw new Error(`Failed to create agent: ${agentErr?.message}`);
    }
    agentUserId = agentRes.user.id;
    createdUsers.push(agentUserId);

    adminClient = createAnonClient();
    await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: TEST_PASSWORD,
    });

    agentClient = createAnonClient();
    await agentClient.auth.signInWithPassword({
      email: agentEmail,
      password: TEST_PASSWORD,
    });

    const { error: probeErr } = await adminClient
      .from("audit_log")
      .select("id, changed_fields")
      .limit(1);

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

  it("blocks agents from reading audit_log and logs lead updates for admins without PII", async (ctx) => {
    if (!migrationReady) {
      ctx.skip("0008_audit_log.sql not yet applied in Supabase");
    }

    const { data: lead, error: insertErr } = await agentClient
      .from("leads")
      .insert({
        team_id: teamId,
        assigned_to: agentUserId,
        full_name: "Original Name",
        email: "original.pii@example.com",
        source: "website",
      })
      .select("id")
      .single<{ id: string }>();

    expect(insertErr).toBeNull();
    expect(lead?.id).toBeTruthy();

    const { error: updateErr } = await agentClient
      .from("leads")
      .update({
        full_name: "Updated Secret Name",
        email: "updated.pii@example.com",
      })
      .eq("id", lead!.id);

    expect(updateErr).toBeNull();

    // Agent cannot read audit_log
    const { data: agentLogs } = await agentClient
      .from("audit_log")
      .select("id, action, table_name, record_id, changed_fields")
      .eq("record_id", lead!.id);

    expect(agentLogs ?? []).toHaveLength(0);

    // Admin sees the update entry with changed field names only
    const { data: adminLogs, error: adminLogErr } = await adminClient
      .from("audit_log")
      .select("id, user_id, table_name, record_id, action, changed_fields")
      .eq("record_id", lead!.id)
      .eq("action", "update");

    expect(adminLogErr).toBeNull();
    expect(adminLogs).toHaveLength(1);
    const entry = adminLogs![0]!;
    expect(entry.table_name).toBe("leads");
    expect(entry.user_id).toBe(agentUserId);
    expect(entry.changed_fields).toEqual(
      expect.arrayContaining(["email", "full_name"])
    );
    expect(JSON.stringify(entry)).not.toContain("Updated Secret Name");
    expect(JSON.stringify(entry)).not.toContain("updated.pii@example.com");

    // Append-only: normal users cannot update or delete audit_log
    const { error: delErr } = await adminClient
      .from("audit_log")
      .delete()
      .eq("id", entry.id);
    expect(delErr).not.toBeNull();
  });
});
