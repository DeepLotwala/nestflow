import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import {
  TasksBoard,
  type TaskBoardItem,
  type TeamMemberOption,
} from "@/components/tasks/tasks-board";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tasks — NestFlow",
};

type RawTaskRow = {
  id: string;
  title: string;
  due_at: string | null;
  completed_at: string | null;
  lead_id: string | null;
  assigned_to: string | null;
  leads: { full_name: string } | { full_name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

type MemberRow = {
  id: string;
  full_name: string;
};

function pickRelation<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function TasksPage() {
  const { supabase, profile } = await requireUserProfile("/tasks");
  const isAdmin = profile.role === "admin";

  const [{ data: tasksData }, { data: membersData }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, due_at, completed_at, lead_id, assigned_to, leads(full_name), profiles(full_name)"
      )
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(200)
      .returns<RawTaskRow[]>(),
    isAdmin
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .order("full_name", { ascending: true })
          .returns<MemberRow[]>()
      : Promise.resolve({ data: [] as MemberRow[] }),
  ]);

  const tasks: TaskBoardItem[] = (tasksData ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    dueAt: row.due_at,
    completedAt: row.completed_at,
    leadId: row.lead_id,
    leadName: pickRelation(row.leads)?.full_name ?? null,
    assignedTo: row.assigned_to,
    assignedToName: pickRelation(row.profiles)?.full_name ?? null,
  }));

  const members: TeamMemberOption[] = (membersData ?? []).map((m) => ({
    id: m.id,
    fullName: m.full_name,
  }));

  return (
    <AppShell
      activeNav="tasks"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={isAdmin}
      title="Tasks"
      subtitle={
        isAdmin
          ? "Track and assign follow-up tasks across your team."
          : "Track your follow-up tasks by due date."
      }
      primaryAction={
        <Link
          href="/leads"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          View leads
        </Link>
      }
    >
      <TasksBoard tasks={tasks} isAdmin={isAdmin} members={members} />
    </AppShell>
  );
}
