import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Lead create and edit form (M2-2)", () => {
  test("unauthenticated /leads/new redirects to /login and passes axe", async ({
    page,
  }) => {
    await page.goto("/leads/new");
    await expect(page).toHaveURL(/\/login\?next=%2Fleads%2Fnew/);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      )
    ).toEqual([]);
  });

  test("creates and edits a lead using only the keyboard and passes axe", async ({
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
    const email = `e2e-lead-form-${suffix}@example.test`;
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
            full_name: "Lead Form Tester",
            team_name: `Lead Form E2E ${suffix}`,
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

      // Sign in via /login using keyboard only
      await page.goto("/login");
      await page.getByLabel("Email address").focus();
      await page.keyboard.type(email);
      await page.keyboard.press("Tab");
      await page.keyboard.type(password);
      await page.keyboard.press("Enter");
      await page.waitForURL(/\/dashboard/);

      await page.goto("/leads/new");
      await expect(
        page.getByRole("heading", { name: "New lead", exact: true })
      ).toBeVisible();

      const createAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        createAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Fill and submit create form using only keyboard
      await page.getByLabel("Lead type").focus();
      await page.keyboard.press("Tab"); // Full name
      await page.keyboard.type("Keyboard Created Lead");
      await page.keyboard.press("Tab"); // Email
      await page.keyboard.type(`kb-created-${suffix}@example.test`);
      await page.keyboard.press("Tab"); // Phone
      await page.keyboard.type("+1 555 010 2233");
      await page.keyboard.press("Tab"); // Min budget
      await page.keyboard.type("300000");
      await page.keyboard.press("Tab"); // Max budget
      await page.keyboard.type("450000");
      await page.keyboard.press("Tab"); // Area
      await page.keyboard.type("Downtown");
      await page.keyboard.press("Tab"); // Timeline
      await page.keyboard.type("60 days");
      await page.keyboard.press("Tab"); // Source
      await page.keyboard.press("Tab"); // Stage
      await page.keyboard.press("Tab"); // Assigned agent
      await page.keyboard.press("Tab"); // Create lead button
      await page.keyboard.press("Enter");

      await page.waitForURL(/\/leads\/[0-9a-f-]+$/);
      await expect(
        page.getByRole("heading", { name: "Keyboard Created Lead" })
      ).toBeVisible();
      await expect(page.getByText("Downtown")).toBeVisible();

      // Navigate to Edit lead via keyboard
      const editLink = page.getByRole("link", { name: "Edit lead" });
      await editLink.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(/\/leads\/[0-9a-f-]+\/edit$/);
      await expect(page.getByRole("heading", { name: /^Edit / })).toBeVisible();

      const editAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        editAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Edit Area of interest using keyboard only and submit
      const areaInput = page.getByLabel("Area of interest");
      await areaInput.focus();
      await page.keyboard.press("Meta+a");
      await page.keyboard.press("Control+a");
      await page.keyboard.type("Eastside");
      await page.keyboard.press("Tab"); // Timeline
      await page.keyboard.press("Tab"); // Source
      await page.keyboard.press("Tab"); // Stage
      await page.keyboard.press("Tab"); // Assigned agent
      await page.keyboard.press("Tab"); // Save changes button
      await page.keyboard.press("Enter");

      await page.waitForURL(/\/leads\/[0-9a-f-]+$/);
      await expect(page.getByText("Eastside")).toBeVisible();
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
