const mongoose = require("mongoose");
const { normalizeRecurrenceConfiguration } = require("../utils/recurrence");

const isValidRecurrence = (recurrence) => {
  try {
    normalizeRecurrenceConfiguration(recurrence);
    return true;
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) return false;
    throw error;
  }
};

const todoItemSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  task: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 500,
  },
  date: {
    type: Date,
    required: true,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: "",
  },
  priority: {
    type: String,
    enum: ["Low", "Medium", "High"],
    default: "Medium",
  },
  category: {
    type: String,
    enum: ["Personal", "Work", "Study", "Other"],
    default: "Personal",
  },
  status: {
    type: String,
    enum: ["Pending", "In Progress", "Completed"],
    default: "Pending",
  },
  recurrence: {
    type: mongoose.Schema.Types.Mixed,
    default: "None",
    validate: {
      validator: isValidRecurrence,
      message: "Invalid recurrence configuration.",
    },
  },
  recurrenceSeriesId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "TodoItem",
  },
  recurrenceSequence: {
    type: Number,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: "Recurrence sequence must be a positive integer.",
    },
  },
  recurrenceAnchorDay: {
    type: Number,
    min: 1,
    max: 31,
    validate: {
      validator: Number.isInteger,
      message: "Recurrence anchor day must be an integer from 1 to 31.",
    },
  },
  generatedFrom: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "TodoItem",
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

todoItemSchema.pre("validate", function normalizeRecurrence() {
  try {
    this.recurrence =
      normalizeRecurrenceConfiguration(
        this.recurrence === undefined ? "None" : this.recurrence,
      );
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) {
      this.invalidate("recurrence", error.message);
      return;
    }
    throw error;
  }
});

todoItemSchema.index(
  { recurrenceSeriesId: 1, recurrenceSequence: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recurrenceSeriesId: { $exists: true },
      recurrenceSequence: { $exists: true },
    },
  },
);

todoItemSchema.virtual("completed").get(function getCompleted() {
  return this.status === "Completed";
});

module.exports = mongoose.model("TodoItem", todoItemSchema);