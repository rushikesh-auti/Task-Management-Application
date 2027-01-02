import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentUser } from "./services/authService.js";
import {
  addItemToServer,
  getItemsFromServer,
  markItemCompletedOnServer,
} from "./services/itemService.js";
import App from "./App.jsx";

vi.mock("./services/authService.js", () => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("./services/itemService.js", () => ({
  addItemToServer: vi.fn(),
  deleteItemFromServer: vi.fn(),
  getItemsFromServer: vi.fn(),
  markItemCompletedOnServer: vi.fn(),
  updateItemOnServer: vi.fn(),
}));

afterEach(cleanup);

const recurringTask = {
  id: "task-1",
  name: "Team sync",
  dueDate: "2026-12-30",
  description: "",
  priority: "Medium",
  category: "Work",
  status: "Pending",
  recurrence: { type: "Daily", interval: 1, unit: "days" },
  createdAt: "2026-12-29T10:00:00.000Z",
};

describe("recurring task completion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({ name: "Test User" });
    vi.mocked(markItemCompletedOnServer).mockResolvedValue({
      ...recurringTask,
      status: "Completed",
    });
  });

  it("refreshes to show the next occurrence while retaining completed history", async () => {
    vi.mocked(getItemsFromServer)
      .mockResolvedValueOnce([recurringTask])
      .mockResolvedValueOnce([
        { ...recurringTask, status: "Completed" },
        { ...recurringTask, id: "task-2", dueDate: "2026-12-31" },
      ]);

    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Team sync" });
    await user.click(screen.getByRole("checkbox"));

    await waitFor(() => {
      expect(
        screen.getAllByRole("heading", { name: "Team sync" }),
      ).toHaveLength(2);
      expect(screen.getByText("Completed", { selector: "span" })).toBeTruthy();
      expect(screen.getByText("Pending", { selector: "span" })).toBeTruthy();
    });

    expect(getItemsFromServer).toHaveBeenCalledTimes(2);
  });
});

describe("task creation retry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({ name: "Test User" });
    vi.mocked(getItemsFromServer).mockResolvedValue([]);
  });

  it("resets the add form when a failed create succeeds on retry", async () => {
    vi.mocked(addItemToServer)
      .mockRejectedValueOnce(new Error("Temporary network error."))
      .mockResolvedValueOnce({
        id: "task-new",
        name: "Queued task",
        dueDate: "2026-12-31",
        description: "",
        priority: "Medium",
        category: "Personal",
        status: "Pending",
        recurrence: "None",
        createdAt: "2026-12-30T10:00:00.000Z",
      });
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Add New Task" });
    await user.type(screen.getByLabelText(/Task title/), "Queued task");
    fireEvent.change(screen.getByLabelText(/Deadline/), {
      target: { value: "2026-12-31" },
    });
    await user.click(screen.getByRole("button", { name: "Add Task" }));
    await screen.findByText(/Task was not added/);

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Task added successfully.")).toBeTruthy();
    expect(screen.getByLabelText(/Task title/).value).toBe("");
    expect(screen.getByLabelText(/Deadline/).value).toBe("");
    expect(addItemToServer).toHaveBeenCalledTimes(2);
  });
});
