export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/todo"
).replace(/\/todo\/?$/, "");

const API_URL = `${API_BASE_URL}/todo`;

export const getItemsFromServer = async () => {
  const response = await fetch(API_URL, { credentials: "include" });

  if (!response.ok) {
    throw new Error("Failed to fetch todos.");
  }

  const result = await response.json();
  return result.data.map(mapServerItemToLocalItem);
};

export const addItemToServer = async (task, date) => {
  const response = await fetch(API_URL, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      task,
      date,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to create todo.");
  }

  const result = await response.json();
  return mapServerItemToLocalItem(result.data);
};

export const updateItemOnServer = async (id, task, date) => {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      task,
      date,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to update todo.");
  }

  const result = await response.json();
  return mapServerItemToLocalItem(result.data);
};

export const markItemCompletedOnServer = async (id) => {
  const response = await fetch(`${API_URL}/${id}/completed`, {
    method: "PUT",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to update todo status.");
  }

  const result = await response.json();
  return mapServerItemToLocalItem(result.data);
};

export const deleteItemFromServer = async (id) => {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to delete todo.");
  }

  return id;
};

// Convert Backend Data to Frontend Data
const mapServerItemToLocalItem = (serverItem) => {
  return {
    id: serverItem._id,
    name: serverItem.task,
    dueDate: serverItem.date,
    completed: serverItem.completed,
    createdAt: serverItem.createdAt,
    updatedAt: serverItem.updatedAt,
  };
};