import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireUserProfile = vi.fn();
const mockCreateUser = vi.fn();
const mockGetUserById = vi.fn();
const mockUpdateUserById = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("../src/lib/supabase/profile", () => ({
  requireUserProfile: (...args: unknown[]) => mockRequireUserProfile(...args),
}));

vi.mock("../src/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      admin: {
        createUser: (...args: unknown[]) => mockCreateUser(...args),
        getUserById: (...args: unknown[]) => mockGetUserById(...args),
        updateUserById: (...args: unknown[]) => mockUpdateUserById(...args),
      },
    },
  }),
}));

import {
  addTeamMemberAction,
  deactivateMemberAction,
  toggleAcceptsLeadsAction,
} from "../src/lib/team/actions";

const ADMIN_TEAM_ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_USER_ID = "22222222-2222-4222-8222-222222222222";
const AGENT_USER_ID = "33333333-3333-4333-8333-333333333333";

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("team member server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects addTeamMemberAction when caller is an agent", async () => {
    mockRequireUserProfile.mockResolvedValue({
      supabase: {},
      profile: {
        id: AGENT_USER_ID,
        fullName: "Agent One",
        email: "agent@example.com",
        role: "agent",
        teamId: ADMIN_TEAM_ID,
        teamName: "Acme Realty",
      },
    });

    const result = await addTeamMemberAction(
      makeFormData({
        fullName: "New Agent",
        email: "new.agent@example.com",
        role: "agent",
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/admin/i);
    }
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  it("ignores team_id sent in the form and uses the admin profile team_id", async () => {
    mockRequireUserProfile.mockResolvedValue({
      supabase: {},
      profile: {
        id: ADMIN_USER_ID,
        fullName: "Admin One",
        email: "admin@example.com",
        role: "admin",
        teamId: ADMIN_TEAM_ID,
        teamName: "Acme Realty",
      },
    });

    mockCreateUser.mockResolvedValue({
      data: { user: { id: "44444444-4444-4444-8444-444444444444" } },
      error: null,
    });

    const result = await addTeamMemberAction(
      makeFormData({
        fullName: "Jordan Taylor",
        email: "Jordan.Taylor@Example.com",
        role: "agent",
        team_id: "99999999-9999-4999-8999-999999999999",
      }),
    );

    expect(result.ok).toBe(true);
    expect(mockCreateUser).toHaveBeenCalledTimes(1);
    const callArg = mockCreateUser.mock.calls[0]?.[0] as {
      email: string;
      password: string;
      email_confirm: boolean;
      app_metadata: { team_id: string; role: string };
      user_metadata: { full_name: string };
    };
    expect(callArg.email).toBe("jordan.taylor@example.com");
    expect(callArg.email_confirm).toBe(true);
    expect(callArg.password.length).toBeGreaterThanOrEqual(12);
    expect(callArg.app_metadata).toEqual({
      team_id: ADMIN_TEAM_ID,
      role: "agent",
    });
    expect(callArg.user_metadata).toEqual({
      full_name: "Jordan Taylor",
    });
  });

  it("rejects an invalid role", async () => {
    mockRequireUserProfile.mockResolvedValue({
      supabase: {},
      profile: {
        id: ADMIN_USER_ID,
        fullName: "Admin One",
        email: "admin@example.com",
        role: "admin",
        teamId: ADMIN_TEAM_ID,
        teamName: "Acme Realty",
      },
    });

    const result = await addTeamMemberAction(
      makeFormData({
        fullName: "Jordan Taylor",
        email: "jordan@example.com",
        role: "superadmin",
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors?.role).toMatch(/agent or admin/i);
    }
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  it("rejects toggleAcceptsLeadsAction for an agent", async () => {
    mockRequireUserProfile.mockResolvedValue({
      supabase: {},
      profile: {
        id: AGENT_USER_ID,
        fullName: "Agent One",
        email: "agent@example.com",
        role: "agent",
        teamId: ADMIN_TEAM_ID,
        teamName: "Acme Realty",
      },
    });

    const result = await toggleAcceptsLeadsAction({
      memberId: AGENT_USER_ID,
      acceptsLeads: false,
    });

    expect(result.ok).toBe(false);
  });

  it("prevents an admin from deactivating themselves", async () => {
    mockRequireUserProfile.mockResolvedValue({
      supabase: {},
      profile: {
        id: ADMIN_USER_ID,
        fullName: "Admin One",
        email: "admin@example.com",
        role: "admin",
        teamId: ADMIN_TEAM_ID,
        teamName: "Acme Realty",
      },
    });

    const result = await deactivateMemberAction({ memberId: ADMIN_USER_ID });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/own account/i);
    }
    expect(mockUpdateUserById).not.toHaveBeenCalled();
  });
});
