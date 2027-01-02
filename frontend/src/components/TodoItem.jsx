import { useRef, useState } from "react";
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

const editFieldClassName =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-50";
const editLabelClassName = "mb-1.5 block text-sm font-medium text-slate-700";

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
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const statusStyle = statusStyles[status] || statusStyles.Pending;
  const priorityStyle = priorityStyles[priority] || priorityStyles.Low;

  const handleSave = async (event) => {
    event.preventDefault();
    if (saveInProgress.current) return;

    setSubmitError("");
    setSaveSuccess("");
    const nextFieldErrors = {};
    if (!editValues.task.trim()) {
      nextFieldErrors.task = "Enter a task title.";
    }
    if (!editValues.date) {
      nextFieldErrors.date = "Choose a deadline.";
    }
    setFieldErrors(nextFieldErrors);

    if (Object.keys(nextFieldErrors).length > 0) return;

    const recurrenceToSave = editValues.recurrence === "None"
      ? editValues.recurrence
      : {
        ...editValues.recurrence,
        interval: normalizeRecurrenceInterval(editValues.recurrence.interval),
      };
    saveInProgress.current = true;
    setIsSaving(true);
    const closeAfterSuccess = () => {
      setEditValues(null);
      setIsEditing(false);
      setSaveSuccess("Task updated successfully.");
    };
    let successCallbackCalled = false;
    try {
      const succeeded = await onUpdateClick(
        id,
        {
          ...editValues,
          recurrence: recurrenceToSave,
        },
        () => {
          successCallbackCalled = true;
          closeAfterSuccess();
        },
      );
      if (!succeeded) {
        setSubmitError(
          "Changes were not saved. Review the error above and try again.",
        );
        return;
      }
      if (!successCallbackCalled) closeAfterSuccess();
    } catch (error) {
      setSubmitError(
        error.message || "Changes could not be saved. Please try again.",
      );
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValues(null);
    setIsEditing(false);
    setFieldErrors({});
    setSubmitError("");
    setSaveSuccess("");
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
    setFieldErrors({});
    setSubmitError("");
    setSaveSuccess("");
    setIsEditing(true);
  };

  const handleEditFieldChange = (field, value) => {
    setEditValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
    setSubmitError("");
  };

  const handleRecurrenceChange = (type) => {
    setSubmitError("");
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
      {saveSuccess && !isEditing && (
        <p
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {saveSuccess}
        </p>
      )}
      {isEditing ? (
        <form
          aria-busy={isSaving}
          className="space-y-4"
          noValidate
          onSubmit={handleSave}
        >
          {submitError && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              role="alert"
            >
              {submitError}
            </p>
          )}

          <fieldset
            className="min-w-0 border-0 p-0"
            disabled={isSaving}
          >
            <legend className="sr-only">Edit task details</legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-title-${id}`}
                >
                  Task title <span className="text-red-700">*</span>
                </label>
                <input
                  aria-describedby={
                    fieldErrors.task ? `edit-task-title-error-${id}` : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.task)}
                  className={`${editFieldClassName} ${
                    fieldErrors.task ? "border-red-500" : ""
                  }`}
                  id={`edit-task-title-${id}`}
                  maxLength={500}
                  onChange={(event) =>
                    handleEditFieldChange("task", event.target.value)
                  }
                  required
                  type="text"
                  value={editValues.task}
                />
                {fieldErrors.task && (
                  <p
                    className="mt-1.5 text-sm text-red-700"
                    id={`edit-task-title-error-${id}`}
                  >
                    {fieldErrors.task}
                  </p>
                )}
              </div>

              <div>
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-date-${id}`}
                >
                  Deadline <span className="text-red-700">*</span>
                </label>
                <input
                  aria-describedby={
                    fieldErrors.date ? `edit-task-date-error-${id}` : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.date)}
                  className={`${editFieldClassName} ${
                    fieldErrors.date ? "border-red-500" : ""
                  }`}
                  id={`edit-task-date-${id}`}
                  onChange={(event) =>
                    handleEditFieldChange("date", event.target.value)
                  }
                  required
                  type="date"
                  value={editValues.date}
                />
                {fieldErrors.date && (
                  <p
                    className="mt-1.5 text-sm text-red-700"
                    id={`edit-task-date-error-${id}`}
                  >
                    {fieldErrors.date}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-description-${id}`}
                >
                  Description{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  className={`${editFieldClassName} min-h-24`}
                  id={`edit-task-description-${id}`}
                  maxLength={5000}
                  onChange={(event) =>
                    handleEditFieldChange("description", event.target.value)
                  }
                  value={editValues.description}
                />
              </div>

              <div>
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-status-${id}`}
                >
                  Status
                </label>
                <select
                  className={editFieldClassName}
                  id={`edit-task-status-${id}`}
                  onChange={(event) =>
                    handleEditFieldChange("status", event.target.value)
                  }
                  value={editValues.status}
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div>
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-priority-${id}`}
                >
                  Priority
                </label>
                <select
                  className={editFieldClassName}
                  id={`edit-task-priority-${id}`}
                  onChange={(event) =>
                    handleEditFieldChange("priority", event.target.value)
                  }
                  value={editValues.priority}
                >
                  <option value="Low">Low priority</option>
                  <option value="Medium">Medium priority</option>
                  <option value="High">High priority</option>
                </select>
              </div>

              <div>
                <label
                  className={editLabelClassName}
                  htmlFor={`edit-task-category-${id}`}
                >
                  Category
                </label>
                <select
                  className={editFieldClassName}
                  id={`edit-task-category-${id}`}
                  onChange={(event) =>
                    handleEditFieldChange("category", event.target.value)
                  }
                  value={editValues.category}
                >
                  <option value="Personal">Personal</option>
                  <option value="Work">Work</option>
                  <option value="Study">Study</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
                <legend className="px-1 text-sm font-semibold text-slate-800">
                  Recurrence
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className={editLabelClassName}
                      htmlFor={`edit-task-recurrence-${id}`}
                    >
                      Repeat
                    </label>
                    <select
                      aria-label="Task recurrence"
                      className={editFieldClassName}
                      id={`edit-task-recurrence-${id}`}
                      onChange={(event) =>
                        handleRecurrenceChange(event.target.value)
                      }
                      value={
                        editValues.recurrence === "None"
                          ? "None"
                          : editValues.recurrence.type
                      }
                    >
                      <option value="None">Does not repeat</option>
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Custom">Custom</option>
                    </select>
                  </div>

                  {editValues.recurrence !== "None" && (
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-28">
                        <label
                          className={editLabelClassName}
                          htmlFor={`edit-task-interval-${id}`}
                        >
                          Repeat every
                        </label>
                        <input
                          aria-label="Recurrence interval"
                          className={editFieldClassName}
                          id={`edit-task-interval-${id}`}
                          min="1"
                          onChange={(event) => {
                            setSubmitError("");
                            setEditValues({
                              ...editValues,
                              recurrence: {
                                ...editValues.recurrence,
                                interval: event.target.value === ""
                                  ? ""
                                  : Number(event.target.value),
                              },
                            });
                          }}
                          step="1"
                          type="number"
                          value={editValues.recurrence.interval}
                        />
                      </div>
                      {editValues.recurrence.type === "Custom" ? (
                        <div className="min-w-32 flex-1">
                          <label
                            className={editLabelClassName}
                            htmlFor={`edit-task-unit-${id}`}
                          >
                            Unit
                          </label>
                          <select
                            aria-label="Custom recurrence unit"
                            className={editFieldClassName}
                            id={`edit-task-unit-${id}`}
                            onChange={(event) => {
                              setSubmitError("");
                              setEditValues({
                                ...editValues,
                                recurrence: {
                                  ...editValues.recurrence,
                                  unit: event.target.value,
                                },
                              });
                            }}
                            value={editValues.recurrence.unit}
                          >
                            <option value="days">Days</option>
                            <option value="weeks">Weeks</option>
                            <option value="months">Months</option>
                          </select>
                        </div>
                      ) : (
                        <p className="pb-2.5 text-sm text-slate-600">
                          {editValues.recurrence.unit}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </fieldset>
            </div>
          </fieldset>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={handleCancel}
              type="button"
            >
              <XMarkIcon aria-hidden="true" className="h-5 w-5" />
              Cancel
            </button>

            <button
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              type="submit"
            >
              <CheckIcon aria-hidden="true" className="h-5 w-5" />
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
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
