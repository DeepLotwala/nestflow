import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Link listings to leads (M5-2)", () => {
  test("links and unlinks a listing using only the keyboard, logs timeline, and shows on /listings", async ({
    page,
  }) => {
    test.setTimeout(120000);
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `e2e-link-${suffix}@example.test`;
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
            full_name: "Link Tester",
            team_name: `Link E2E ${suffix}`,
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

      const [{ data: lead }, { data: listing }] = await Promise.all([
        admin
          .from("leads")
          .insert({
            team_id: teamId,
            assigned_to: userId,
            full_name: "Linked Listing Lead",
            email: `link-lead-${suffix}@example.test`,
            source: "website",
          })
          .select("id")
          .single<{ id: string }>(),
        admin
          .from("listings")
          .insert({
            team_id: teamId,
            address: "101 Mock Oak Blvd",
            city: "Austin",
            price: 510000,
            status: "active",
          })
          .select("id")
          .single<{ id: string }>(),
      ]);

      if (!lead || !listing) {
        throw new Error("Failed to seed lead or listing");
      }

      // Sign in via /login using keyboard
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
        page.getByRole("heading", { name: "Linked listings" })
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Link listing" })
      ).toBeEnabled();

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        axeResults.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Link listing using keyboard only
      await page.getByLabel("Link a team listing").focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");

      await expect(
        page.getByText("Linked listing: 101 Mock Oak Blvd")
      ).toBeVisible({ timeout: 45000 });

      // Verify /listings shows the linked lead
      await page.goto("/listings");
      await expect(page.getByText("101 Mock Oak Blvd")).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Linked Listing Lead" })
      ).toBeVisible();

      // Return to lead and unlink using keyboard only
      await page.goto(`/leads/${lead.id}`);
      await page.waitForLoadState("networkidle");
      const unlinkBtn = page.getByRole("button", { name: "Unlink" });
      await expect(unlinkBtn).toBeEnabled();
      await unlinkBtn.focus();
      await page.keyboard.press("Enter");

      await expect(
        page.getByText("Unlinked listing: 101 Mock Oak Blvd")
      ).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText("No linked listings yet")).toBeVisible();
    } finally {
      if (teamId) {
        await admin.from("teams").delete().eq("id", teamId);
      }
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });

  test("prevents a user from linking another team's listing", async ({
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
    const password = "Test-Password-1234!";
    const createdUsers: string[] = [];
    const createdTeams: string[] = [];

    try {
      const emailA = `e2e-link-a-${suffix}@example.test`;
      const emailB = `e2e-link-b-${suffix}@example.test`;

      const [{ data: uA }, { data: uB }] = await Promise.all([
        admin.auth.admin.createUser({
          email: emailA,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: "Team A User",
            team_name: `Link Team A ${suffix}`,
          },
        }),
        admin.auth.admin.createUser({
          email: emailB,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: "Team B User",
            team_name: `Link Team B ${suffix}`,
          },
        }),
      ]);

      if (!uA.user || !uB.user) {
        test.skip(true, "Could not create test users");
        return;
      }
      createdUsers.push(uA.user.id, uB.user.id);

      const [{ data: pA }, { data: pB }] = await Promise.all([
        admin
          .from("profiles")
          .select("team_id")
          .eq("id", uA.user.id)
          .single<{ team_id: string }>(),
        admin
          .from("profiles")
          .select("team_id")
          .eq("id", uB.user.id)
          .single<{ team_id: string }>(),
      ]);

      if (!pA || !pB) {
        test.skip(true, "Supabase table permissions not ready");
        return;
      }
      createdTeams.push(pA.team_id, pB.team_id);

      const [{ data: leadA }, { data: listingA }, { data: listingB }] =
        await Promise.all([
          admin
            .from("leads")
            .insert({
              team_id: pA.team_id,
              assigned_to: uA.user.id,
              full_name: "Team A Lead",
              email: `lead-a-${suffix}@example.test`,
              source: "website",
            })
            .select("id")
            .single<{ id: string }>(),
          admin
            .from("listings")
            .insert({
              team_id: pA.team_id,
              address: "200 Team A Ave",
              status: "active",
            })
            .select("id")
            .single<{ id: string }>(),
          admin
            .from("listings")
            .insert({
              team_id: pB.team_id,
              address: "999 Secret Team B Rd",
              status: "active",
            })
            .select("id")
            .single<{ id: string }>(),
        ]);

      if (!leadA || !listingA || !listingB) {
        throw new Error("Failed to seed cross-team fixtures");
      }

      // Sign in as Team A user
      await page.goto("/login");
      await page.getByLabel("Email address").fill(emailA);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(/\/dashboard/);

      await page.goto(`/leads/${leadA.id}`);
      await expect(page.getByLabel("Link a team listing")).toBeVisible();

      // Team B's listing must not be present in Team A's dropdown
      await expect(page.getByText("999 Secret Team B Rd")).toHaveCount(0);

      // Tamper the select in DOM to inject Team B's listing ID and submit
      await page.evaluate((foreignId) => {
        const select = document.getElementById(
          "link-listing-id"
        ) as HTMLSelectElement | null;
        if (!select) throw new Error("Missing select");
        const opt = document.createElement("option");
        opt.value = foreignId;
        opt.text = "Foreign";
        select.appendChild(opt);
        select.value = foreignId;
      }, listingB.id);

      await page.getByRole("button", { name: "Link listing" }).click();
      await expect(
        page.getByText("Lead or listing not found or you do not have access.")
      ).toBeVisible({ timeout: 20000 });

      const { data: linkRows } = await admin
        .from("lead_listings")
        .select("lead_id, listing_id")
        .eq("lead_id", leadA.id)
        .eq("listing_id", listingB.id);

      expect(linkRows).toEqual([]);
    } finally {
      if (createdTeams.length > 0) {
        await admin.from("teams").delete().in("id", createdTeams);
      }
      for (const uid of createdUsers) {
        await admin.auth.admin.deleteUser(uid);
      }
    }
  });
});
