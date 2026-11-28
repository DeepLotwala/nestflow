import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 md:px-10">
          <span className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            NestFlow
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)] sm:inline-flex">
              Synthetic Demo
            </span>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-16 md:px-10"
      >
        <div className="max-w-2xl space-y-6">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.025em] text-[var(--ink)] sm:text-[48px]">
            Lead-to-close CRM for small real estate teams.
          </h1>
          <p className="text-lg leading-relaxed text-[var(--muted)]">
            Capture leads, assign them fast, follow up on schedule, and track
            every stage from first inquiry to closing.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/signup"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-6 py-2.5 text-base font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Create a team
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-6 py-2.5 text-base font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--hairline)] bg-[var(--surface)]">
        <div className="mx-auto max-w-6xl px-6 py-4 text-sm text-[var(--muted)] md:px-10">
          NestFlow Demo — All data is synthetic.
        </div>
      </footer>
    </div>
  );
}
