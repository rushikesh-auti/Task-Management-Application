import {
  CalendarDaysIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";

const emptyStates = {
  new: {
    Icon: ClipboardDocumentListIcon,
    iconStyle: "bg-indigo-50 text-indigo-600",
    title: "No tasks yet",
    description:
      "Your task list is ready. Add a task above to organize your work and keep track of deadlines.",
  },
  completed: {
    Icon: CheckCircleIcon,
    iconStyle: "bg-emerald-50 text-emerald-700",
    title: "All tasks completed",
    description:
      "You have finished everything on your list. Add another task whenever you’re ready.",
  },
  matches: {
    Icon: MagnifyingGlassIcon,
    iconStyle: "bg-slate-100 text-slate-600",
    title: "No matching tasks",
    description: "Try changing your search or filters to find what you need.",
  },
};

function WelcomeMessage({
  state = "new",
  dueDateFilter,
  onClearFilters,
  onClearDueDateFilter,
}) {
  const isDueDateState = state === "due-date";
  const content = isDueDateState
    ? {
      Icon: CalendarDaysIcon,
      iconStyle: "bg-sky-50 text-sky-700",
      title: dueDateFilter === "Overdue"
        ? "No matching overdue tasks"
        : "No matching tasks due today",
      description: dueDateFilter === "Overdue"
        ? "No overdue tasks match your current criteria. Show tasks with any due date to see the rest."
        : "No tasks due today match your current criteria. Show tasks with any due date to see the rest.",
    }
    : emptyStates[state] || emptyStates.new;
  const { Icon } = content;

  return (
    <section
      aria-labelledby="task-empty-state-heading"
      className="mx-auto mt-8 flex max-w-3xl flex-col items-center rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center shadow-sm sm:px-8 sm:py-12"
    >
      <div
        aria-hidden="true"
        className={`flex h-14 w-14 items-center justify-center rounded-2xl sm:h-16 sm:w-16 ${content.iconStyle}`}
      >
        <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
      </div>

      <h2
        className="mt-5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
        id="task-empty-state-heading"
      >
        {content.title}
      </h2>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 sm:text-base">
        {content.description}
      </p>

      {state === "new" && (
        <p className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-800">
          Start by adding your first task above.
        </p>
      )}

      {state === "matches" && onClearFilters && (
        <button
          className="mt-5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          onClick={onClearFilters}
          type="button"
        >
          Clear search and filters
        </button>
      )}

      {isDueDateState && onClearDueDateFilter && (
        <button
          className="mt-5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          onClick={onClearDueDateFilter}
          type="button"
        >
          Show all due dates
        </button>
      )}
    </section>
  );
}

export default WelcomeMessage;
