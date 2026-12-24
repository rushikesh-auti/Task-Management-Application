import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import process from "node:process";
import { test } from "node:test";

import {
  formatTaskDate,
  getDateKey,
  getTodayDateKey,
  isTaskDueToday,
  isTaskOverdue,
} from "./taskDates.js";

test("date keys preserve calendar dates and reject invalid dates", () => {
  assert.equal(getDateKey("2026-12-20"), "2026-12-20");
  assert.equal(getDateKey("2026-12-20T00:00:00.000Z"), "2026-12-20");
  assert.equal(getDateKey(new Date("2026-12-20T00:00:00.000Z")), "2026-12-20");
  assert.equal(getDateKey("2026-02-30"), null);
  assert.equal(getDateKey("2026-12-20Tinvalid"), null);
  assert.equal(getDateKey(new Date("invalid")), null);
});

test("overdue and due-today checks exclude completed tasks", () => {
  const todayKey = "2026-12-24";

  assert.equal(
    isTaskOverdue({ dueDate: "2026-12-23", status: "In Progress" }, todayKey),
    true,
  );
  assert.equal(
    isTaskOverdue({ dueDate: "2026-12-24", status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ dueDate: "2026-12-23", status: "Completed" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ dueDate: "2026-12-24", status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ dueDate: "2026-12-25", status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ dueDate: null, status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskOverdue({ dueDate: "not-a-date", status: "Pending" }, todayKey),
    false,
  );
  assert.equal(
    isTaskDueToday({ dueDate: "2026-12-24", status: "Pending" }, todayKey),
    true,
  );
  assert.equal(
    isTaskDueToday({ dueDate: "2026-12-24", status: "Completed" }, todayKey),
    false,
  );
});

test("date formatting is stable across timezone environments", () => {
  const moduleUrl = new URL("./taskDates.js", import.meta.url).href;
  const script = `import { formatTaskDate } from ${JSON.stringify(moduleUrl)}; process.stdout.write(formatTaskDate("2026-12-20"));`;

  for (const timezone of ["America/Los_Angeles", "Pacific/Kiritimati"]) {
    const output = execFileSync(
      process.execPath,
      ["--input-type=module", "-e", script],
      {
        encoding: "utf8",
        env: { ...process.env, TZ: timezone },
      },
    );
    assert.equal(output, "20 Dec 2026");
  }
});

test("missing and invalid deadlines format safely", () => {
  assert.equal(formatTaskDate(null), "No due date");
  assert.equal(formatTaskDate("not-a-date"), "Invalid date");
});

test("today key uses the local calendar date", () => {
  const localDate = new Date(2026, 11, 24, 12);
  assert.equal(getTodayDateKey(localDate), "2026-12-24");
});

test("date-only display does not shift the stored calendar date", () => {
  assert.equal(formatTaskDate("2026-12-20T00:00:00.000Z"), "20 Dec 2026");
});
