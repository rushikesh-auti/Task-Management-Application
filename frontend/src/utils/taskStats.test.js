import assert from "node:assert/strict";
import { test } from "node:test";

import { getDashboardStats } from "./taskStats.js";

test("dashboard stats count overdue and due-today active tasks only", () => {
  const stats = getDashboardStats(
    [
      { dueDate: "2026-12-23", status: "Pending", priority: "High" },
      { dueDate: "2026-12-24", status: "In Progress", priority: "Medium" },
      { dueDate: "2026-12-23", status: "Completed", priority: "Low" },
      { dueDate: "2026-12-25", status: "Pending", priority: "Low" },
    ],
    "2026-12-24",
  );

  assert.deepEqual(
    {
      total: stats.total,
      completed: stats.completed,
      inProgress: stats.inProgress,
      pending: stats.pending,
      overdue: stats.overdue,
      today: stats.today,
    },
    {
      total: 4,
      completed: 1,
      inProgress: 1,
      pending: 2,
      overdue: 1,
      today: 1,
    },
  );
});
