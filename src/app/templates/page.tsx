import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import {
  TemplatesManager,
  type EmailTemplateItem,
} from "@/components/email/templates-manager";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Templates — NestFlow",
};

export default async function TemplatesPage() {
  const { supabase, profile } = await requireUserProfile("/templates");

  const { data } = await supabase
    .from("email_templates")
    .select("id, name, subject, body")
    .order("created_at", { ascending: false })
    .returns<EmailTemplateItem[]>();

  return (
    <AppShell
      activeNav="templates"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={profile.role === "admin"}
      title="Email templates"
      subtitle={
        profile.role === "admin"
          ? "Create and manage reusable email templates for your team."
          : "Browse your team's email templates to use on lead pages."
      }
    >
      <TemplatesManager
        templates={data ?? []}
        isAdmin={profile.role === "admin"}
      />
    </AppShell>
  );
}
