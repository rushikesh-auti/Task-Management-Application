const TodoItem = require("../models/TodoItem");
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

  for (const [field, allowedValues] of [
    ["priority", PRIORITIES],
    ["category", CATEGORIES],
    ["status", STATUSES],
    ["recurrence", ["None"]],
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

    const todoItem = await TodoItem.create({
      ...input,
      user: req.user._id,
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

    const todoItem = await TodoItem.findOneAndUpdate(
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

    todoItem.status = todoItem.status === "Completed" ? "Pending" : "Completed";
    await todoItem.save();

    res.status(200).json({
      success: true,
      message: todoItem.status === "Completed"
        ? "Task marked as completed."
        : "Task marked as pending.",
      data: serializeTodoItem(todoItem),
    });
  } catch (error) {
    handleError(res, error);
  }
};