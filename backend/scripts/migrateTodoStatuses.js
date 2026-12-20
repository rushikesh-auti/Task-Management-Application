const mongoose = require("mongoose");
const TodoItem = require("../models/TodoItem");

const STATUSES = ["Pending", "In Progress", "Completed"];

const getLegacyStatus = (completed) => {
  if (completed === undefined) {
    return "Pending";
  }

  if (typeof completed !== "boolean") {
    throw new Error("A legacy completed value is not a boolean.");
  }

  return completed ? "Completed" : "Pending";
};

const migrateTodoStatuses = async (collection, { dryRun = false } = {}) => {
  const conflictingRecords = await collection.countDocuments({
    status: { $exists: true },
    completed: { $exists: true },
  });
  if (conflictingRecords > 0) {
    throw new Error(
      `${conflictingRecords} task(s) have both status and completed; resolve these records before migration.`,
    );
  }

  const invalidStatuses = await collection.countDocuments({
    status: { $exists: true, $nin: STATUSES },
  });
  if (invalidStatuses > 0) {
    throw new Error(
      `${invalidStatuses} task(s) have an unsupported status; resolve these records before migration.`,
    );
  }

  let pending = 0;
  for await (const document of collection.find(
    { status: { $exists: false } },
    { projection: { _id: 1, completed: 1 } },
  )) {
    getLegacyStatus(document.completed);
    pending += 1;
  }

  if (dryRun) {
    return { migrated: 0, pending };
  }

  let migrated = 0;
  for await (const document of collection.find(
    { status: { $exists: false } },
    { projection: { _id: 1, completed: 1 } },
  )) {
    const filter = { _id: document._id, status: { $exists: false } };
    if (document.completed === undefined) {
      filter.completed = { $exists: false };
    } else {
      filter.completed = document.completed;
    }

    const result = await collection.updateOne(
      filter,
      {
        $set: { status: getLegacyStatus(document.completed) },
        $unset: { completed: "" },
      },
    );

    if (result.modifiedCount !== 1) {
      throw new Error(
        `Task ${document._id} changed during migration; stop writes and rerun after review.`,
      );
    }

    migrated += 1;
  }

  return { migrated, pending };
};

const main = async () => {
  require("dotenv").config();

  const dryRun = process.argv.includes("--dry-run");
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI must be set.");
  }
  if (!dryRun && process.env.CONFIRM_TODO_STATUS_MIGRATION !== "YES") {
    throw new Error(
      "Set CONFIRM_TODO_STATUS_MIGRATION=YES to run. Use --dry-run to inspect first.",
    );
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const collection = mongoose.connection.collection(TodoItem.collection.collectionName);
    const result = await migrateTodoStatuses(collection, { dryRun });
    console.log(
      dryRun
        ? `Dry run complete: ${result.pending} task(s) are ready to migrate.`
        : `Migration complete: ${result.migrated} task(s) migrated.`,
    );
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((error) => {
    console.error(`Todo status migration failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { getLegacyStatus, migrateTodoStatuses };
