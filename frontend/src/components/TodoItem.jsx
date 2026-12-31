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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md">
      {isEditing ? (
        <div className="space-y-4">
          <input
            type="text"
            value={editValues.task}
            maxLength={500}
            onChange={(e) =>
              setEditValues({ ...editValues, task: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
          />

          <input
            type="date"
            value={editValues.date}
            onChange={(e) =>
              setEditValues({ ...editValues, date: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
          />

          <textarea
            aria-label="Task description"
            placeholder="Description (optional)"
            maxLength={5000}
            value={editValues.description}
            onChange={(e) =>
              setEditValues({ ...editValues, description: e.target.value })
            }
            className="min-h-24 w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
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
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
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
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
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
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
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
              className="w-full rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-indigo-500"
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
                className="w-20 rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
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
                  className="rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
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

          <div className="flex justify-end gap-3">
            <button
              onClick={handleCancel}
              className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 hover:bg-slate-100"
            >
              <XMarkIcon className="h-5 w-5" />
              Cancel
            </button>

            <button
              onClick={handleSave}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
            >
              <CheckIcon className="h-5 w-5" />
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <input
              type="checkbox"
              checked={status === "Completed"}
              onChange={() => onCompleteClick(id)}
              className="h-5 w-5 accent-indigo-600"
            />

            <div className="min-w-0">
              <h3
                className={`text-lg font-semibold ${
                  status === "Completed"
                    ? "text-slate-400 line-through"
                    : "text-slate-900"
                }`}
              >
                {todoName}
              </h3>

              {description && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                  {description}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <CalendarDaysIcon className="h-4 w-4 shrink-0" />

                <span>
                  {formatTaskDate(todoDate)}
                </span>
                {getRecurrenceLabel(recurrence) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                    <ArrowPathIcon className="h-3.5 w-3.5" />
                    {getRecurrenceLabel(recurrence)}
                  </span>
                )}
                {isOverdue && (
                  <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                    Overdue
                  </span>
                )}
                {isDueToday && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                    Due Today
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
                  {status}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  {priority}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  {category}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleStartEditing}
              className="rounded-lg p-2 text-indigo-600 transition hover:bg-indigo-50"
              title="Edit Task"
            >
              <PencilSquareIcon className="h-5 w-5" />
            </button>

            <button
              onClick={() => onDeleteClick(id)}
              className="rounded-lg p-2 text-red-600 transition hover:bg-red-50"
              title="Delete Task"
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default TodoItem;
