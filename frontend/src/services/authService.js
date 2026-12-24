import { API_BASE_URL } from "./itemService";

const request = async (path, options = {}) => {
  const headers = { ...options.headers };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}/auth${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("json")) {
    if (response.status === 404) {
      throw new Error(
        "The authentication endpoint was not found (HTTP 404). Deploy the updated backend and verify the API URL."
      );
    }

    throw new Error(
      `The authentication service returned a non-JSON response (HTTP ${response.status}). Verify the backend URL and deployment.`
    );
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The authentication service returned invalid JSON.");
  }

  if (!response.ok) {
    const error = new Error(result.message || "Authentication request failed.");
    error.status = response.status;
    throw error;
  }

  return result.data;
};

export const getCurrentUser = async () => {
  try {
    const result = await request("/me");
    return result.user;
  } catch (error) {
    if (error.status === 401) {
      return null;
    }

    throw error;
  }
};

export const register = (name, email, password) =>
  request("/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });

export const login = (email, password) =>
  request("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

export const logout = () =>
  request("/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });

export const updateProfile = (profile) =>
  request("/me", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });

export const changePassword = (currentPassword, newPassword) =>
  request("/me/password", {
    method: "PATCH",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
