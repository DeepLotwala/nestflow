export default function TemplatesLoading() {
  return (
    <div className="min-h-screen bg-[var(--bg)] p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-[10px] bg-[var(--hairline)]" />
        <div className="h-56 animate-pulse rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)]" />
        <div className="h-64 animate-pulse rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
