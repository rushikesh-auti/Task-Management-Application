import { useState } from "react";
import {
  ArrowPathIcon,
  CalendarDaysIcon,
  PencilSquareIcon,
  TrashIcon,
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { formatTaskDate, getDateKey } from "../utils/taskDates";
import { normalizeRecurrenceInterval } from "../utils/recurrence";

const getRecurrenceLabel = (recurrence) => {
  if (!recurrence || recurrence === "None") return null;

  const interval = recurrence.interval;
  if (recurrence.type === "Custom") {
    const unit = interval === 1
      ? recurrence.unit.slice(0, -1)
      : recurrence.unit;
    return `Every ${interval} ${unit}`;
  }

  if (interval === 1) return `Repeats ${recurrence.type.toLowerCase()}`;

  const unitByType = {
    Daily: "days",
    Weekly: "weeks",
    Monthly: "months",
  };
  return `Every ${interval} ${unitByType[recurrence.type]}`;
};

const statusStyles = {
  Pending: {
    border: "border-l-amber-400",
    badge: "bg-amber-50 text-amber-900",
  },
  "In Progress": {
    border: "border-l-indigo-500",
    badge: "bg-indigo-50 text-indigo-800",
  },
  Completed: {
    border: "border-l-emerald-500",
    badge: "bg-emerald-50 text-emerald-800",
  },
};

const priorityStyles = {
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-amber-50 text-amber-900",
  High: "bg-rose-50 text-rose-800",
};

function TodoItem({
  id,
  todoName,
  todoDate,
  description,
  priority,
  category,
  status,
  recurrence,
  isOverdue,
  isDueToday,
  onDeleteClick,
  onCompleteClick,
  onUpdateClick,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState(null);
  const statusStyle = statusStyles[status] || statusStyles.Pending;
  const priorityStyle = priorityStyles[priority] || priorityStyles.Low;

  const handleSave = async () => {
    if (!editValues.task.trim() || !editValues.date) return;

    const recurrenceToSave = editValues.recurrence === "None"
      ? editValues.recurrence
      : {
        ...editValues.recurrence,
        interval: normalizeRecurrenceInterval(editValues.recurrence.interval),
      };
    const succeeded = await onUpdateClick(id, {
      ...editValues,
      recurrence: recurrenceToSave,
    });
    if (succeeded) setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValues(null);
    setIsEditing(false);
  };

  const handleStartEditing = () => {
    setEditValues({
      task: todoName,
      date: getDateKey(todoDate) || "",
      description,
      priority,
      category,
      status,
      recurrence: recurrence || "None",
    });
    setIsEditing(true);
  };

  const handleRecurrenceChange = (type) => {
    if (type === "None") {
      setEditValues({ ...editValues, recurrence: "None" });
      return;
    }

    const unitByType = {
      Daily: "days",
      Weekly: "weeks",
      Monthly: "months",
    };
    const currentRecurrence = editValues.recurrence;
    setEditValues({
      ...editValues,
      recurrence: {
        type,
        interval: currentRecurrence === "None" ? 1 : currentRecurrence.interval,
        unit: type === "Custom"
          ? (currentRecurrence === "None"
            ? "days"
            : currentRecurrence.unit)
          : unitByType[type],
      },
    });
  };

  return (
    <article
      aria-label={isEditing ? `Editing task: ${todoName}` : undefined}
      aria-labelledby={isEditing ? undefined : `task-title-${id}`}
      className={`rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:shadow-md sm:p-5 ${statusStyle.border}`}
    >
      {isEditing ? (
        <div className="space-y-4">
          <input
            aria-label="Task title"
            type="text"
            value={editValues.task}
            maxLength={500}
            onChange={(e) =>
              setEditValues({ ...editValues, task: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
          />

          <input
            aria-label="Task due date"
            type="date"
            value={editValues.date}
            onChange={(e) =>
              setEditValues({ ...editValues, date: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
          />

          <textarea
            aria-label="Task description"
            placeholder="Description (optional)"
            maxLength={5000}
            value={editValues.description}
            onChange={(e) =>
              setEditValues({ ...editValues, description: e.target.value })
            }
            className="min-h-24 w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <select
              aria-label="Task recurrence"
              value={
                editValues.recurrence === "None"
                  ? "None"
                  : editValues.recurrence.type
              }
              onChange={(e) => handleRecurrenceChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
            >
              <option value="None">Does not repeat</option>
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
              <option value="Custom">Custom</option>
            </select>

            <select
              aria-label="Task priority"
              value={editValues.priority}
              onChange={(e) =>
                setEditValues({ ...editValues, priority: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
            >
              <option value="Low">Low priority</option>
              <option value="Medium">Medium priority</option>
              <option value="High">High priority</option>
            </select>

            <select
              aria-label="Task category"
              value={editValues.category}
              onChange={(e) =>
                setEditValues({ ...editValues, category: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
            >
              <option value="Personal">Personal</option>
              <option value="Work">Work</option>
              <option value="Study">Study</option>
              <option value="Other">Other</option>
            </select>

            <select
              aria-label="Task status"
              value={editValues.status}
              onChange={(e) =>
                setEditValues({ ...editValues, status: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {editValues.recurrence !== "None" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="shrink-0 text-sm text-slate-600">
                Repeat every
              </span>
              <input
                aria-label="Recurrence interval"
                type="number"
                min="1"
                step="1"
                value={editValues.recurrence.interval}
                onChange={(e) => {
                  setEditValues({
                    ...editValues,
                    recurrence: {
                      ...editValues.recurrence,
                      interval: e.target.value === ""
                        ? ""
                        : Number(e.target.value),
                    },
                  });
                }}
                className="w-20 rounded-xl border border-slate-300 px-3 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
              />
              {editValues.recurrence.type === "Custom" ? (
                <select
                  aria-label="Custom recurrence unit"
                  value={editValues.recurrence.unit}
                  onChange={(e) =>
                    setEditValues({
                      ...editValues,
                      recurrence: {
                        ...editValues.recurrence,
                        unit: e.target.value,
                      },
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200"
                >
                  <option value="days">days</option>
                  <option value="weeks">weeks</option>
                  <option value="months">months</option>
                </select>
              ) : (
                <span className="text-sm text-slate-600">
                  {editValues.recurrence.unit}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              onClick={handleCancel}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              type="button"
            >
              <XMarkIcon className="h-5 w-5" />
              Cancel
            </button>

            <button
              onClick={handleSave}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              type="button"
            >
              <CheckIcon className="h-5 w-5" />
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <input
              aria-label={
                status === "Completed"
                  ? `Mark task incomplete: ${todoName}`
                  : `Mark task complete: ${todoName}`
              }
              type="checkbox"
              checked={status === "Completed"}
              onChange={() => onCompleteClick(id)}
              className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            />

            <div className="min-w-0 flex-1">
              <h3
                id={`task-title-${id}`}
                className={`break-words text-base font-semibold sm:text-lg ${
                  status === "Completed"
                    ? "text-slate-600 line-through"
                    : "text-slate-900"
                }`}
              >
                {todoName}
              </h3>

              {description && (
                <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {description}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <time
                  aria-label={`Due date: ${formatTaskDate(todoDate)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-700"
                  dateTime={getDateKey(todoDate) || undefined}
                >
                  <CalendarDaysIcon
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-500"
                  />
                  {formatTaskDate(todoDate)}
                </time>
                {getRecurrenceLabel(recurrence) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800">
                    <ArrowPathIcon
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                    />
                    {getRecurrenceLabel(recurrence)}
                  </span>
                )}
                {isOverdue && (
                  <span className="rounded-full bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-800">
                    Overdue
                  </span>
                )}
                {isDueToday && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-950">
                    Due Today
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="sr-only">Status: </span>
                <span className={`rounded-full px-2.5 py-1.5 ${statusStyle.badge}`}>
                  {status}
                </span>
                <span className={`rounded-full px-2.5 py-1.5 ${priorityStyle}`}>
                  Priority: {priority}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1.5 text-slate-700">
                  Category: {category}
                </span>
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:shrink-0">
            <button
              aria-label={`Edit task: ${todoName}`}
              onClick={handleStartEditing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-800 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              title="Edit Task"
              type="button"
            >
              <PencilSquareIcon aria-hidden="true" className="h-4 w-4" />
              Edit
            </button>

            <button
              aria-label={`Delete task: ${todoName}`}
              onClick={() => onDeleteClick(id)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
              title="Delete Task"
              type="button"
            >
              <TrashIcon aria-hidden="true" className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default TodoItem;
