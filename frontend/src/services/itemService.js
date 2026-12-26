export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/todo"
).replace(/\/todo\/?$/, "");

const API_URL = `${API_BASE_URL}/todo`;

const parseResponse = async (response, fallbackMessage) => {
  let result;
  try {
    result = await response.json();
  } catch {
    if (!response.ok) {
      const error = new Error(fallbackMessage);
      error.status = response.status;
      throw error;
    }
    throw new Error("The task service returned an invalid response.");
  }

  if (!response.ok) {
    const error = new Error(result.message || fallbackMessage);
    error.status = response.status;
    throw error;
  }

  return result;
};

export const getItemsFromServer = async () => {
  const response = await fetch(API_URL, { credentials: "include" });
  const result = await parseResponse(response, "Failed to fetch tasks.");
  return result.data.map(mapServerItemToLocalItem);
};

export const addItemToServer = async ({
  task,
  date,
  description,
  priority,
  category,
  status,
  recurrence,
}) => {
  const response = await fetch(API_URL, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      task,
      date,
      description,
      priority,
      category,
      status,
      recurrence,
    }),
  });

  const result = await parseResponse(response, "Failed to create task.");
  return mapServerItemToLocalItem(result.data);
};

export const updateItemOnServer = async (id, item) => {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(item),
  });

  const result = await parseResponse(response, "Failed to update task.");
  return mapServerItemToLocalItem(result.data);
};

export const markItemCompletedOnServer = async (id) => {
  const response = await fetch(`${API_URL}/${id}/completed`, {
    method: "PUT",
    credentials: "include",
  });

  const result = await parseResponse(response, "Failed to update task status.");
  return mapServerItemToLocalItem(result.data);
};

export const deleteItemFromServer = async (id) => {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    credentials: "include",
  });

  await parseResponse(response, "Failed to delete task.");

  return id;
};

// Convert Backend Data to Frontend Data
const mapServerItemToLocalItem = (serverItem) => {
  const status =
    serverItem.status || (serverItem.completed ? "Completed" : "Pending");

  return {
    id: serverItem._id,
    name: serverItem.task,
    dueDate: serverItem.date,
    description: serverItem.description || "",
    priority: serverItem.priority || "Medium",
    category: serverItem.category || "Personal",
    status,
    recurrence: serverItem.recurrence || "None",
    createdAt: serverItem.createdAt,
    updatedAt: serverItem.updatedAt,
  };
};