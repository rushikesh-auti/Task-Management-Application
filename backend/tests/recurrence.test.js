const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  calculateNextOccurrence,
  normalizeRecurrenceConfiguration,
} = require("../utils/recurrence");

const dateKey = (date) => date.toISOString().slice(0, 10);

test("normalizes standard recurrence types with a default interval of one", () => {
  for (const [type, unit] of [
    ["Daily", "days"],
    ["Weekly", "weeks"],
    ["Monthly", "months"],
  ]) {
    assert.deepEqual(normalizeRecurrenceConfiguration({ type }), {
      type,
      unit,
      interval: 1,
    });
  }
});

test("normalizes custom recurrence with each supported unit", () => {
  for (const unit of ["days", "weeks", "months"]) {
    assert.deepEqual(
      normalizeRecurrenceConfiguration({
        type: "Custom",
        interval: 2,
        unit,
      }),
      { type: "Custom", unit, interval: 2 },
    );
  }
});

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
    dateKey(
      calculateNextOccurrence("2026-01-30", {
        type: "Custom",
        interval: 3,
        unit: "days",
      }),
    ),
    "2026-02-02",
  );
  assert.equal(
    dateKey(
      calculateNextOccurrence("2026-12-30", {
        type: "Custom",
        interval: 2,
        unit: "weeks",
      }),
    ),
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

test("preserves the original month-end anchor across consecutive occurrences", () => {
  let date = "2025-01-31";
  const dates = [];

  for (let occurrence = 0; occurrence < 2; occurrence += 1) {
    date = calculateNextOccurrence(date, { type: "Monthly" }, 31);
    dates.push(dateKey(date));
  }

  assert.deepEqual(dates, ["2025-02-28", "2025-03-31"]);
  assert.equal(
    dateKey(calculateNextOccurrence("2025-02-28", { type: "Monthly" }, 30)),
    "2025-03-30",
  );
});

test("preserves monthly anchors for leap years and year transitions", () => {
  assert.equal(
    dateKey(calculateNextOccurrence("2024-01-31", { type: "Monthly" }, 31)),
    "2024-02-29",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2024-02-29", { type: "Monthly" }, 31)),
    "2024-03-31",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2026-12-31", { type: "Monthly" }, 31)),
    "2027-01-31",
  );
  assert.equal(
    dateKey(calculateNextOccurrence("2026-09-30", { type: "Monthly" }, 31)),
    "2026-10-31",
  );
});

test("preserves monthly anchors across custom intervals", () => {
  const recurrence = { type: "Custom", interval: 2, unit: "months" };
  let date = "2024-12-31";
  const dates = [];

  for (let occurrence = 0; occurrence < 4; occurrence += 1) {
    date = calculateNextOccurrence(date, recurrence, 31);
    dates.push(dateKey(date));
  }

  assert.deepEqual(dates, [
    "2025-02-28",
    "2025-04-30",
    "2025-06-30",
    "2025-08-31",
  ]);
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
    dateKey(
      calculateNextOccurrence("2024-12-31", {
        type: "Custom",
        interval: 2,
        unit: "months",
      }),
    ),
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
    () =>
      calculateNextOccurrence("2026-01-01", { type: "Custom", unit: "days" }),
    /positive integer/,
  );
  assert.throws(
    () =>
      calculateNextOccurrence("2026-01-01", {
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
  for (const interval of [-1, 1.5, "2"]) {
    assert.throws(
      () => normalizeRecurrenceConfiguration({ type: "Weekly", interval }),
      /positive integer/,
    );
  }
});

test("returns null when recurrence is disabled", () => {
  for (const recurrence of ["None", { enabled: false }, { type: "None" }]) {
    assert.equal(normalizeRecurrenceConfiguration(recurrence), "None");
    assert.equal(calculateNextOccurrence("2026-01-01", recurrence), null);
  }
});
