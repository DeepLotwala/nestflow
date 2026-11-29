import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkLeadEmailEligibility,
  isAllowedRecipientInDev,
  renderEmailHtml,
  UNSUBSCRIBE_NOTE,
} from "../src/lib/email/templates";

const mockRequireUserProfile = vi.fn();
const mockCheckRateLimit = vi.fn();
const mockRevalidatePath = vi.fn();
const mockFetch = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("../src/lib/supabase/profile", () => ({
  requireUserProfile: (...args: unknown[]) => mockRequireUserProfile(...args),
}));

vi.mock("../src/lib/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
}));

vi.stubGlobal("fetch", mockFetch);

import { sendLeadEmailAction } from "../src/lib/email/actions";

const LEAD_ID = "11111111-1111-4111-8111-111111111111";
const TEMPLATE_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";

function makeLeadQueryClient(lead: Record<string, unknown> | null) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: lead, error: null }),
        }),
      }),
    }),
  };
}

describe("email template merge-field escaping", () => {
  it("escapes HTML in merge fields and template text and appends unsubscribe note", () => {
    const html = renderEmailHtml(
      "Hi {{lead_name}},\nI am {{agent_name}} covering {{area}}.",
      {
        leadName: '<script>alert("xss")</script>',
        agentName: 'Bob & "Sue"',
        area: "<img src=x onerror=alert(1)>",
      }
    );

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img ");
    expect(html).toContain(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
    expect(html).toContain("Bob &amp; &quot;Sue&quot;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain(UNSUBSCRIBE_NOTE);
  });
});

describe("email consent, opt-out, and dev allow-list checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({ allowed: true, retryAfterSeconds: 0 });
  });

  it("refuses to send if consent_contact is false", async () => {
    const eligibility = checkLeadEmailEligibility({
      email: "lead@example.com",
      consent_contact: false,
      email_opt_out: false,
    });
    expect(eligibility.ok).toBe(false);

    mockRequireUserProfile.mockResolvedValue({
      supabase: makeLeadQueryClient({
        id: LEAD_ID,
        full_name: "Lead One",
        email: "lead@example.com",
        area_of_interest: "Downtown",
        consent_contact: false,
        email_opt_out: false,
        first_contacted_at: null,
      }),
      profile: {
        id: USER_ID,
        fullName: "Agent One",
        email: "agent@example.com",
        role: "agent",
        teamId: "44444444-4444-4444-8444-444444444444",
        teamName: "Acme",
      },
    });

    const res = await sendLeadEmailAction({
      leadId: LEAD_ID,
      templateId: TEMPLATE_ID,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/consent/i);
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("blocks sending when email_opt_out is true", async () => {
    const eligibility = checkLeadEmailEligibility({
      email: "lead@example.com",
      consent_contact: true,
      email_opt_out: true,
    });
    expect(eligibility.ok).toBe(false);

    mockRequireUserProfile.mockResolvedValue({
      supabase: makeLeadQueryClient({
        id: LEAD_ID,
        full_name: "Lead Two",
        email: "lead@example.com",
        area_of_interest: "Northside",
        consent_contact: true,
        email_opt_out: true,
        first_contacted_at: null,
      }),
      profile: {
        id: USER_ID,
        fullName: "Agent One",
        email: "agent@example.com",
        role: "agent",
        teamId: "44444444-4444-4444-8444-444444444444",
        teamName: "Acme",
      },
    });

    const res = await sendLeadEmailAction({
      leadId: LEAD_ID,
      templateId: TEMPLATE_ID,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/opted out/i);
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("restricts recipients in development to @example.com or EMAIL_ALLOWLIST", () => {
    expect(isAllowedRecipientInDev("test@example.com", "development", "")).toBe(
      true
    );
    expect(
      isAllowedRecipientInDev("realperson@gmail.com", "development", "")
    ).toBe(false);
    expect(
      isAllowedRecipientInDev(
        "qa@mydomain.org",
        "development",
        "other@mydomain.org, qa@mydomain.org"
      )
    ).toBe(true);
    expect(
      isAllowedRecipientInDev("realperson@gmail.com", "production", "")
    ).toBe(true);
  });
});
