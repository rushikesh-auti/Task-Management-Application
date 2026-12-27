const TodoItem = require("../models/TodoItem");
const mongoose = require("mongoose");
const {
  calculateNextOccurrence,
  validateRecurrenceConfiguration,
} = require("../utils/recurrence");
const MAX_TASK_LENGTH = 500;
const MAX_DESCRIPTION_LENGTH = 5000;
const PRIORITIES = ["Low", "Medium", "High"];
const CATEGORIES = ["Personal", "Work", "Study", "Other"];
const STATUSES = ["Pending", "In Progress", "Completed"];
const ACCEPTED_FIELDS = new Set([
  "task",
  "date",
  "description",
  "priority",
  "category",
  "status",
  "recurrence",
  "completed",
]);

const validateTodoInput = (body, { partial = false } = {}) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Task data must be an object." };
  }

  const unknownFields = Object.keys(body).filter((field) => !ACCEPTED_FIELDS.has(field));
  if (unknownFields.length > 0) {
    return { error: `Unsupported task field: ${unknownFields[0]}.` };
  }

  if (!partial && (typeof body.task !== "string" || !body.task.trim())) {
    return { error: "Task must be a non-empty string." };
  }

  const input = {};

  if (Object.prototype.hasOwnProperty.call(body, "task")) {
    if (typeof body.task !== "string" || !body.task.trim()) {
      return { error: "Task must be a non-empty string." };
    }

    input.task = body.task.trim();
    if (input.task.length > MAX_TASK_LENGTH) {
      return { error: `Task must be ${MAX_TASK_LENGTH} characters or fewer.` };
    }
  }

  if (!partial && !Object.prototype.hasOwnProperty.call(body, "date")) {
    return { error: "A valid date is required." };
  }

  if (Object.prototype.hasOwnProperty.call(body, "date")) {
    const date = body.date;
    if (typeof date !== "string" || !date.trim() || !Number.isFinite(Date.parse(date))) {
      return { error: "A valid date is required." };
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const parsedDate = new Date(date);
      if (parsedDate.toISOString().slice(0, 10) !== date) {
        return { error: "A valid date is required." };
      }
    }

    input.date = date;
  }

  if (Object.prototype.hasOwnProperty.call(body, "description")) {
    if (typeof body.description !== "string") {
      return { error: "Description must be a string." };
    }

    input.description = body.description.trim();
    if (input.description.length > MAX_DESCRIPTION_LENGTH) {
      return {
        error: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`,
      };
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "recurrence")) {
    try {
      validateRecurrenceConfiguration(body.recurrence);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) {
        return { error: error.message };
      }
      throw error;
    }

    input.recurrence = body.recurrence;
  }

  for (const [field, allowedValues] of [
    ["priority", PRIORITIES],
    ["category", CATEGORIES],
    ["status", STATUSES],
  ]) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      if (typeof body[field] !== "string" || !allowedValues.includes(body[field])) {
        return { error: `Invalid ${field}.` };
      }
      input[field] = body[field];
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "completed")) {
    if (typeof body.completed !== "boolean") {
      return { error: "Completed must be a boolean." };
    }

    if (
      input.status &&
      ((body.completed && input.status !== "Completed") ||
        (!body.completed && input.status === "Completed"))
    ) {
      return { error: "Status conflicts with completed." };
    }

    if (!input.status) {
      input.status = body.completed ? "Completed" : "Pending";
    }
  }

  if (partial && Object.keys(input).length === 0) {
    return { error: "At least one task field must be provided." };
  }

  return input;
};

const createNextOccurrence = async (todoItem) => {
  const recurrence = validateRecurrenceConfiguration(todoItem.recurrence);
  if (!recurrence) return null;

  const nextSequence = todoItem.recurrenceSequence + 1;
  const occurrenceFilter = {
    recurrenceSeriesId: todoItem.recurrenceSeriesId,
    recurrenceSequence: nextSequence,
  };
  const nextOccurrence = {
    user: todoItem.user,
    task: todoItem.task,
    date: calculateNextOccurrence(todoItem.date, todoItem.recurrence),
    description: todoItem.description,
    priority: todoItem.priority,
    category: todoItem.category,
    status: "Pending",
    recurrence: todoItem.recurrence,
    recurrenceSeriesId: todoItem.recurrenceSeriesId,
    recurrenceSequence: nextSequence,
    generatedFrom: todoItem._id,
  };

  try {
    return await TodoItem.findOneAndUpdate(
      occurrenceFilter,
      { $setOnInsert: nextOccurrence },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    if (!error || error.code !== 11000) throw error;

    const existingOccurrence = await TodoItem.findOne(occurrenceFilter);
    if (!existingOccurrence) throw error;
    return existingOccurrence;
  }
};

const ensureRecurrenceMetadata = async (todoItem) => {
  if (todoItem.recurrenceSeriesId && Number.isInteger(todoItem.recurrenceSequence)) {
    return todoItem;
  }

  if (todoItem.recurrenceSeriesId || todoItem.recurrenceSequence != null) {
    throw new Error("Recurring task has incomplete series metadata.");
  }

  const initializedTodo = await TodoItem.findOneAndUpdate(
    {
      _id: todoItem._id,
      user: todoItem.user,
      recurrenceSeriesId: { $exists: false },
      recurrenceSequence: { $exists: false },
    },
    {
      $set: {
        recurrenceSeriesId: todoItem._id,
        recurrenceSequence: 1,
      },
    },
    { new: true, runValidators: true },
  );
  if (initializedTodo) return initializedTodo;

  const currentTodo = await TodoItem.findOne({
    _id: todoItem._id,
    user: todoItem.user,
  });
  if (
    currentTodo &&
    currentTodo.recurrenceSeriesId &&
    Number.isInteger(currentTodo.recurrenceSequence)
  ) {
    return currentTodo;
  }

  throw new Error("Recurring task is missing its series metadata.");
};

const serializeTodoItem = (todoItem) => {
  const data = typeof todoItem.toObject === "function"
    ? todoItem.toObject({ virtuals: true })
    : todoItem;

  return {
    ...data,
    completed: data.status === "Completed",
  };
};

const handleError = (res, error) => {
  if (error && error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.path === "date" ? "A valid date is required." : "Invalid todo ID.",
    });
  }

  if (error && error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error(error);
  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
};

exports.createTodoItem = async (req, res) => {
  try {
    const input = validateTodoInput(req.body);
    if (input.error) {
      return res.status(400).json({
        success: false,
        message: input.error,
      });
    }

    const recurrence = input.recurrence === undefined ? "None" : input.recurrence;
    const activeRecurrence = validateRecurrenceConfiguration(recurrence);
    const seriesId = activeRecurrence ? new mongoose.Types.ObjectId() : null;
    const todoItem = await TodoItem.create({
      ...input,
      user: req.user._id,
      ...(seriesId
        ? {
          _id: seriesId,
          recurrenceSeriesId: seriesId,
          recurrenceSequence: 1,
        }
        : {}),
    });

    res.status(201).json({
      success: true,
      message: "Todo created successfully.",
      data: serializeTodoItem(todoItem),
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.getTodoItem = async (req, res) => {
  try {
    const todoItems = await TodoItem.find({ user: req.user._id }).sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: todoItems.length,
      data: todoItems.map(serializeTodoItem),
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.deleteTodoItem = async (req, res) => {
  try {
    const { id } = req.params;
    const todoItem = await TodoItem.findOne({ _id: id, user: req.user._id });

    if (!todoItem) {
      return res.status(404).json({
        success: false,
        message: "Todo not found.",
      });
    }

    await TodoItem.findOneAndDelete({ _id: id, user: req.user._id });

    res.status(200).json({
      success: true,
      message: "Todo deleted successfully.",
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.updateTodoItem = async (req, res) => {
  try {
    const { id } = req.params;
    const input = validateTodoInput(req.body, { partial: true });
    if (input.error) {
      return res.status(400).json({
        success: false,
        message: input.error,
      });
    }

    let todoItem = await TodoItem.findOneAndUpdate(
      { _id: id, user: req.user._id },
      input,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!todoItem) {
      return res.status(404).json({
        success: false,
        message: "Todo not found.",
      });
    }

    if (input.status === "Completed") {
      if (validateRecurrenceConfiguration(todoItem.recurrence)) {
        todoItem = await ensureRecurrenceMetadata(todoItem);
        await createNextOccurrence(todoItem);
      }
    }

    res.status(200).json({
      success: true,
      message: "Todo updated successfully.",
      data: serializeTodoItem(todoItem),
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.markCompleted = async (req, res) => {
  try {
    const { id } = req.params;
    const todoItem = await TodoItem.findOne({ _id: id, user: req.user._id });

    if (!todoItem) {
      return res.status(404).json({
        success: false,
        message: "Todo not found.",
      });
    }

    const recurrence = validateRecurrenceConfiguration(todoItem.recurrence);
    let updatedTodoItem = todoItem;

    if (recurrence) {
      updatedTodoItem = await ensureRecurrenceMetadata(updatedTodoItem);

      if (todoItem.status !== "Completed") {
        updatedTodoItem = await TodoItem.findOneAndUpdate(
          {
            _id: id,
            user: req.user._id,
            status: { $ne: "Completed" },
          },
          { $set: { status: "Completed" } },
          { new: true, runValidators: true },
        );
      }

      if (!updatedTodoItem) {
        updatedTodoItem = await TodoItem.findOne({ _id: id, user: req.user._id });
      }
      if (!updatedTodoItem) {
        return res.status(404).json({
          success: false,
          message: "Todo not found.",
        });
      }

      updatedTodoItem = await ensureRecurrenceMetadata(updatedTodoItem);

      if (updatedTodoItem.status !== "Completed") {
        updatedTodoItem.status = "Completed";
        await updatedTodoItem.save();
      }

      await createNextOccurrence(updatedTodoItem);
    } else {
      todoItem.status = todoItem.status === "Completed" ? "Pending" : "Completed";
      await todoItem.save();
    }

    res.status(200).json({
      success: true,
      message: updatedTodoItem.status === "Completed"
        ? "Task marked as completed."
        : "Task marked as pending.",
      data: serializeTodoItem(updatedTodoItem),
    });
  } catch (error) {
    handleError(res, error);
  }
};