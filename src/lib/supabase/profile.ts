import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentProfile = {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "agent" | null;
  teamId: string | null;
  teamName: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string;
  role: "admin" | "agent";
  team_id: string;
  teams: { name: string } | { name: string }[] | null;
};

export async function requireUserProfile(nextPath: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  // Always read role and team from Postgres (RLS-enforced), never from user_metadata.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, team_id, teams(name)")
    .eq("id", user.id)
    .single<ProfileRow>();

  const teamName = profile?.teams
    ? Array.isArray(profile.teams)
      ? (profile.teams[0]?.name ?? null)
      : profile.teams.name
    : null;

  const fallbackName = user.email?.split("@")[0] ?? "Team member";

  return {
    supabase,
    user,
    profile: {
      id: user.id,
      fullName: profile?.full_name ?? fallbackName,
      email: user.email ?? "",
      role: profile?.role ?? null,
      teamId: profile?.team_id ?? null,
      teamName,
    } satisfies CurrentProfile,
  };
}
