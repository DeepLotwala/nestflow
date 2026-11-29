import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Lead detail and activity timeline (M4-1)", () => {
  test("unauthenticated /leads/[id] redirects to /login and passes axe", async ({
    page,
  }) => {
    await page.goto("/leads/00000000-0000-0000-0000-000000000000");
    await expect(page).toHaveURL(/\/login\?next=/);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      )
    ).toEqual([]);
  });

  test("adds a note using only the keyboard and sets first_contacted_at on first call", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `e2e-activity-${suffix}@example.test`;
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
            full_name: "Activity Tester",
            team_name: `Activity E2E ${suffix}`,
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
          full_name: "Timeline Test Lead",
          email: `timeline-${suffix}@example.test`,
          source: "website",
        })
        .select("id, first_contacted_at")
        .single<{ id: string; first_contacted_at: string | null }>();

      if (leadErr || !lead) {
        throw new Error(`Failed to seed lead: ${leadErr?.message}`);
      }
      expect(lead.first_contacted_at).toBeNull();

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

      await page.goto(`/leads/${lead.id}`);
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("heading", { name: "Timeline Test Lead" })
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Add activity" })
      ).toBeEnabled();

      // Axe check on lead detail page
      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        axeResults.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Add a note using only the keyboard
      await page.getByLabel("Activity type").focus();
      await page.keyboard.press("Tab");
      await page.keyboard.type("Keyboard-only initial buyer note.");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");

      await expect(
        page
          .getByRole("region", { name: "Activity timeline" })
          .getByText("Keyboard-only initial buyer note.")
      ).toBeVisible({ timeout: 30_000 });

      // Reload to verify persistence in newest-first timeline
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(
        page
          .getByRole("region", { name: "Activity timeline" })
          .getByText("Keyboard-only initial buyer note.")
      ).toBeVisible({ timeout: 30_000 });
      await expect(
        page.getByRole("button", { name: "Add activity" })
      ).toBeEnabled();

      // Note should not set first_contacted_at
      const { data: afterNote } = await admin
        .from("leads")
        .select("first_contacted_at")
        .eq("id", lead.id)
        .single<{ first_contacted_at: string | null }>();
      expect(afterNote?.first_contacted_at).toBeNull();

      // Log a call via keyboard and verify first_contacted_at is set on the server
      const typeSelect = page.getByLabel("Activity type");
      await typeSelect.focus();
      await page.keyboard.type("Call");
      await page.keyboard.press("Tab");
      await page.keyboard.type("Left voicemail for buyer.");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");

      await expect(
        page
          .getByRole("region", { name: "Activity timeline" })
          .getByText("Left voicemail for buyer.")
      ).toBeVisible({ timeout: 30_000 });

      const { data: afterCall } = await admin
        .from("leads")
        .select("first_contacted_at")
        .eq("id", lead.id)
        .single<{ first_contacted_at: string | null }>();
      expect(afterCall?.first_contacted_at).not.toBeNull();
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
