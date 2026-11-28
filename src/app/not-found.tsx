import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 py-16 text-center"
    >
      <div className="max-w-md space-y-4 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-8 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
          404
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
          Page not found
        </h1>
        <p className="text-base text-[var(--muted)]">
          The page you requested does not exist or has been moved.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
