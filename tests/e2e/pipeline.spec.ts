import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Pipeline board and list view (M3-1 & M3-2)", () => {
  test("unauthenticated /pipeline redirects to /login and passes axe", async ({
    page,
  }) => {
    await page.goto("/pipeline");
    await expect(page).toHaveURL(/\/login\?next=%2Fpipeline/);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      )
    ).toEqual([]);
  });

  test("moves a lead between stages using only the keyboard and logs status_change", async ({
    page,
  }) => {
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `e2e-pipeline-${suffix}@example.test`;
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
            full_name: "Pipeline Tester",
            team_name: `Pipeline E2E ${suffix}`,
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

      const { data: stages } = await admin
        .from("pipeline_stages")
        .select("id, name, position")
        .eq("team_id", teamId)
        .order("position", { ascending: true });

      const newStage = stages?.find((s) => s.name === "New");
      const contactedStage = stages?.find((s) => s.name === "Contacted");
      expect(newStage).toBeDefined();
      expect(contactedStage).toBeDefined();

      const { data: lead, error: leadErr } = await admin
        .from("leads")
        .insert({
          team_id: teamId,
          assigned_to: userId,
          stage_id: newStage!.id,
          full_name: "Keyboard Move Lead",
          email: `kb-lead-${suffix}@example.test`,
          source: "website",
        })
        .select("id")
        .single<{ id: string }>();

      if (leadErr || !lead) {
        throw new Error(`Failed to seed lead: ${leadErr?.message}`);
      }

      // Sign in via /login using keyboard only
      await page.goto("/login");
      await page.getByLabel("Email address").focus();
      await page.keyboard.type(email);
      await page.keyboard.press("Tab");
      await page.keyboard.type(password);
      await page.keyboard.press("Enter");

      await page.waitForURL(/\/dashboard/);
      await page.goto("/pipeline");
      await expect(
        page.getByRole("heading", { name: "Pipeline" })
      ).toBeVisible();

      // Run axe on Board view
      const boardAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        boardAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Move lead from New to Contacted using keyboard only on the stage select
      const stageSelect = page.getByLabel("Stage for Keyboard Move Lead");
      await stageSelect.focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");

      await expect(
        page.getByText(/Moved Keyboard Move Lead to Contacted/i)
      ).toBeVisible();

      // Switch to List view using keyboard and run axe
      const listButton = page.getByRole("button", { name: "List view" });
      await listButton.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("table")).toBeVisible();

      const listAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        listAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Reload to verify persistence in DB and check status_change activity
      await page.reload();
      await expect(page.getByLabel("Stage for Keyboard Move Lead")).toHaveValue(
        contactedStage!.id
      );

      const { data: activities } = await admin
        .from("activities")
        .select("type, body")
        .eq("lead_id", lead.id)
        .eq("type", "status_change");

      expect(activities?.length).toBeGreaterThanOrEqual(1);
    } finally {
      if (teamId) {
        await admin.from("teams").delete().eq("id", teamId);
      }
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });
});
