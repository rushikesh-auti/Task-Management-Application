import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    });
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
    );
  });
});
