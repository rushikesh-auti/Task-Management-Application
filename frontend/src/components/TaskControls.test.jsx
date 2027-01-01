import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import TaskControls from "./TaskControls.jsx";

afterEach(cleanup);

const defaultProps = {
  searchQuery: "",
  statusFilter: "All",
  priorityFilter: "All",
  categoryFilter: "All",
  dueDateFilter: "All",
  sortOption: "created-desc",
  onSearchChange: vi.fn(),
  onStatusChange: vi.fn(),
  onPriorityChange: vi.fn(),
  onCategoryChange: vi.fn(),
  onDueDateChange: vi.fn(),
  onSortChange: vi.fn(),
  onClear: vi.fn(),
};

describe("TaskControls", () => {
  it("keeps the search, filter, and sort controls accessibly labeled", () => {
    render(<TaskControls {...defaultProps} />);

    expect(screen.getByRole("searchbox", { name: "Search tasks" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by status" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by priority" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by category" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by due date" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Sort tasks" })).toBeTruthy();
  });

  it("shows clear filters for active criteria and invokes the clear handler", async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(
      <TaskControls
        {...defaultProps}
        statusFilter="Pending"
        onClear={onClear}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Clear search and filters" }),
    );

    expect(onClear).toHaveBeenCalledOnce();
  });
});
