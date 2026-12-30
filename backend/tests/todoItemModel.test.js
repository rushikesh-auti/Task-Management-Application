const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");

const TodoItem = require("../models/TodoItem");

test("task model defaults and exposes completion as a virtual", () => {
  const todo = new TodoItem({
    user: new mongoose.Types.ObjectId(),
    task: "Review release",
    date: "2026-12-20",
  });

  assert.equal(todo.description, "");
  assert.equal(todo.priority, "Medium");
  assert.equal(todo.category, "Personal");
  assert.equal(todo.status, "Pending");
  assert.equal(todo.recurrence, "None");
  assert.equal(todo.completed, false);
  assert.equal(TodoItem.schema.path("completed"), undefined);
  assert.equal(TodoItem.schema.virtualpath("completed") !== null, true);
  assert.equal(TodoItem.schema.options.timestamps, true);
  assert.equal(TodoItem.schema.path("createdAt").instance, "Date");
  assert.equal(TodoItem.schema.path("updatedAt").instance, "Date");
  assert.ok(
    TodoItem.schema.indexes().some(([fields, options]) =>
      fields.recurrenceSeriesId === 1 &&
      fields.recurrenceSequence === 1 &&
      options.unique === true &&
      options.partialFilterExpression?.recurrenceSeriesId?.$exists === true &&
      options.partialFilterExpression?.recurrenceSequence?.$exists === true
    ),
  );

  todo.status = "Completed";
  const json = todo.toJSON();
  assert.equal(todo.completed, true);
  assert.equal(json.completed, true);
  assert.equal("completed" in todo.toObject({ virtuals: false }), false);
});

test("task model stores normalized recurrence and defaults missing recurrence", async () => {
  const base = {
    user: new mongoose.Types.ObjectId(),
    task: "Recurring task",
    date: "2026-12-20",
  };
  const daily = new TodoItem({
    ...base,
    recurrence: { type: "Daily" },
  });
  await daily.validate();
  assert.deepEqual(daily.recurrence, {
    type: "Daily",
    unit: "days",
    interval: 1,
  });

  const legacy = new TodoItem(base);
  await legacy.validate();
  assert.equal(legacy.recurrence, "None");
});

test("task model validates priority, category, status, description, and date", async () => {
  const base = {
    user: new mongoose.Types.ObjectId(),
    task: "Valid task",
    date: "2026-12-20",
  };
  const invalidCases = [
    { priority: "Urgent" },
    { category: "Family" },
    { status: "Blocked" },
    { recurrence: "Daily" },
    { description: "x".repeat(5001) },
    { date: "not-a-date" },
  ];

  for (const invalidFields of invalidCases) {
    const todo = new TodoItem({ ...base, ...invalidFields });
    await assert.rejects(
      todo.validate(),
      { name: "ValidationError" },
      `Expected validation error for ${Object.keys(invalidFields)[0]}`,
    );
  }

  const valid = new TodoItem({
    ...base,
    description: "Prepare review notes",
    priority: "High",
    category: "Work",
    status: "In Progress",
  });
  await valid.validate();
});
