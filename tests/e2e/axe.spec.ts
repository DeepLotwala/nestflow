import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TEST_PASSWORD = "Axe-Test-Password-1234!";
const AXE_RESULTS_DIR = path.join(process.cwd(), "test-results", "axe");

interface AxeReportEntry {
  page: string;
  url: string;
  totalViolations: number;
  seriousOrCriticalCount: number;
  violations: Array<{
    id: string;
    impact: string | null | undefined;
    description: string;
    helpUrl: string;
    nodes: number;
  }>;
}

async function runAxeAndSave(
  page: Page,
  name: string,
  allReports: AxeReportEntry[]
) {
  const results = await new AxeBuilder({ page }).analyze();
  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );

  const report: AxeReportEntry = {
    page: name,
    url: page.url(),
    totalViolations: results.violations.length,
    seriousOrCriticalCount: seriousOrCritical.length,
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      helpUrl: v.helpUrl,
      nodes: v.nodes.length,
    })),
  };

  allReports.push(report);
  mkdirSync(AXE_RESULTS_DIR, { recursive: true });
  writeFileSync(
    path.join(AXE_RESULTS_DIR, `${name}.json`),
    JSON.stringify(results, null, 2)
  );

  expect(
    seriousOrCritical,
    `Serious or critical axe violations on ${name}: ${JSON.stringify(seriousOrCritical, null, 2)}`
  ).toEqual([]);
}

test.describe("Accessibility (axe) checks across all pages", () => {
  test("passes axe serious/critical checks on public and authenticated pages", async ({
    page,
  }) => {
    const reports: AxeReportEntry[] = [];

    // 1. Public auth pages
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    await runAxeAndSave(page, "login", reports);

    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: /create your team/i })
    ).toBeVisible();
    await runAxeAndSave(page, "signup", reports);

    test.skip(
      !supabaseUrl || !serviceRoleKey,
      "Supabase URL or service-role key not configured"
    );

    const admin = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `axe-admin-${suffix}@example.test`;
    let userId = "";
    let teamId = "";

    try {
      const { data: userRes, error: userErr } =
        await admin.auth.admin.createUser({
          email,
          password: TEST_PASSWORD,
          email_confirm: true,
          user_metadata: {
            full_name: "Axe Admin",
            team_name: `Axe Team ${suffix}`,
          },
        });
      if (userErr || !userRes.user) {
        throw new Error(`Failed to create user: ${userErr?.message}`);
      }
      userId = userRes.user.id;

      const { data: prof } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", userId)
        .single<{ team_id: string }>();
      teamId = prof!.team_id;

      const { data: team } = await admin
        .from("teams")
        .select("slug")
        .eq("id", teamId)
        .single<{ slug: string }>();

      // 2. Public capture form
      await page.goto(`/capture/${team!.slug}`);
      await expect(
        page.getByRole("button", { name: /submit|request|send/i })
      ).toBeVisible();
      await runAxeAndSave(page, "public-form", reports);

      // 3. Sign in as admin
      await page.goto("/login");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(TEST_PASSWORD);
      await page.getByRole("button", { name: /sign in/i }).click();
      await page.waitForURL("**/dashboard");

      // 4. Authenticated pages
      const authedPages: Array<{ name: string; path: string }> = [
        { name: "dashboard", path: "/dashboard" },
        { name: "leads", path: "/leads" },
        { name: "pipeline", path: "/pipeline" },
        { name: "tasks", path: "/tasks" },
        { name: "listings", path: "/listings" },
        { name: "team", path: "/team" },
      ];

      for (const entry of authedPages) {
        await page.goto(entry.path);
        await expect(page.locator("main")).toBeVisible();
        await runAxeAndSave(page, entry.name, reports);
      }

      mkdirSync(AXE_RESULTS_DIR, { recursive: true });
      writeFileSync(
        path.join(AXE_RESULTS_DIR, "summary.json"),
        JSON.stringify(reports, null, 2)
      );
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
