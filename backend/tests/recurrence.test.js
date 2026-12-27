const assert = require("node:assert/strict");
const { test } = require("node:test");

const { calculateNextOccurrence } = require("../utils/recurrence");

const dateKey = (date) => date.toISOString().slice(0, 10);

test("calculates daily and weekly recurrence by calendar day", () => {
  assert.equal(
    dateKey(calculateNextOccurrence("2026-12-31", { type: "Daily" })),
    "2027-01-01",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2026-12-30", { type: "Weekly" })),
    "2027-01-06",
  );
});

test("calculates custom day and week intervals", () => {
  assert.equal(
    dateKey(calculateNextOccurrence("2026-01-30", {
      type: "Custom",
      interval: 3,
      unit: "days",
    })),
    "2026-02-02",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2026-12-30", {
      type: "Custom",
      interval: 2,
      unit: "weeks",
    })),
    "2027-01-13",
  );
});

test("clamps monthly recurrence to the last day of the target month", () => {
  assert.equal(
    dateKey(calculateNextOccurrence("2025-01-31", { type: "Monthly" })),
    "2025-02-28",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2025-01-30", { type: "Monthly" })),
    "2025-02-28",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2024-01-31", { type: "Monthly" })),
    "2024-02-29",
  );
});

test("handles leap-year, non-leap-year, and year transitions", () => {
  assert.equal(
    dateKey(calculateNextOccurrence("2024-02-29", { type: "Monthly" })),
    "2024-03-29",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2025-02-28", { type: "Monthly" })),
    "2025-03-28",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2026-12-31", { type: "Monthly" })),
    "2027-01-31",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2024-12-31", {
      type: "Custom",
      interval: 2,
      unit: "months",
    })),
    "2025-02-28",
  );
});

test("rejects invalid dates and recurrence configurations", () => {
  assert.throws(
    () => calculateNextOccurrence("2025-02-29", { type: "Daily" }),
    RangeError,
  );
  assert.throws(
    () => calculateNextOccurrence(new Date(Number.NaN), { type: "Daily" }),
    RangeError,
  );
  assert.throws(
    () => calculateNextOccurrence("2026-01-01", undefined),
    /recurrence configuration is required/,
  );
  assert.throws(
    () => calculateNextOccurrence("2026-01-01", { type: "Custom", unit: "days" }),
    /positive integer/,
  );
  assert.throws(
    () => calculateNextOccurrence("2026-01-01", {
      type: "Custom",
      interval: 1,
      unit: "years",
    }),
    /unit must be days, weeks, or months/,
  );
  assert.throws(
    () => calculateNextOccurrence("2026-01-01", { type: "Daily", interval: 0 }),
    /positive integer/,
  );
});

test("returns null when recurrence is disabled", () => {
  assert.equal(calculateNextOccurrence("2026-01-01", "None"), null);
  assert.equal(
    calculateNextOccurrence("2026-01-01", { enabled: false }),
    null,
  );
});
