const TodoItem = require("../models/TodoItem");
const mongoose = require("mongoose");
const {
  calculateNextOccurrence,
  normalizeRecurrenceConfiguration,
} = require("../utils/recurrence");
const MAX_TASK_LENGTH = 500;
const MAX_DESCRIPTION_LENGTH = 5000;
const PRIORITIES = ["Low", "Medium", "High"];
const CATEGORIES = ["Personal", "Work", "Study", "Other"];
const STATUSES = ["Pending", "In Progress", "Completed"];
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;
const ISO_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:\d{2})?$/i;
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

const isValidCalendarDate = (year, month, day) => {
  if (month < 1 || month > 12) return false;

  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day >= 1 && day <= daysInMonth[month - 1];
};

const isValidTodoDate = (value) => {
  if (typeof value !== "string" || !value.trim()) return false;

  const date = value.trim();
  const dateOnlyMatch = date.match(ISO_DATE_PATTERN);
  if (dateOnlyMatch) {
    return isValidCalendarDate(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]),
      Number(dateOnlyMatch[3]),
    );
  }

  const datePrefixMatch = date.match(ISO_DATE_PREFIX_PATTERN);
  if (!datePrefixMatch) {
    return Number.isFinite(Date.parse(date));
  }

  const [, year, month, day] = datePrefixMatch;
  if (!isValidCalendarDate(Number(year), Number(month), Number(day))) {
    return false;
  }

  if (date.charAt(10).toUpperCase() !== "T") {
    return Number.isFinite(Date.parse(date));
  }

  const dateTimeMatch = date.match(ISO_DATE_TIME_PATTERN);
  if (!dateTimeMatch) return false;

  const hour = Number(dateTimeMatch[4]);
  const minute = Number(dateTimeMatch[5]);
  const second = dateTimeMatch[6] === undefined
    ? 0
    : Number(dateTimeMatch[6]);
  const fraction = dateTimeMatch[7];
  const isEndOfDay =
    hour === 24 &&
    minute === 0 &&
    second === 0 &&
    (!fraction || /^0+$/.test(fraction));
  if ((hour > 23 && !isEndOfDay) || minute > 59 || second > 59) {
    return false;
  }

  const timezone = dateTimeMatch[8];
  if (timezone && timezone.toUpperCase() !== "Z") {
    const [offsetHour, offsetMinute] = timezone.slice(1).split(":").map(Number);
    if (offsetHour > 23 || offsetMinute > 59) return false;
  }

  return Number.isFinite(Date.parse(date));
};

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
    if (!isValidTodoDate(date)) {
      return { error: "A valid date is required." };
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
      input.recurrence = normalizeRecurrenceConfiguration(body.recurrence);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) {
        return { error: error.message };
      }
      throw error;
    }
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
  const recurrence = normalizeRecurrenceConfiguration(
    todoItem.recurrence ?? "None",
  );
  if (recurrence === "None") return null;

  let anchorDay = todoItem.recurrenceAnchorDay;
  if (!Number.isInteger(anchorDay)) {
    const seriesRoot =
      todoItem._id.toString() === todoItem.recurrenceSeriesId.toString()
        ? todoItem
        : await TodoItem.findOne({ _id: todoItem.recurrenceSeriesId });
    if (!seriesRoot) {
      throw new Error("Recurring task series anchor is missing.");
    }

    anchorDay = seriesRoot.recurrenceAnchorDay ??
      new Date(seriesRoot.date).getUTCDate();
    if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) {
      throw new Error("Recurring task series has an invalid anchor day.");
    }
  }

  const nextSequence = todoItem.recurrenceSequence + 1;
  const occurrenceFilter = {
    recurrenceSeriesId: todoItem.recurrenceSeriesId,
    recurrenceSequence: nextSequence,
  };
  const nextOccurrence = {
    user: todoItem.user,
    task: todoItem.task,
    date: calculateNextOccurrence(todoItem.date, recurrence, anchorDay),
    description: todoItem.description,
    priority: todoItem.priority,
    category: todoItem.category,
    status: "Pending",
    recurrence,
    recurrenceSeriesId: todoItem.recurrenceSeriesId,
    recurrenceSequence: nextSequence,
    recurrenceAnchorDay: anchorDay,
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
  const { recurrenceAnchorDay, ...serializedData } = data;

  return {
    ...serializedData,
    recurrence: normalizeRecurrenceConfiguration(data.recurrence ?? "None"),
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

    const recurrence = input.recurrence ?? "None";
    const activeRecurrence = normalizeRecurrenceConfiguration(recurrence);
    const seriesId =
      activeRecurrence !== "None" ? new mongoose.Types.ObjectId() : null;
    const todoItem = await TodoItem.create({
      ...input,
      user: req.user._id,
      ...(seriesId
        ? {
          _id: seriesId,
          recurrenceSeriesId: seriesId,
          recurrenceSequence: 1,
          recurrenceAnchorDay: new Date(input.date).getUTCDate(),
        }
        : {}),
    });

    if (activeRecurrence !== "None" && todoItem.status === "Completed") {
      await createNextOccurrence(todoItem);
    }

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
      if (
        normalizeRecurrenceConfiguration(todoItem.recurrence ?? "None") !==
        "None"
      ) {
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

    const recurrence = normalizeRecurrenceConfiguration(
      todoItem.recurrence ?? "None",
    );
    let updatedTodoItem = todoItem;

    if (recurrence !== "None") {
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