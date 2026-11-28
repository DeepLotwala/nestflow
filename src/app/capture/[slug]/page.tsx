import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaptureForm } from "@/components/capture/capture-form";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type CapturePageProps = {
  params: Promise<{ slug: string }>;
};

type TeamLookup = {
  id: string;
  name: string;
  slug: string;
};

export async function generateMetadata({
  params,
}: CapturePageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Contact ${slug} — NestFlow`,
  };
}

export default async function CapturePage({ params }: CapturePageProps) {
  const { slug } = await params;
  const admin = createAdminClient();

  const { data: team } = await admin
    .from("teams")
    .select("id, name, slug")
    .eq("slug", slug)
    .maybeSingle<TeamLookup>();

  if (!team) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 md:px-10">
          <Link
            href="/"
            className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            NestFlow
          </Link>
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
            Synthetic Demo
          </span>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-2xl flex-1 px-6 py-12 md:py-16"
      >
        <div className="mb-8 space-y-2">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            {team.name}
          </p>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--ink)] sm:text-[40px] sm:leading-tight">
            Tell us what you&apos;re looking for.
          </h1>
          <p className="text-base text-[var(--muted)]">
            Share your timeline and preferences so an agent on {team.name} can
            follow up right away.
          </p>
        </div>

        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)] sm:p-8">
          <CaptureForm slug={team.slug} teamName={team.name} />
        </div>
      </main>
    </div>
  );
}
