import { isTaskDueToday, isTaskOverdue } from "./taskDates.js";

export const getDashboardStats = (todoItems, todayKey) => {
  const total = todoItems.length;
  const completed = todoItems.filter(
    (item) => item.status === "Completed",
  ).length;
  const inProgress = todoItems.filter(
    (item) => item.status === "In Progress",
  ).length;
  const pending = todoItems.filter(
    (item) => item.status === "Pending",
  ).length;
  const overdue = todoItems.filter((item) =>
    isTaskOverdue(item, todayKey),
  ).length;
  const today = todoItems.filter((item) =>
    isTaskDueToday(item, todayKey),
  ).length;
  const priorities = {
    Low: todoItems.filter((item) => item.priority === "Low").length,
    Medium: todoItems.filter((item) => item.priority === "Medium").length,
    High: todoItems.filter((item) => item.priority === "High").length,
  };

  return {
    total,
    completed,
    inProgress,
    pending,
    overdue,
    today,
    priorities,
    completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
};
