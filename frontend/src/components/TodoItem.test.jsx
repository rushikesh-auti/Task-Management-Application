import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import TodoItem from "./TodoItem.jsx";

afterEach(cleanup);

const defaultProps = {
  id: "task-1",
  todoName: "Review project",
  todoDate: "2026-12-31",
  description: "",
  priority: "Medium",
  category: "Work",
  status: "Pending",
  recurrence: "None",
  isOverdue: false,
  isDueToday: false,
  onDeleteClick: vi.fn(),
  onCompleteClick: vi.fn(),
  onUpdateClick: vi.fn().mockResolvedValue(true),
};

describe("TodoItem recurrence", () => {
  it("gives the completion, edit, and delete actions accessible names", () => {
    render(<TodoItem {...defaultProps} />);

    expect(
      screen.getByRole("checkbox", {
        name: "Mark task complete: Review project",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Edit task: Review project" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Delete task: Review project" }),
    ).toBeTruthy();
  });

  it.each([
    ["daily interval", { type: "Daily", interval: 1, unit: "days" }, "Repeats daily"],
    ["weekly interval", { type: "Weekly", interval: 2, unit: "weeks" }, "Every 2 weeks"],
    ["monthly interval", { type: "Monthly", interval: 1, unit: "months" }, "Repeats monthly"],
    ["custom singular", { type: "Custom", interval: 1, unit: "days" }, "Every 1 day"],
    ["custom plural", { type: "Custom", interval: 3, unit: "months" }, "Every 3 months"],
  ])("displays the %s recurrence label", (_name, recurrence, label) => {
    render(<TodoItem {...defaultProps} recurrence={recurrence} />);

    expect(screen.getByText(label)).toBeTruthy();
  });

  it("does not display a recurrence label when recurrence is disabled", () => {
    render(<TodoItem {...defaultProps} />);

    expect(screen.queryByText(/Repeats|Every/)).toBeNull();
  });

  it("validates required edit fields and cancel discards invalid edits", async () => {
    const onUpdateClick = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(<TodoItem {...defaultProps} onUpdateClick={onUpdateClick} />);

    await user.click(screen.getByTitle("Edit Task"));
    await user.clear(screen.getByLabelText(/Task title/));
    fireEvent.change(screen.getByLabelText(/Deadline/), {
      target: { value: "" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Enter a task title.")).toBeTruthy();
    expect(screen.getByText("Choose a deadline.")).toBeTruthy();
    expect(screen.getByLabelText(/Task title/).getAttribute("aria-describedby"))
      .toBe("edit-task-title-error-task-1");
    expect(onUpdateClick).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Review project" })).toBeTruthy();
    expect(screen.queryByText("Enter a task title.")).toBeNull();
  });

  it("keeps the editor open and preserves values when an update fails", async () => {
    const onUpdateClick = vi.fn().mockResolvedValue(false);
    const user = userEvent.setup();
    render(<TodoItem {...defaultProps} onUpdateClick={onUpdateClick} />);

    await user.click(screen.getByTitle("Edit Task"));
    await user.clear(screen.getByLabelText(/Task title/));
    await user.type(screen.getByLabelText(/Task title/), "Updated project");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Changes were not saved.",
    );
    expect(screen.getByLabelText(/Task title/).value).toBe("Updated project");
    expect(onUpdateClick).toHaveBeenCalledTimes(1);
  });

  it("reports a successful update after closing the editor", async () => {
    const onUpdateClick = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(<TodoItem {...defaultProps} onUpdateClick={onUpdateClick} />);

    await user.click(screen.getByTitle("Edit Task"));
    await user.clear(screen.getByLabelText(/Task title/));
    await user.type(screen.getByLabelText(/Task title/), "Updated project");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("status")).textContent).toBe(
      "Task updated successfully.",
    );
    expect(screen.queryByLabelText(/Task title/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Review project" })).toBeTruthy();
    expect(onUpdateClick).toHaveBeenCalledWith(
      "task-1",
      expect.objectContaining({ task: "Updated project" }),
      expect.any(Function),
    );
  });

  it("prevents duplicate updates while saving", async () => {
    let resolveUpdate;
    const onUpdateClick = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        }),
    );
    const user = userEvent.setup();
    render(<TodoItem {...defaultProps} onUpdateClick={onUpdateClick} />);

    await user.click(screen.getByTitle("Edit Task"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Saving..." }).disabled).toBe(true);
    expect(onUpdateClick).toHaveBeenCalledTimes(1);

    resolveUpdate(true);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(
        "Task updated successfully.",
      ),
    );
  });

  it("edits an existing recurrence interval and unit", async () => {
    const onUpdateClick = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <TodoItem
        {...defaultProps}
        recurrence={{ type: "Weekly", interval: 2, unit: "weeks" }}
        onUpdateClick={onUpdateClick}
      />,
    );

    await user.click(screen.getByTitle("Edit Task"));
    expect(screen.getByLabelText("Recurrence interval").value).toBe("2");
    await user.selectOptions(screen.getByLabelText("Task recurrence"), "Custom");
    await user.clear(screen.getByLabelText("Recurrence interval"));
    await user.type(screen.getByLabelText("Recurrence interval"), "3");
    await user.selectOptions(
      screen.getByLabelText("Custom recurrence unit"),
      "months",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdateClick).toHaveBeenCalledWith(
      "task-1",
      expect.objectContaining({
        recurrence: { type: "Custom", interval: 3, unit: "months" },
      }),
      expect.any(Function),
    );
  });

  it("disables recurrence when None is selected while editing", async () => {
    const onUpdateClick = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <TodoItem
        {...defaultProps}
        recurrence={{ type: "Daily", interval: 1, unit: "days" }}
        onUpdateClick={onUpdateClick}
      />,
    );

    await user.click(screen.getByTitle("Edit Task"));
    await user.selectOptions(screen.getByLabelText("Task recurrence"), "None");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onUpdateClick).toHaveBeenCalledWith(
      "task-1",
      expect.objectContaining({ recurrence: "None" }),
      expect.any(Function),
    );
  });
});
