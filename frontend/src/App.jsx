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

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch((error) => setSessionError(error.message))
      .finally(() => setIsCheckingSession(false));
  }, []);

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
      .catch((error) => console.error(error));

    return () => {
      active = false;
    };
  }, [user]);

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      setTodoItems([]);
      setUser(null);
    } catch (error) {
      console.error(error);
      setLogoutError(error.message);
    }
  };

  const handleNewItem = async (task, date) => {
    try {
      const item = await addItemToServer(task, date);

      setTodoItems((prev) => [...prev, item]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await deleteItemFromServer(id);

      setTodoItems((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error(error);
    }
  };

  const handleMarkCompleted = async (id) => {
    try {
      const updatedItem = await markItemCompletedOnServer(id);

      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleUpdateItem = async (id, task, date) => {
    try {
      const updatedItem = await updateItemOnServer(id, task, date);

      setTodoItems((prev) =>
        prev.map((item) => (item.id === id ? updatedItem : item)),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const totalTasks = todoItems.length;

  const completedTasks = useMemo(
    () => todoItems.filter((item) => item.completed).length,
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
        Authentication service error: {sessionError}
      </main>
    );
  }

  if (!user) {
    return <AuthForm onAuthenticated={setUser} />;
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

        <section className="mb-8 grid grid-cols-3 gap-3 sm:gap-4">
          <StatCard title="Total" value={totalTasks} />

          <StatCard title="Done" value={completedTasks} />

          <StatCard title="Pending" value={pendingTasks} />
        </section>

        <AddTodo onNewItem={handleNewItem} />

        <div className="mt-8">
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
