import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Mock listings CRUD (M5-1)", () => {
  test("unauthenticated /listings redirects to /login and passes axe", async ({
    page,
  }) => {
    await page.goto("/listings");
    await expect(page).toHaveURL(/\/login\?next=%2Flistings/);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      )
    ).toEqual([]);
  });

  test("creates, edits, and deletes a mock listing and passes axe", async ({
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
    const email = `e2e-listings-${suffix}@example.test`;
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
            full_name: "Listings Tester",
            team_name: `Listings E2E ${suffix}`,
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

      await page.goto("/login");
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(/\/dashboard/);

      await page.goto("/listings");
      await expect(
        page.getByRole("heading", { name: "Listings", exact: true })
      ).toBeVisible();

      const emptyAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        emptyAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Create mock listing
      await page.getByRole("button", { name: "New listing" }).click();
      await page.getByLabel("Street address").fill("742 Evergreen Mock Ln");
      await page.getByLabel("City").fill("Springfield");
      await page.getByLabel("Price (USD)").fill("425000");
      await page.getByLabel("Beds").fill("3");
      await page.getByLabel("Baths").fill("2.5");
      await page.getByRole("button", { name: "Save listing" }).click();

      await expect(page.getByText("742 Evergreen Mock Ln")).toBeVisible();

      const listAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        listAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Edit mock listing
      await page.getByRole("button", { name: "Edit" }).click();
      await page.getByLabel("City").fill("Austin");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByText("Austin")).toBeVisible();

      // Delete mock listing
      await page.getByRole("button", { name: "Delete" }).click();
      await expect(page.getByText("No mock listings yet")).toBeVisible();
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
