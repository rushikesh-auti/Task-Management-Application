import { useEffect, useMemo, useState } from "react";

import AppName from "./components/AppName";
import AddTodo from "./components/AddTodo";
import TodoItems from "./components/TodoItems";
import WelcomeMessage from "./components/WelcomeMessage";
import AuthForm from "./components/AuthForm";
import TaskControls from "./components/TaskControls";
import ProfileSettings from "./components/ProfileSettings";
import { getCurrentUser, logout } from "./services/authService";
import {
  getTodayDateKey,
  isTaskDueToday,
  isTaskOverdue,
} from "./utils/taskDates";
import { getDashboardStats } from "./utils/taskStats";

import {
  addItemToServer,
  deleteItemFromServer,
  getItemsFromServer,
  markItemCompletedOnServer,
  updateItemOnServer,
} from "./services/itemService";

function App() {
  const [todoItems, setTodoItems] = useState([]);
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState("");
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [itemsLoadAttempt, setItemsLoadAttempt] = useState(0);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState("");
  const [actionError, setActionError] = useState("");
  const [retryAction, setRetryAction] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortOption, setSortOption] = useState("created-desc");
  const [dueDateFilter, setDueDateFilter] = useState("All");
  const [todayKey, setTodayKey] = useState(() => getTodayDateKey());

  useEffect(() => {
    let timeoutId;

    const syncTodayKey = () => {
      const nextTodayKey = getTodayDateKey();
      setTodayKey((currentTodayKey) =>
        currentTodayKey === nextTodayKey ? currentTodayKey : nextTodayKey,
      );
    };

    const scheduleNextDay = () => {
      clearTimeout(timeoutId);
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );

      timeoutId = setTimeout(() => {
        syncTodayKey();
        scheduleNextDay();
      }, Math.max(nextMidnight.getTime() - now.getTime(), 1));
    };

    const refreshCalendarDay = () => {
      syncTodayKey();
      scheduleNextDay();
    };

    scheduleNextDay();
    document.addEventListener("visibilitychange", refreshCalendarDay);
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", refreshCalendarDay);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
          if (currentUser) {
            setTodoItems([]);
            setItemsError("");
            setIsLoadingItems(true);
          }
        }
      })
      .catch((error) => {
        if (active) setSessionError(error.message);
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [sessionCheckAttempt]);

  useEffect(() => {
    if (!user) {
      return undefined;
    }

    let active = true;
    getItemsFromServer()
      .then((items) => {
        if (active) {
          setTodoItems(items);
          setItemsError("");
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          setTodoItems([]);
          setUser(null);
          return;
        }
        setItemsError(
          "We couldn't load your tasks. Check your connection and try again.",
        );
      })
      .finally(() => {
        if (active) setIsLoadingItems(false);
      });

    return () => {
      active = false;
    };
  }, [user, itemsLoadAttempt]);

  const runTaskAction = async (action, onSuccess) => {
    setActionError("");
    try {
      await action();
      setRetryAction(null);
      onSuccess?.();
      return true;
    } catch (error) {
      setActionError(error.message || "The task could not be saved.");
      setRetryAction(() => async () => {
        await action();
        onSuccess?.();
      });
      return false;
    }
  };

  const handleAuthenticated = (authenticatedUser) => {
    setTodoItems([]);
    setItemsError("");
    setActionError("");
    setIsLoadingItems(true);
    setSearchQuery("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setSortOption("created-desc");
    setDueDateFilter("All");
    setAuthNotice("");
    setUser(authenticatedUser);
  };

  const resetAuthenticatedState = () => {
    setTodoItems([]);
    setIsLoadingItems(false);
    setItemsError("");
    setActionError("");
    setRetryAction(null);
    setSearchQuery("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setSortOption("created-desc");
    setDueDateFilter("All");
    setIsAccountSettingsOpen(false);
    setUser(null);
  };

  const handleSessionExpired = () => {
    setAuthNotice("Your session has expired. Please sign in again.");
    resetAuthenticatedState();
  };

  const handlePasswordChanged = () => {
    setAuthNotice("Password changed. Sign in with your new password.");
    resetAuthenticatedState();
  };

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      resetAuthenticatedState();
    } catch (error) {
      console.error(error);
      setLogoutError(error.message);
    }
  };

  const handleNewItem = async (item, onSuccess) => {
    return runTaskAction(async () => {
      const createdItem = await addItemToServer(item);
      setTodoItems((prev) => [...prev, createdItem]);
    }, onSuccess);
  };

  const handleDeleteItem = async (id) => {
    return runTaskAction(async () => {
      await deleteItemFromServer(id);
      setTodoItems((prev) => prev.filter((item) => item.id !== id));
    });
  };

  const reloadItems = () => {
    setItemsError("");
    setIsLoadingItems(true);
    setItemsLoadAttempt((attempt) => attempt + 1);
  };

  const retryItemLoad = () => {
    if (isLoadingItems) return;
    reloadItems();
  };

  const handleMarkCompleted = async (id) => {
    return runTaskAction(async () => {
      const updatedItem = await markItemCompletedOnServer(id);
      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
      if (updatedItem.recurrence !== "None") {
        reloadItems();
      }
    });
  };

  const handleUpdateItem = async (id, item, onSuccess) => {
    return runTaskAction(async () => {
      const updatedItem = await updateItemOnServer(id, item);
      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
      if (
        updatedItem.recurrence !== "None" &&
        updatedItem.status === "Completed"
      ) {
        reloadItems();
      }
    }, onSuccess);
  };

  const dashboardStats = useMemo(() => {
    return getDashboardStats(todoItems, todayKey);
  }, [todayKey, todoItems]);

  const visibleTodoItems = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const priorityRank = { Low: 1, Medium: 2, High: 3 };
    const toTimestamp = (value) => {
      const timestamp = Date.parse(value);
      return Number.isFinite(timestamp) ? timestamp : null;
    };

    const filteredItems = todoItems.filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        item.name.toLowerCase().includes(normalizedSearch) ||
        item.description.toLowerCase().includes(normalizedSearch);
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      const matchesPriority =
        priorityFilter === "All" || item.priority === priorityFilter;
      const matchesCategory =
        categoryFilter === "All" || item.category === categoryFilter;
      const matchesDueDate =
        dueDateFilter === "All" ||
        (dueDateFilter === "Overdue" && isTaskOverdue(item, todayKey)) ||
        (dueDateFilter === "Due Today" && isTaskDueToday(item, todayKey));

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory &&
        matchesDueDate
      );
    });

    return [...filteredItems].sort((firstItem, secondItem) => {
      const firstCreated = toTimestamp(firstItem.createdAt);
      const secondCreated = toTimestamp(secondItem.createdAt);
      const firstDue = toTimestamp(firstItem.dueDate);
      const secondDue = toTimestamp(secondItem.dueDate);

      if (sortOption === "created-desc") {
        if (firstCreated === null) return secondCreated === null ? 0 : 1;
        if (secondCreated === null) return -1;
        return secondCreated - firstCreated;
      }
      if (sortOption === "created-asc") {
        if (firstCreated === null) return secondCreated === null ? 0 : 1;
        if (secondCreated === null) return -1;
        return firstCreated - secondCreated;
      }
      if (sortOption === "due-asc") {
        if (firstDue === null) return secondDue === null ? 0 : 1;
        if (secondDue === null) return -1;
        return firstDue - secondDue;
      }
      if (sortOption === "due-desc") {
        if (firstDue === null) return secondDue === null ? 0 : 1;
        if (secondDue === null) return -1;
        return secondDue - firstDue;
      }
      if (sortOption === "priority-desc") {
        return (
          (priorityRank[secondItem.priority] || 0) -
            (priorityRank[firstItem.priority] || 0) ||
          firstItem.id.localeCompare(secondItem.id)
        );
      }
      return (
        (priorityRank[firstItem.priority] || 0) -
          (priorityRank[secondItem.priority] || 0) ||
        firstItem.id.localeCompare(secondItem.id)
      );
    });
  }, [
    categoryFilter,
    dueDateFilter,
    priorityFilter,
    searchQuery,
    sortOption,
    statusFilter,
    todayKey,
    todoItems,
  ]);

  const clearTaskControls = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setDueDateFilter("All");
  };

  if (isCheckingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        Checking your session...
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center text-red-600">
        <div>
          <p role="alert">Could not check your session: {sessionError}</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              className="rounded-lg bg-indigo-600 px-4 py-2 text-white"
              onClick={() => {
                setSessionError("");
                setIsCheckingSession(true);
                setSessionCheckAttempt((attempt) => attempt + 1);
              }}
              type="button"
            >
              Retry
            </button>
            <button
              className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700"
              onClick={() => setSessionError("")}
              type="button"
            >
              Continue to sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthForm
        notice={authNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mb-8 flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <AppName />

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between lg:min-w-[18rem] lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <span className="text-sm font-medium text-slate-600">{user.name}</span>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button
                aria-controls="account-settings-panel"
                aria-expanded={isAccountSettingsOpen}
                className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                onClick={() => setIsAccountSettingsOpen((open) => !open)}
                type="button"
              >
                Account settings
              </button>
              <button
                className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                onClick={handleLogout}
                type="button"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
        {isAccountSettingsOpen && (
          <ProfileSettings
            onPasswordChanged={handlePasswordChanged}
            onProfileUpdated={setUser}
            onSessionExpired={handleSessionExpired}
            user={user}
          />
        )}
        {logoutError && (
          <p
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {logoutError}
          </p>
        )}
        {actionError && (
          <p
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {actionError}{" "}
            {retryAction && (
              <button
                className="font-semibold underline"
                onClick={() => runTaskAction(retryAction)}
                type="button"
              >
                Retry
              </button>
            )}
          </p>
        )}

        <section aria-labelledby="overview-heading" className="mb-8">
          <h2
            className="mb-4 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl"
            id="overview-heading"
          >
            Overview
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            <StatCard
              title="Total tasks"
              value={dashboardStats.total}
              color="bg-slate-400"
            />
            <StatCard
              title="Completed"
              value={dashboardStats.completed}
              color="bg-emerald-500"
            />
            <StatCard
              title="In progress"
              value={dashboardStats.inProgress}
              color="bg-indigo-500"
            />
            <StatCard
              title="Pending"
              value={dashboardStats.pending}
              color="bg-amber-400"
            />
            <StatCard
              title="Overdue"
              value={dashboardStats.overdue}
              color="bg-red-500"
            />
            <StatCard
              title="Due today"
              value={dashboardStats.today}
              color="bg-sky-500"
            />
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Completion
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {dashboardStats.completionRate}%
                </p>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Task completion"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={dashboardStats.completionRate}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${dashboardStats.completionRate}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <p className="col-span-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Priority breakdown
              </p>
              {["Low", "Medium", "High"].map((priority) => (
                <div key={priority} className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {priority}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {dashboardStats.priorities[priority]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <AddTodo onNewItem={handleNewItem} />

        {todoItems.length > 0 && (
          <section aria-labelledby="tasks-heading" className="mt-10">
            <div className="mb-5">
              <h2
                className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl"
                id="tasks-heading"
              >
                Your tasks
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Search, filter, and sort your work.
              </p>
            </div>
            <TaskControls
              searchQuery={searchQuery}
              statusFilter={statusFilter}
              priorityFilter={priorityFilter}
              categoryFilter={categoryFilter}
              dueDateFilter={dueDateFilter}
              sortOption={sortOption}
              onSearchChange={setSearchQuery}
              onStatusChange={setStatusFilter}
              onPriorityChange={setPriorityFilter}
              onCategoryChange={setCategoryFilter}
              onDueDateChange={setDueDateFilter}
              onSortChange={setSortOption}
              onClear={clearTaskControls}
            />
          </section>
        )}

        <section aria-label="Task results" className="mt-8">
          {isLoadingItems && todoItems.length === 0 && !itemsError && (
            <div
              aria-label="Loading tasks"
              className="mx-auto flex max-w-5xl items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-10 text-sm font-medium text-slate-600 shadow-sm"
              role="status"
            >
              <span
                aria-hidden="true"
                className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
              />
              Loading your tasks...
            </div>
          )}

          {isLoadingItems && todoItems.length > 0 && (
            <p
              className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600"
              role="status"
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
              />
              Refreshing your tasks...
            </p>
          )}

          {itemsError && (
            <div
              className={`rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5 ${
                todoItems.length === 0 ? "mx-auto max-w-3xl text-center" : "mb-4"
              }`}
              role="alert"
            >
              <h2 className="font-semibold text-red-900">
                Tasks could not be loaded
              </h2>
              <p className="mt-1 text-sm leading-6 text-red-800">
                {itemsError}
              </p>
              <button
                className="mt-4 rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-900 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isLoadingItems}
                onClick={retryItemLoad}
                type="button"
              >
                {isLoadingItems ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}

          {!isLoadingItems && !itemsError && todoItems.length === 0 && (
            <WelcomeMessage state="new" />
          )}

          {!isLoadingItems &&
            !itemsError &&
            todoItems.length > 0 &&
            visibleTodoItems.length === 0 && (
              <WelcomeMessage
                dueDateFilter={dueDateFilter}
                onClearDueDateFilter={() => setDueDateFilter("All")}
                onClearFilters={clearTaskControls}
                state={dueDateFilter !== "All" ? "due-date" : "matches"}
              />
            )}

          {!isLoadingItems &&
            !itemsError &&
            visibleTodoItems.length > 0 &&
            todoItems.every((item) => item.status === "Completed") &&
            !searchQuery.trim() &&
            statusFilter === "All" &&
            priorityFilter === "All" &&
            categoryFilter === "All" &&
            dueDateFilter === "All" && <WelcomeMessage state="completed" />}

          {visibleTodoItems.length > 0 && (
            <TodoItems
              todoItems={visibleTodoItems}
              todayKey={todayKey}
              onDeleteClick={handleDeleteItem}
              onCompleteClick={handleMarkCompleted}
              onUpdateClick={handleUpdateItem}
            />
          )}
        </section>
      </div>
    </main>
  );
}

function StatCard({ title, value, color }) {
  return (
    <article
      aria-label={`${title}: ${value}`}
      className="relative min-h-28 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${color}`}
      />
      <p className="mt-1 text-sm font-medium text-slate-600">
        {title}
      </p>
      <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-slate-900">
        {value}
      </p>
    </article>
  );
}

export default App;
