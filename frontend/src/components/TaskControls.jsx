function TaskControls({
  searchQuery,
  statusFilter,
  priorityFilter,
  categoryFilter,
  dueDateFilter,
  sortOption,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  onCategoryChange,
  onDueDateChange,
  onSortChange,
  onClear,
}) {
  const hasActiveControls =
    searchQuery ||
    statusFilter !== "All" ||
    priorityFilter !== "All" ||
    categoryFilter !== "All" ||
    dueDateFilter !== "All";

  const controlClassName =
    "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200";
  const labelClassName =
    "flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-slate-600";

  return (
    <section
      aria-label="Task search and filters"
      className="mx-auto mt-6 w-full max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900">Find tasks</h3>
        <p className="mt-1 text-xs text-slate-500">
          Search by keyword, or narrow results using the filters.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <label className={`${labelClassName} xl:col-span-2`}>
          Search tasks
          <input
            aria-label="Search tasks"
            type="search"
            placeholder="Title or description"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            className={`${controlClassName} px-4`}
          />
        </label>

        <label className={labelClassName}>
          Status
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => onStatusChange(event.target.value)}
            className={controlClassName}
          >
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </label>

        <label className={labelClassName}>
          Priority
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(event) => onPriorityChange(event.target.value)}
            className={controlClassName}
          >
            <option value="All">All priorities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </label>

        <label className={labelClassName}>
          Category
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(event) => onCategoryChange(event.target.value)}
            className={controlClassName}
          >
            <option value="All">All categories</option>
            <option value="Personal">Personal</option>
            <option value="Work">Work</option>
            <option value="Study">Study</option>
            <option value="Other">Other</option>
          </select>
        </label>

        <label className={labelClassName}>
          Due date
          <select
            aria-label="Filter by due date"
            value={dueDateFilter}
            onChange={(event) => onDueDateChange(event.target.value)}
            className={controlClassName}
          >
            <option value="All">All tasks</option>
            <option value="Overdue">Overdue</option>
            <option value="Due Today">Due today</option>
          </select>
        </label>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
        <label className={labelClassName}>
          Sort by
          <select
            aria-label="Sort tasks"
            value={sortOption}
            onChange={(event) => onSortChange(event.target.value)}
            className={controlClassName}
          >
            <option value="created-desc">Created: newest</option>
            <option value="created-asc">Created: oldest</option>
            <option value="due-asc">Due date: earliest</option>
            <option value="due-desc">Due date: latest</option>
            <option value="priority-desc">Priority: high to low</option>
            <option value="priority-asc">Priority: low to high</option>
          </select>
        </label>

        {hasActiveControls && (
          <button
            aria-label="Clear search and filters"
            className="min-h-10 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:justify-self-end"
            onClick={onClear}
            type="button"
          >
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}

export default TaskControls;
