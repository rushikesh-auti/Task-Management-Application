import { useEffect, useMemo, useState } from "react";

import AppName from "./components/AppName";
import AddTodo from "./components/AddTodo";
import TodoItems from "./components/TodoItems";
import WelcomeMessage from "./components/WelcomeMessage";
import AuthForm from "./components/AuthForm";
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
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [itemsLoadAttempt, setItemsLoadAttempt] = useState(0);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState("");
  const [actionError, setActionError] = useState("");
  const [retryAction, setRetryAction] = useState(null);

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
    setUser(authenticatedUser);
  };

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      setTodoItems([]);
      setIsLoadingItems(false);
      setActionError("");
      setRetryAction(null);
      setUser(null);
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

  const totalTasks = todoItems.length;

  const completedTasks = useMemo(
    () => todoItems.filter((item) => item.status === "Completed").length,
    [todoItems],
  );

  const pendingTasks = totalTasks - completedTasks;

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
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <AppName />

        <div className="mb-6 flex items-center justify-end gap-3">
          <span className="text-sm text-slate-600">{user.name}</span>
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            onClick={handleLogout}
            type="button"
          >
            Sign out
          </button>
        </div>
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

        <section className="mb-8 grid grid-cols-3 gap-3 sm:gap-4">
          <StatCard title="Total" value={totalTasks} />

          <StatCard title="Done" value={completedTasks} />

          <StatCard title="Pending" value={pendingTasks} />
        </section>

        <AddTodo onNewItem={handleNewItem} />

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

          <TodoItems
            todoItems={todoItems}
            onDeleteClick={handleDeleteItem}
            onCompleteClick={handleMarkCompleted}
            onUpdateClick={handleUpdateItem}
          />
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
