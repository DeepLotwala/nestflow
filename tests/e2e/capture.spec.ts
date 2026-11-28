import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.describe("Public lead capture (M2-3)", () => {
  test("returns 404 for unknown team slug", async ({ page }) => {
    const response = await page.goto("/capture/nonexistent-team-slug-xyz");
    expect(response?.status()).toBe(404);
  });

  test("rejects request body containing team_id with 400", async ({
    request,
  }) => {
    const response = await request.post("/api/capture/any-slug", {
      data: {
        type: "buyer",
        fullName: "Strict Test",
        email: "strict@example.test",
        consentContact: true,
        team_id: "00000000-0000-0000-0000-000000000000",
      },
    });
    expect(response.status()).toBe(400);
  });

  test("rejects invalid phone format and out-of-range budget with 400", async ({
    request,
  }) => {
    const badPhoneRes = await request.post("/api/capture/any-slug", {
      data: {
        type: "buyer",
        fullName: "Phone Test",
        phone: "asdf",
        consentContact: true,
      },
    });
    expect(badPhoneRes.status()).toBe(400);

    const badBudgetRes = await request.post("/api/capture/any-slug", {
      data: {
        type: "buyer",
        fullName: "Budget Test",
        email: "budget@example.test",
        budgetMax: 1e15,
        consentContact: true,
      },
    });
    expect(badBudgetRes.status()).toBe(400);
  });

  test("renders accessible capture page, submits lead, and rate-limits by IP", async ({
    page,
    request,
  }) => {
    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured in .env.local"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let teamId = "";
    let slug = "";

    try {
      const { data: team, error: teamErr } = await admin
        .from("teams")
        .insert({ name: `Capture E2E ${suffix}` })
        .select("id, slug")
        .single<{ id: string; slug: string }>();

      if (teamErr || !team) {
        test.skip(
          true,
          `Supabase table permissions not ready: ${teamErr?.message}`
        );
        return;
      }

      teamId = team.id;
      slug = team.slug;

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/capture/${slug}`);
      await expect(
        page.getByRole("heading", {
          name: "Tell us what you're looking for.",
        })
      ).toBeVisible();

      const desktopAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        desktopAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      await page.setViewportSize({ width: 360, height: 800 });
      const mobileAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        mobileAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        )
      ).toEqual([]);

      // Submit via UI
      await page.getByLabel("Full name").fill("Synthetic Capture Lead");
      await page
        .getByLabel("Email address")
        .fill(`capture-${suffix}@example.test`);
      await page.getByLabel(/I agree to be contacted/).check();
      await page.getByRole("button", { name: "Send inquiry" }).click();

      await expect(page.getByText("Inquiry received")).toBeVisible();

      const { data: createdLead } = await admin
        .from("leads")
        .select("team_id, source, consent_contact")
        .eq("team_id", teamId)
        .eq("email", `capture-${suffix}@example.test`)
        .single<{
          team_id: string;
          source: string;
          consent_contact: boolean;
        }>();

      expect(createdLead?.team_id).toBe(teamId);
      expect(createdLead?.source).toBe("website");
      expect(createdLead?.consent_contact).toBe(true);

      // Verify rate limiting returns 429 after 5 requests from the same IP
      const testIp = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
      let got429 = false;
      for (let i = 0; i < 6; i++) {
        const res = await request.post(`/api/capture/${slug}`, {
          headers: { "x-forwarded-for": testIp },
          data: {
            type: "buyer",
            fullName: `Rate Test ${i}`,
            email: `rate-${i}-${suffix}@example.test`,
            consentContact: true,
          },
        });
        if (res.status() === 429) {
          got429 = true;
          break;
        }
      }
      expect(got429).toBe(true);
    } finally {
      if (teamId) {
        await admin.from("teams").delete().eq("id", teamId);
      }
    }
  });
});
