import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Tasks and RLS isolation (M4-2)", () => {
  test("unauthenticated /tasks redirects to /login and passes axe", async ({
    page,
  }) => {
    await page.goto("/tasks");
    await expect(page).toHaveURL(/\/login\?next=%2Ftasks/);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      )
    ).toEqual([]);
  });

  test("creates and completes a task using only the keyboard, logging to timeline", async ({
    page,
  }) => {
    test.setTimeout(90000);
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `e2e-tasks-${suffix}@example.test`;
    const password = "Test-Password-1234!";

    let userId = "";
    let teamId = "";

    try {
      const { data: userRes, error: userErr } =
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: "Tasks Tester",
            team_name: `Tasks E2E ${suffix}`,
          },
        });
      if (userErr || !userRes.user) {
        test.skip(true, `Could not create E2E user: ${userErr?.message}`);
        return;
      }
      userId = userRes.user.id;

      const { data: profile, error: profErr } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", userId)
        .single<{ team_id: string }>();

      if (profErr || !profile) {
        test.skip(
          true,
          `Supabase table permissions not ready: ${profErr?.message}`
        );
        return;
      }
      teamId = profile.team_id;

      const { data: lead, error: leadErr } = await admin
        .from("leads")
        .insert({
          team_id: teamId,
          assigned_to: userId,
          full_name: "Task Lead",
          email: `task-lead-${suffix}@example.test`,
          source: "website",
        })
        .select("id")
        .single<{ id: string }>();

      if (leadErr || !lead) {
        throw new Error(`Failed to seed lead: ${leadErr?.message}`);
      }

      // Sign in via /login using keyboard only
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("button", { name: /sign in/i })
      ).toBeEnabled();
      await page.getByLabel("Email address").focus();
      await page.keyboard.type(email);
      await page.keyboard.press("Tab");
      await page.keyboard.type(password);
      await page.keyboard.press("Enter");
      await page.waitForURL(/\/dashboard/);

      // Go to lead detail page and create a task using only the keyboard
      await page.goto(`/leads/${lead.id}`);
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("heading", { name: "Task Lead" })
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Add task" })
      ).toBeEnabled();

      const dueToday = new Date();
      dueToday.setHours(23, 30, 0, 0);
      const pad = (n: number) => String(n).padStart(2, "0");
      const dueLocal = `${dueToday.getFullYear()}-${pad(dueToday.getMonth() + 1)}-${pad(dueToday.getDate())}T${pad(dueToday.getHours())}:${pad(dueToday.getMinutes())}`;

      await page.getByLabel("Task title").focus();
      await page.keyboard.type("Keyboard follow-up call");
      await page.keyboard.press("Tab"); // Due date and time
      await page.getByLabel("Due date and time").fill(dueLocal);
      await page.getByRole("button", { name: "Add task" }).focus();
      await page.keyboard.press("Enter");

      await expect(page.getByText("Keyboard follow-up call")).toBeVisible({
        timeout: 25000,
      });

      // Complete the task using only the keyboard
      const completeBtn = page.getByRole("button", { name: "Mark complete" });
      await completeBtn.focus();
      await page.keyboard.press("Enter");

      await expect(page.getByRole("button", { name: "Reopen" })).toBeVisible({
        timeout: 45_000,
      });
      await expect(
        page.getByText("Completed task: Keyboard follow-up call")
      ).toBeVisible({ timeout: 25000 });

      // Check /tasks page passes axe and shows the task in Completed
      await page.goto("/tasks");
      await expect(
        page.getByRole("heading", { name: "Tasks", exact: true })
      ).toBeVisible();

      const tasksAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        tasksAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      await page.getByRole("button", { name: /Completed/ }).click();
      await expect(
        page.getByText("Keyboard follow-up call", { exact: true })
      ).toBeVisible();
    } finally {
      if (teamId) {
        await admin.from("teams").delete().eq("id", teamId);
      }
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });

  test("proves an agent cannot see another agent's tasks", async ({ page }) => {
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const password = "Test-Password-1234!";
    const createdUsers: string[] = [];
    let teamId = "";

    try {
      const { data: adminRes, error: adminErr } =
        await admin.auth.admin.createUser({
          email: `e2e-tasks-admin-${suffix}@example.test`,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: "Tasks Admin",
            team_name: `Tasks Isolation ${suffix}`,
          },
        });
      if (adminErr || !adminRes.user) {
        test.skip(true, `Could not create E2E admin: ${adminErr?.message}`);
        return;
      }
      createdUsers.push(adminRes.user.id);

      const { data: adminProf } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", adminRes.user.id)
        .single<{ team_id: string }>();

      if (!adminProf) {
        test.skip(true, "Supabase table permissions not ready");
        return;
      }
      teamId = adminProf.team_id;

      // Create Agent 1 and Agent 2 in the same team
      const agentEmails = [
        `e2e-tasks-agent1-${suffix}@example.test`,
        `e2e-tasks-agent2-${suffix}@example.test`,
      ];
      const agentIds: string[] = [];

      for (let i = 0; i < 2; i++) {
        const { data: aRes, error: aErr } = await admin.auth.admin.createUser({
          email: agentEmails[i]!,
          password,
          email_confirm: true,
          user_metadata: { full_name: `Agent ${i + 1}` },
        });
        if (aErr || !aRes.user) {
          throw new Error(`Failed to create agent ${i + 1}`);
        }
        const aId = aRes.user.id;
        createdUsers.push(aId);
        agentIds.push(aId);

        const { data: aProf } = await admin
          .from("profiles")
          .select("team_id")
          .eq("id", aId)
          .single<{ team_id: string }>();
        const extraTeamId =
          aProf && aProf.team_id !== teamId ? aProf.team_id : null;

        await admin
          .from("profiles")
          .update({ team_id: teamId, role: "agent" })
          .eq("id", aId);
        if (extraTeamId) {
          await admin.from("teams").delete().eq("id", extraTeamId);
        }
      }

      const [agent1Id] = agentIds;

      const { data: lead } = await admin
        .from("leads")
        .insert({
          team_id: teamId,
          assigned_to: agent1Id!,
          full_name: "Agent 1 Private Lead",
          email: `a1-lead-${suffix}@example.test`,
          source: "website",
        })
        .select("id")
        .single<{ id: string }>();

      const dueToday = new Date();
      dueToday.setHours(23, 30, 0, 0);

      await admin.from("tasks").insert({
        team_id: teamId,
        lead_id: lead!.id,
        assigned_to: agent1Id!,
        title: "Secret Agent 1 Follow-up",
        due_at: dueToday.toISOString(),
      });

      // Sign in as Agent 2 and verify Agent 1's task is NOT visible
      await page.goto("/login");
      await page.getByLabel("Email address").fill(agentEmails[1]!);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(/\/dashboard/);

      await page.goto("/tasks");
      await expect(
        page.getByRole("heading", { name: "Tasks", exact: true })
      ).toBeVisible();
      await expect(page.getByText("Secret Agent 1 Follow-up")).toHaveCount(0);
      await expect(page.getByText("No tasks due today.")).toBeVisible();
    } finally {
      if (teamId) {
        await admin.from("teams").delete().eq("id", teamId);
      }
      for (const uid of createdUsers) {
        await admin.auth.admin.deleteUser(uid);
      }
    }
  });
});
