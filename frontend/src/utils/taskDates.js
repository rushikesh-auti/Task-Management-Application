const DATE_KEY_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:$|T)/;
const DATE_DISPLAY_OPTIONS = {
  day: "2-digit",
  month: "short",
  year: "numeric",
};

export const getDateKey = (value) => {
  if (!(value instanceof Date) && typeof value !== "string") return null;
  if (value instanceof Date && !Number.isFinite(value.getTime())) return null;

  const dateString =
    value instanceof Date ? value.toISOString() : value.trim();
  const dateKey = dateString.match(DATE_KEY_PATTERN)?.[1];
  if (!dateKey) return null;
  if (dateString !== dateKey && !Number.isFinite(Date.parse(dateString))) {
    return null;
  }

  const parsedDate = new Date(`${dateKey}T00:00:00.000Z`);
  if (
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== dateKey
  ) {
    return null;
  }

  return dateKey;
};

export const getTodayDateKey = (date = new Date()) => {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return null;

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

export const isTaskOverdue = (task, todayKey = getTodayDateKey()) => {
  const dueDateKey = getDateKey(task?.dueDate);
  return (
    task?.status !== "Completed" &&
    dueDateKey !== null &&
    dueDateKey < todayKey
  );
};

export const isTaskDueToday = (task, todayKey = getTodayDateKey()) => {
  const dueDateKey = getDateKey(task?.dueDate);
  return task?.status !== "Completed" && dueDateKey === todayKey;
};

export const formatTaskDate = (value) => {
  const dateKey = getDateKey(value);
  if (!dateKey) return value ? "Invalid date" : "No due date";

  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-IN", {
    ...DATE_DISPLAY_OPTIONS,
    timeZone: "UTC",
  });
};
