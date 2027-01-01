import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";

function AppName() {
  return (
    <header className="min-w-0 flex-1">
      <div className="flex items-start gap-4">
        <div
          aria-hidden="true"
          className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm"
        >
          <ClipboardDocumentListIcon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-700">
            Productivity App
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Task Manager
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Keep track of your daily tasks, manage deadlines, and stay
            organized.
          </p>
        </div>
      </div>
    </header>
  );
}

export default AppName;