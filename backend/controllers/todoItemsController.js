const TodoItem = require("../models/TodoItem");
const MAX_TASK_LENGTH = 500;

const validateTodoInput = (body) => {
  const { task, date } = body || {};

  if (typeof task !== "string" || !task.trim()) {
    return { error: "Task must be a non-empty string." };
  }

  const normalizedTask = task.trim();
  if (normalizedTask.length > MAX_TASK_LENGTH) {
    return { error: `Task must be ${MAX_TASK_LENGTH} characters or fewer.` };
  }

  if (typeof date !== "string" || !date.trim() || !Number.isFinite(Date.parse(date))) {
    return { error: "A valid date is required." };
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const parsedDate = new Date(date);
    if (parsedDate.toISOString().slice(0, 10) !== date) {
      return { error: "A valid date is required." };
    }
  }

  return { task: normalizedTask, date };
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
      task: input.task,
      date: input.date,
      user: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Todo created successfully.",
      data: todoItem,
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
      data: todoItems,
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
    const input = validateTodoInput(req.body);
    if (input.error) {
      return res.status(400).json({
        success: false,
        message: input.error,
      });
    }

    const todoItem = await TodoItem.findOneAndUpdate(
      { _id: id, user: req.user._id },
      {
        task: input.task,
        date: input.date,
      },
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
      data: todoItem,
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

    todoItem.completed = !todoItem.completed;
    await todoItem.save();

    res.status(200).json({
      success: true,
      message: todoItem.completed
        ? "Task marked as completed."
        : "Task marked as pending.",
      data: todoItem,
    });
  } catch (error) {
    handleError(res, error);
  }
};