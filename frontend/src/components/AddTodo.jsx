import { useRef, useState } from "react";
import { normalizeRecurrenceInterval } from "../utils/recurrence";

const fieldClassName =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-50";
const labelClassName = "mb-1.5 block text-sm font-medium text-slate-700";

function AddTodo({ onNewItem }) {
  const [todoName, setTodoName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("Personal");
  const [status, setStatus] = useState("Pending");
  const [recurrence, setRecurrence] = useState("None");
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInProgress = useRef(false);

  const clearFeedbackForField = (field, setValue, value) => {
    setValue(value);
    setFieldErrors((current) => ({ ...current, [field]: "" }));
    setFeedback(null);
  };

  const handleRecurrenceChange = (type) => {
    setFeedback(null);
    if (type === "None") {
      setRecurrence("None");
      return;
    }

    const unitByType = {
      Daily: "days",
      Weekly: "weeks",
      Monthly: "months",
    };
    setRecurrence((current) => ({
      type,
      interval: current === "None" ? 1 : current.interval,
      unit: type === "Custom"
        ? (current === "None" ? "days" : current.unit)
        : unitByType[type],
    }));
  };

  const handleAddSubmit = async (event) => {
    event.preventDefault();
    if (submissionInProgress.current) return;

    setFeedback(null);
    const nextFieldErrors = {};
    if (!todoName.trim()) {
      nextFieldErrors.todoName = "Enter a task title.";
    }
    if (!dueDate) {
      nextFieldErrors.dueDate = "Choose a deadline.";
    }
    setFieldErrors(nextFieldErrors);

    if (Object.keys(nextFieldErrors).length > 0) return;

    submissionInProgress.current = true;
    setIsSubmitting(true);
    const recurrenceToSave = recurrence === "None"
      ? recurrence
      : {
        ...recurrence,
        interval: normalizeRecurrenceInterval(recurrence.interval),
      };

    const resetAfterSuccess = () => {
      setTodoName("");
      setDueDate("");
      setDescription("");
      setPriority("Medium");
      setCategory("Personal");
      setStatus("Pending");
      setRecurrence("None");
      setFieldErrors({});
      setFeedback({ type: "success", message: "Task added successfully." });
    };
    let successCallbackCalled = false;
    try {
      const succeeded = await onNewItem(
        {
          task: todoName,
          date: dueDate,
          description,
          priority,
          category,
          status,
          recurrence: recurrenceToSave,
        },
        () => {
          successCallbackCalled = true;
          resetAfterSuccess();
        },
      );
      if (!succeeded) {
        setFeedback({
          type: "error",
          message: "Task was not added. Review the error above and try again.",
        });
        return;
      }
      if (!successCallbackCalled) resetAfterSuccess();
    } catch (error) {
      setFeedback({
        type: "error",
        message: error.message || "Task could not be added. Please try again.",
      });
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
          Add New Task
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Add the details and deadline to keep your work organized.
        </p>
      </div>

      <form
        aria-busy={isSubmitting}
        className="mt-5"
        noValidate
        onSubmit={handleAddSubmit}
      >
        {feedback && (
          <p
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
            role={feedback.type === "success" ? "status" : "alert"}
          >
            {feedback.message}
          </p>
        )}

        <fieldset
          className="min-w-0 border-0 p-0"
          disabled={isSubmitting}
        >
          <legend className="sr-only">Task details</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClassName} htmlFor="new-task-title">
                Task title <span className="text-red-700">*</span>
              </label>
              <input
                aria-describedby={
                  fieldErrors.todoName ? "new-task-title-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.todoName)}
                className={`${fieldClassName} ${
                  fieldErrors.todoName ? "border-red-500" : ""
                }`}
                id="new-task-title"
                maxLength={500}
                onChange={(event) =>
                  clearFeedbackForField(
                    "todoName",
                    setTodoName,
                    event.target.value,
                  )
                }
                placeholder="Enter your task..."
                required
                type="text"
                value={todoName}
              />
              {fieldErrors.todoName && (
                <p
                  className="mt-1.5 text-sm text-red-700"
                  id="new-task-title-error"
                >
                  {fieldErrors.todoName}
                </p>
              )}
            </div>

            <div>
              <label className={labelClassName} htmlFor="new-task-due-date">
                Deadline <span className="text-red-700">*</span>
              </label>
              <input
                aria-describedby={
                  fieldErrors.dueDate ? "new-task-due-date-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.dueDate)}
                className={`${fieldClassName} ${
                  fieldErrors.dueDate ? "border-red-500" : ""
                }`}
                id="new-task-due-date"
                onChange={(event) =>
                  clearFeedbackForField(
                    "dueDate",
                    setDueDate,
                    event.target.value,
                  )
                }
                required
                type="date"
                value={dueDate}
              />
              {fieldErrors.dueDate && (
                <p
                  className="mt-1.5 text-sm text-red-700"
                  id="new-task-due-date-error"
                >
                  {fieldErrors.dueDate}
                </p>
              )}
            </div>

            <div>
              <label className={labelClassName} htmlFor="new-task-status">
                Status
              </label>
              <select
                className={fieldClassName}
                id="new-task-status"
                onChange={(event) => setStatus(event.target.value)}
                value={status}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className={labelClassName} htmlFor="new-task-priority">
                Priority
              </label>
              <select
                className={fieldClassName}
                id="new-task-priority"
                onChange={(event) => setPriority(event.target.value)}
                value={priority}
              >
                <option value="Low">Low priority</option>
                <option value="Medium">Medium priority</option>
                <option value="High">High priority</option>
              </select>
            </div>

            <div>
              <label className={labelClassName} htmlFor="new-task-category">
                Category
              </label>
              <select
                className={fieldClassName}
                id="new-task-category"
                onChange={(event) => setCategory(event.target.value)}
                value={category}
              >
                <option value="Personal">Personal</option>
                <option value="Work">Work</option>
                <option value="Study">Study</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className={labelClassName} htmlFor="new-task-description">
                Description <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                className={`${fieldClassName} min-h-24`}
                id="new-task-description"
                maxLength={5000}
                onChange={(event) =>
                  clearFeedbackForField(
                    "description",
                    setDescription,
                    event.target.value,
                  )
                }
                placeholder="Add any useful context..."
                value={description}
              />
            </div>

            <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold text-slate-800">
                Recurrence
              </legend>
              <p className="mb-3 text-xs leading-5 text-slate-600">
                Set a schedule for tasks you need to repeat.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    className={labelClassName}
                    htmlFor="new-task-recurrence"
                  >
                    Repeat
                  </label>
                  <select
                    aria-label="Task recurrence"
                    className={fieldClassName}
                    id="new-task-recurrence"
                    onChange={(event) =>
                      handleRecurrenceChange(event.target.value)
                    }
                    value={recurrence === "None" ? "None" : recurrence.type}
                  >
                    <option value="None">Does not repeat</option>
                    <option value="Daily">Daily</option>
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                {recurrence !== "None" && (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-28">
                      <label
                        className={labelClassName}
                        htmlFor="new-task-recurrence-interval"
                      >
                        Repeat every
                      </label>
                      <input
                        aria-label="Recurrence interval"
                        className={fieldClassName}
                        id="new-task-recurrence-interval"
                        min="1"
                        onChange={(event) => {
                          setFeedback(null);
                          setRecurrence({
                            ...recurrence,
                            interval: event.target.value === ""
                              ? ""
                              : Number(event.target.value),
                          });
                        }}
                        step="1"
                        type="number"
                        value={recurrence.interval}
                      />
                    </div>
                    {recurrence.type === "Custom" ? (
                      <div className="min-w-32 flex-1">
                        <label
                          className={labelClassName}
                          htmlFor="new-task-recurrence-unit"
                        >
                          Unit
                        </label>
                        <select
                          aria-label="Custom recurrence unit"
                          className={fieldClassName}
                          id="new-task-recurrence-unit"
                          onChange={(event) => {
                            setFeedback(null);
                            setRecurrence({
                              ...recurrence,
                              unit: event.target.value,
                            });
                          }}
                          value={recurrence.unit}
                        >
                          <option value="days">Days</option>
                          <option value="weeks">Weeks</option>
                          <option value="months">Months</option>
                        </select>
                      </div>
                    ) : (
                      <p className="pb-2.5 text-sm text-slate-600">
                        {recurrence.unit}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </fieldset>

            <button
              className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Adding task..." : "Add Task"}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

export default AddTodo;
