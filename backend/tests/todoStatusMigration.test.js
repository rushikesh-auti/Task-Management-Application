const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  getLegacyStatus,
  migrateTodoStatuses,
} = require("../scripts/migrateTodoStatuses");

const matchesStatusFilter = (document, filter) => {
  if (filter.status.$exists === false) {
    return !Object.prototype.hasOwnProperty.call(document, "status");
  }

  if (filter.status.$exists === true && !Object.prototype.hasOwnProperty.call(document, "status")) {
    return false;
  }

  if (filter.completed && filter.completed.$exists === true) {
    return Object.prototype.hasOwnProperty.call(document, "completed");
  }

  if (filter.status.$nin) {
    return !filter.status.$nin.includes(document.status);
  }

  return true;
};

const createCollection = (documents) => ({
  async countDocuments(filter) {
    return documents.filter((document) => matchesStatusFilter(document, filter)).length;
  },
  find(filter) {
    const results = documents.filter((document) => matchesStatusFilter(document, filter));
    return {
      async *[Symbol.asyncIterator]() {
        for (const document of results) {
          yield { _id: document._id, completed: document.completed };
        }
      },
    };
  },
  async updateOne(filter, update) {
    const document = documents.find((item) =>
      item._id === filter._id &&
      !Object.prototype.hasOwnProperty.call(item, "status") &&
      (filter.completed.$exists === false
        ? !Object.prototype.hasOwnProperty.call(item, "completed")
        : item.completed === filter.completed)
    );
    if (!document) {
      return { modifiedCount: 0 };
    }
    document.status = update.$set.status;
    delete document.completed;
    return { modifiedCount: 1 };
  },
});

test("legacy completion values map to statuses, including missing values", () => {
  assert.equal(getLegacyStatus(true), "Completed");
  assert.equal(getLegacyStatus(false), "Pending");
  assert.equal(getLegacyStatus(undefined), "Pending");
  assert.throws(() => getLegacyStatus("true"), /not a boolean/);
});

test("migration preserves other task data and is idempotent", async () => {
  const documents = [
    {
      _id: "completed-task",
      user: "owner",
      task: "Done",
      date: new Date("2026-12-01T00:00:00.000Z"),
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
      updatedAt: new Date("2026-11-02T00:00:00.000Z"),
      completed: true,
    },
    { _id: "pending-task", user: "owner", completed: false },
    { _id: "missing-completed", user: "owner" },
  ];
  const collection = createCollection(documents);
  const before = documents.map((document) => ({ ...document }));

  const dryRunResult = await migrateTodoStatuses(collection, { dryRun: true });
  assert.deepEqual(dryRunResult, { migrated: 0, pending: 3 });
  assert.deepEqual(documents, before);

  const result = await migrateTodoStatuses(collection);
  assert.deepEqual(result, { migrated: 3, pending: 3 });
  assert.deepEqual(documents.map((document) => document.status), [
    "Completed",
    "Pending",
    "Pending",
  ]);
  assert.equal("completed" in documents[0], false);
  assert.equal(documents[0]._id, before[0]._id);
  assert.equal(documents[0].task, "Done");
  assert.equal(documents[0].user, "owner");
  assert.equal(documents[0].date, before[0].date);
  assert.equal(documents[0].createdAt, before[0].createdAt);
  assert.equal(documents[0].updatedAt, before[0].updatedAt);

  assert.deepEqual(await migrateTodoStatuses(collection), { migrated: 0, pending: 0 });
});

test("migration aborts on conflicting or malformed records without changing them", async () => {
  const conflicting = [{ _id: "conflict", status: "Pending", completed: true }];
  await assert.rejects(
    migrateTodoStatuses(createCollection(conflicting)),
    /both status and completed/,
  );
  assert.deepEqual(conflicting, [{ _id: "conflict", status: "Pending", completed: true }]);

  const malformed = [{ _id: "malformed", completed: "yes" }];
  await assert.rejects(
    migrateTodoStatuses(createCollection(malformed)),
    /not a boolean/,
  );
  assert.deepEqual(malformed, [{ _id: "malformed", completed: "yes" }]);

  const invalidStatus = [{ _id: "invalid-status", status: "Blocked" }];
  await assert.rejects(
    migrateTodoStatuses(createCollection(invalidStatus)),
    /unsupported status/,
  );
  assert.deepEqual(invalidStatus, [{ _id: "invalid-status", status: "Blocked" }]);
});
