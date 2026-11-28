import { describe, expect, it } from "vitest";
import { publicCaptureSchema } from "../src/lib/capture/schema";

describe("publicCaptureSchema", () => {
  it("accepts a valid lead capture payload", () => {
    const result = publicCaptureSchema.safeParse({
      type: "buyer",
      fullName: "Jordan Rivera",
      email: "jordan@example.test",
      phone: "+1 (555) 234-5678",
      budgetMin: 350000,
      budgetMax: 550000,
      timeline: "3 months",
      areaOfInterest: "Northside",
      consentContact: true,
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid phone format", () => {
    const result = publicCaptureSchema.safeParse({
      type: "buyer",
      fullName: "Jordan Rivera",
      phone: "asdf",
      consentContact: true,
    });

    expect(result.success).toBe(false);
  });

  it("rejects budgets above 100,000,000", () => {
    const result = publicCaptureSchema.safeParse({
      type: "buyer",
      fullName: "Jordan Rivera",
      email: "jordan@example.test",
      budgetMax: 1e15,
      consentContact: true,
    });

    expect(result.success).toBe(false);
  });

  it("rejects unexpected team_id field", () => {
    const result = publicCaptureSchema.safeParse({
      type: "buyer",
      fullName: "Jordan Rivera",
      email: "jordan@example.test",
      consentContact: true,
      team_id: "00000000-0000-0000-0000-000000000000",
    });

    expect(result.success).toBe(false);
  });
});
