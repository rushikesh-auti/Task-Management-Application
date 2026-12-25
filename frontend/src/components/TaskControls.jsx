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

  return (
    <section className="mx-auto mt-6 w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
        <input
          aria-label="Search tasks"
          type="search"
          placeholder="Search title or description..."
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-4 py-2.5 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 lg:col-span-2"
        />

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => onStatusChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="All">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(event) => onPriorityChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="All">All priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(event) => onCategoryChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="All">All categories</option>
          <option value="Personal">Personal</option>
          <option value="Work">Work</option>
          <option value="Study">Study</option>
          <option value="Other">Other</option>
        </select>

        <select
          aria-label="Filter by due date"
          value={dueDateFilter}
          onChange={(event) => onDueDateChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="All">All tasks</option>
          <option value="Overdue">Overdue</option>
          <option value="Due Today">Due today</option>
        </select>

        <select
          aria-label="Sort tasks"
          value={sortOption}
          onChange={(event) => onSortChange(event.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 md:col-span-1"
        >
          <option value="created-desc">Created: newest</option>
          <option value="created-asc">Created: oldest</option>
          <option value="due-asc">Due date: earliest</option>
          <option value="due-desc">Due date: latest</option>
          <option value="priority-desc">Priority: high to low</option>
          <option value="priority-asc">Priority: low to high</option>
        </select>

        {hasActiveControls && (
          <button
            onClick={onClear}
            type="button"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 md:col-span-1"
          >
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}

export default TaskControls;
