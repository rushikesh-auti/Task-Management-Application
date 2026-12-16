const TodoItem = require("../models/TodoItem");

const handleError = (res, error) => {
  if (error && error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid todo ID.",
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
    const { task, date } = req.body;

    if (!task || !date) {
      return res.status(400).json({
        success: false,
        message: "Task and date are required.",
      });
    }

    const todoItem = await TodoItem.create({
      task,
      date,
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
    const { task, date } = req.body;

    if (!task || !date) {
      return res.status(400).json({
        success: false,
        message: "Task and date are required.",
      });
    }

    const todoItem = await TodoItem.findOneAndUpdate(
      { _id: id, user: req.user._id },
      {
        task,
        date,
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