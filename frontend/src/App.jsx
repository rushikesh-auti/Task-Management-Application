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
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          setTodoItems([]);
          setUser(null);
          return;
        }
        setItemsError(error.message);
      })
      .finally(() => {
        if (active) setIsLoadingItems(false);
      });

    return () => {
      active = false;
    };
  }, [user, itemsLoadAttempt]);

  const runTaskAction = async (action) => {
    setActionError("");
    try {
      await action();
      setRetryAction(null);
      return true;
    } catch (error) {
      setActionError(error.message || "The task could not be saved.");
      setRetryAction(() => action);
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

  const handleNewItem = async (item) => {
    return runTaskAction(async () => {
      const createdItem = await addItemToServer(item);
      setTodoItems((prev) => [...prev, createdItem]);
    });
  };

  const handleDeleteItem = async (id) => {
    return runTaskAction(async () => {
      await deleteItemFromServer(id);
      setTodoItems((prev) => prev.filter((item) => item.id !== id));
    });
  };

  const handleMarkCompleted = async (id) => {
    return runTaskAction(async () => {
      const updatedItem = await markItemCompletedOnServer(id);
      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
    });
  };

  const handleUpdateItem = async (id, item) => {
    return runTaskAction(async () => {
      const updatedItem = await updateItemOnServer(id, item);
      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
    });
  };

  const dashboardStats = useMemo(() => {
    const getLocalDateKey = (date) => {
      if (!(date instanceof Date) && typeof date !== "string") return null;

      if (date instanceof Date) {
        if (!Number.isFinite(date.getTime())) return null;
      }

      const dateString =
        date instanceof Date ? date.toISOString() : date.trim();
      const dateKey = dateString.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
      if (!dateKey) return null;

      const [year, month, day] = dateKey.split("-").map(Number);
      const parsedDate = new Date(year, month - 1, day);
      if (
        parsedDate.getFullYear() !== year ||
        parsedDate.getMonth() !== month - 1 ||
        parsedDate.getDate() !== day
      ) {
        return null;
      }

      return dateKey;
    };

    const now = new Date();
    const todayKey = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    const total = todoItems.length;
    const completed = todoItems.filter(
      (item) => item.status === "Completed",
    ).length;
    const inProgress = todoItems.filter(
      (item) => item.status === "In Progress",
    ).length;
    const pending = todoItems.filter(
      (item) => item.status === "Pending",
    ).length;
    const overdue = todoItems.filter((item) => {
      if (item.status === "Completed") return false;
      const dueDateKey = getLocalDateKey(item.dueDate);
      return dueDateKey !== null && dueDateKey < todayKey;
    }).length;
    const today = todoItems.filter((item) => {
      if (item.status === "Completed") return false;
      return getLocalDateKey(item.dueDate) === todayKey;
    }).length;
    const priorities = {
      Low: todoItems.filter((item) => item.priority === "Low").length,
      Medium: todoItems.filter((item) => item.priority === "Medium").length,
      High: todoItems.filter((item) => item.priority === "High").length,
    };

    return {
      total,
      completed,
      inProgress,
      pending,
      overdue,
      today,
      priorities,
      completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
    };
  }, [todoItems]);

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

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory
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
    priorityFilter,
    searchQuery,
    sortOption,
    statusFilter,
    todoItems,
  ]);

  const clearTaskControls = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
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
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <AppName />

        <div className="mb-6 flex flex-wrap items-center justify-end gap-3">
          <span className="text-sm text-slate-600">{user.name}</span>
          <button
            aria-controls="account-settings-panel"
            aria-expanded={isAccountSettingsOpen}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            onClick={() => setIsAccountSettingsOpen((open) => !open)}
            type="button"
          >
            Account settings
          </button>
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            onClick={handleLogout}
            type="button"
          >
            Sign out
          </button>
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
          <p className="mb-4 text-right text-sm text-red-600" role="alert">
            {logoutError}
          </p>
        )}
        {actionError && (
          <p className="mb-4 text-right text-sm text-red-600" role="alert">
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

        <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            title="Total"
            value={dashboardStats.total}
            color="bg-slate-400"
          />
          <StatCard
            title="Done"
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
        </section>

        <section className="mb-8 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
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

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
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
        </section>

        <AddTodo onNewItem={handleNewItem} />

        {todoItems.length > 0 && (
          <TaskControls
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            priorityFilter={priorityFilter}
            categoryFilter={categoryFilter}
            sortOption={sortOption}
            onSearchChange={setSearchQuery}
            onStatusChange={setStatusFilter}
            onPriorityChange={setPriorityFilter}
            onCategoryChange={setCategoryFilter}
            onSortChange={setSortOption}
            onClear={clearTaskControls}
          />
        )}

        <div className="mt-8">
          {itemsError && (
            <p className="mb-4 text-sm text-red-600" role="alert">
              Could not load tasks: {itemsError}{" "}
              <button
                className="font-semibold underline"
                onClick={() => {
                  setItemsError("");
                  setIsLoadingItems(true);
                  setItemsLoadAttempt((attempt) => attempt + 1);
                }}
                type="button"
              >
                Retry
              </button>
            </p>
          )}
          {isLoadingItems && (
            <p className="mb-4 text-sm text-slate-600">Loading tasks...</p>
          )}
          <WelcomeMessage todoItems={todoItems} />

          {todoItems.length > 0 && visibleTodoItems.length === 0 ? (
            <section className="mx-auto mt-8 flex max-w-5xl flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
              <h2 className="text-xl font-semibold text-slate-900">
                No matching tasks
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Try changing your search or filters.
              </p>
              <button
                className="mt-5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                onClick={clearTaskControls}
                type="button"
              >
                Clear search and filters
              </button>
            </section>
          ) : (
            <TodoItems
              todoItems={visibleTodoItems}
              onDeleteClick={handleDeleteItem}
              onCompleteClick={handleMarkCompleted}
              onUpdateClick={handleUpdateItem}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function StatCard({ title, value, color }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className={`absolute left-0 top-0 h-1 w-full ${color}`}></div>

      <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        {title}
      </p>

      <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
        {value}
      </h2>
    </div>
  );
}

export default App;
