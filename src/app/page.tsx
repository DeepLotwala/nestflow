export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-lg font-bold tracking-tight text-slate-900">
            NestFlow
          </span>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
            Synthetic Demo
          </span>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16"
      >
        <div className="max-w-2xl space-y-6">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Lead-to-close CRM for small real estate teams.
          </h1>
          <p className="text-lg leading-relaxed text-slate-700">
            Capture leads, assign them fast, follow up on schedule, and track
            every stage from first inquiry to closing.
          </p>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4 text-sm text-slate-600">
          NestFlow Demo — All data is synthetic.
        </div>
      </footer>
    </div>
  );
}
