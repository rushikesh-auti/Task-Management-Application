import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import AddTodo from "./AddTodo.jsx";

afterEach(cleanup);

const fillTask = async (container) => {
  await userEvent.setup().type(
    screen.getByPlaceholderText("Enter your task..."),
    "Review project",
  );
  fireEvent.change(container.querySelector('input[type="date"]'), {
    target: { value: "2026-12-31" },
  });
};

describe("AddTodo recurrence", () => {
  it("shows associated required-field errors without submitting", async () => {
    const onNewItem = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(<AddTodo onNewItem={onNewItem} />);

    await user.click(screen.getByRole("button", { name: "Add Task" }));

    const titleInput = screen.getByLabelText(/Task title/);
    const dateInput = screen.getByLabelText(/Deadline/);
    expect(screen.getByText("Enter a task title.")).toBeTruthy();
    expect(screen.getByText("Choose a deadline.")).toBeTruthy();
    expect(titleInput.getAttribute("aria-invalid")).toBe("true");
    expect(dateInput.getAttribute("aria-invalid")).toBe("true");
    expect(titleInput.getAttribute("aria-describedby")).toBe(
      "new-task-title-error",
    );
    expect(dateInput.getAttribute("aria-describedby")).toBe(
      "new-task-due-date-error",
    );
    expect(onNewItem).not.toHaveBeenCalled();
  });

  it("creates a task without recurrence by default", async () => {
    const onNewItem = vi.fn().mockResolvedValue(true);
    const { container } = render(<AddTodo onNewItem={onNewItem} />);

    await fillTask(container);
    await userEvent.setup().click(screen.getByRole("button", { name: "Add Task" }));

    expect(onNewItem).toHaveBeenCalledWith({
      task: "Review project",
      date: "2026-12-31",
      description: "",
      priority: "Medium",
      category: "Personal",
      status: "Pending",
      recurrence: "None",
    }, expect.any(Function));
    expect((await screen.findByRole("status")).textContent).toBe(
      "Task added successfully.",
    );
    expect(screen.getByLabelText(/Task title/).value).toBe("");
    expect(screen.getByLabelText(/Deadline/).value).toBe("");
  });

  it("keeps entered values and shows feedback when creation fails", async () => {
    const onNewItem = vi.fn().mockResolvedValue(false);
    const { container } = render(<AddTodo onNewItem={onNewItem} />);
    const user = userEvent.setup();

    await fillTask(container);
    await user.click(screen.getByRole("button", { name: "Add Task" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Task was not added.",
    );
    expect(screen.getByLabelText(/Task title/).value).toBe("Review project");
    expect(screen.getByLabelText(/Deadline/).value).toBe("2026-12-31");
  });

  it("prevents duplicate submissions and shows a pending label", async () => {
    let resolveSubmission;
    const onNewItem = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmission = resolve;
        }),
    );
    const { container } = render(<AddTodo onNewItem={onNewItem} />);
    const user = userEvent.setup();

    await fillTask(container);
    await user.click(screen.getByRole("button", { name: "Add Task" }));

    const submitButton = screen.getByRole("button", { name: "Adding task..." });
    expect(submitButton.disabled).toBe(true);
    expect(onNewItem).toHaveBeenCalledTimes(1);

    resolveSubmission(true);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Add Task" }).disabled,
      ).toBe(false),
    );
  });

  it.each([
    ["daily", "Daily", { type: "Daily", interval: 1, unit: "days" }],
    ["weekly", "Weekly", { type: "Weekly", interval: 1, unit: "weeks" }],
    ["monthly", "Monthly", { type: "Monthly", interval: 1, unit: "months" }],
    ["custom days", "Custom", { type: "Custom", interval: 1, unit: "days" }],
    ["custom weeks", "Custom", { type: "Custom", interval: 1, unit: "weeks" }],
    ["custom months", "Custom", { type: "Custom", interval: 1, unit: "months" }],
  ])("creates a task with %s recurrence", async (_name, type, recurrence) => {
    const onNewItem = vi.fn().mockResolvedValue(true);
    const { container } = render(<AddTodo onNewItem={onNewItem} />);
    const user = userEvent.setup();

    await fillTask(container);
    await user.selectOptions(screen.getByLabelText("Task recurrence"), type);

    if (type === "Custom") {
      await user.selectOptions(
        screen.getByLabelText("Custom recurrence unit"),
        recurrence.unit,
      );
    }

    await user.click(screen.getByRole("button", { name: "Add Task" }));

    expect(onNewItem).toHaveBeenCalledWith(
      expect.objectContaining({ recurrence }),
      expect.any(Function),
    );
  });

  it("clamps invalid recurrence intervals to one", async () => {
    const onNewItem = vi.fn().mockResolvedValue(true);
    const { container } = render(<AddTodo onNewItem={onNewItem} />);
    const user = userEvent.setup();

    await fillTask(container);
    await user.selectOptions(screen.getByLabelText("Task recurrence"), "Daily");
    const intervalInput = screen.getByLabelText("Recurrence interval");

    fireEvent.change(intervalInput, { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Add Task" }));

    expect(onNewItem).toHaveBeenCalledWith(
      expect.objectContaining({
        recurrence: { type: "Daily", interval: 1, unit: "days" },
      }),
      expect.any(Function),
    );
  });
});
