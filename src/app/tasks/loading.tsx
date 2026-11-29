export default function TasksLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading tasks"
      className="flex min-h-screen flex-col bg-[var(--bg)] md:flex-row"
    >
      <div className="h-16 bg-[var(--sidebar)] md:h-auto md:w-[232px] md:shrink-0" />
      <div className="flex flex-1 flex-col">
        <div className="h-16 border-b border-[var(--hairline)] bg-[var(--surface)]" />
        <div className="space-y-8 px-6 py-8 md:px-10 md:py-10">
          <div className="space-y-2">
            <div className="h-8 w-32 rounded-[10px] bg-[var(--hairline)]" />
            <div className="h-5 w-64 rounded-[10px] bg-[var(--hairline)]" />
          </div>
          <div className="h-14 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)]" />
          <div className="space-y-3 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6">
            <div className="h-14 rounded-[10px] bg-[var(--bg)]" />
            <div className="h-14 rounded-[10px] bg-[var(--bg)]" />
            <div className="h-14 rounded-[10px] bg-[var(--bg)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
