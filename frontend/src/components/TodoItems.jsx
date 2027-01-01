import TodoItem from "./TodoItem";
import { isTaskDueToday, isTaskOverdue } from "../utils/taskDates";

function TodoItems({
  todoItems,
  todayKey,
  onDeleteClick,
  onCompleteClick,
  onUpdateClick,
}) {
  return (
    <ul aria-label="Task list" className="mx-auto mt-8 flex w-full max-w-5xl flex-col gap-4">
      {todoItems.map((item) => (
        <li key={item.id}>
          <TodoItem
            id={item.id}
            todoName={item.name}
            todoDate={item.dueDate}
            description={item.description}
            priority={item.priority}
            category={item.category}
            status={item.status}
            recurrence={item.recurrence}
            isOverdue={isTaskOverdue(item, todayKey)}
            isDueToday={isTaskDueToday(item, todayKey)}
            onDeleteClick={onDeleteClick}
            onCompleteClick={onCompleteClick}
            onUpdateClick={onUpdateClick}
          />
        </li>
      ))}
    </ul>
  );
}

export default TodoItems;
