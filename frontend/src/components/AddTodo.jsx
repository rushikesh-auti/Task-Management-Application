import { useState } from "react";

function AddTodo({ onNewItem }) {
  const [todoName, setTodoName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("Personal");
  const [status, setStatus] = useState("Pending");
  const [recurrence, setRecurrence] = useState("None");

  const handleAddButtonClicked = async () => {
    if (!todoName.trim() || !dueDate) return;

    const succeeded = await onNewItem({
      task: todoName,
      date: dueDate,
      description,
      priority,
      category,
      status,
      recurrence,
    });
    if (!succeeded) return;

    setTodoName("");
    setDueDate("");
    setDescription("");
    setPriority("Medium");
    setCategory("Personal");
    setStatus("Pending");
    setRecurrence("None");
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-2xl shadow-lg p-6">
      <h2 className="text-xl font-semibold text-gray-800 mb-5">
        Add New Task
      </h2>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Task Input */}
        <input
          type="text"
          placeholder="Enter your task..."
          maxLength={500}
          value={todoName}
          onChange={(e) => setTodoName(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 md:col-span-2"
        />

        {/* Date Input */}
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />

        <select
          aria-label="Task status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <select
          aria-label="Task recurrence"
          value={recurrence}
          onChange={(e) => setRecurrence(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="None">Does not repeat</option>
        </select>

        <select
          aria-label="Task priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="Low">Low priority</option>
          <option value="Medium">Medium priority</option>
          <option value="High">High priority</option>
        </select>

        <select
          aria-label="Task category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="Personal">Personal</option>
          <option value="Work">Work</option>
          <option value="Study">Study</option>
          <option value="Other">Other</option>
        </select>

        <textarea
          aria-label="Task description"
          placeholder="Description (optional)"
          maxLength={5000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="min-h-24 rounded-xl border border-gray-300 px-4 py-3 outline-none transition-all duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 md:col-span-2"
        />

        <button
          onClick={handleAddButtonClicked}
          className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-md transition-all duration-300 hover:bg-indigo-700 hover:shadow-lg active:scale-95 md:col-span-2"
        >
          Add Task
        </button>
      </div>
    </div>
  );
}

export default AddTodo;