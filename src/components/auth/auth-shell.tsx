import Link from "next/link";

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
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
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12"
      >
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <div className="mb-6 space-y-2">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {title}
            </h1>
            <p className="text-base text-[var(--muted)]">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
