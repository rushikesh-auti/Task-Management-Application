import { useState } from "react";
import { login, register } from "../services/authService";

function AuthForm({ onAuthenticated, notice = "" }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const result = isRegistering
        ? await register(name, email, password)
        : await login(email, password);
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = () => {
    setIsRegistering((current) => !current);
    setError("");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Personal task manager
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          {isRegistering ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-slate-600">
          {isRegistering
            ? "Sign up to keep your tasks private and organized."
            : "Sign in to continue to your tasks."}
        </p>
        {notice && (
          <p className="mt-4 text-sm text-emerald-700" role="status">
            {notice}
          </p>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          {isRegistering && (
            <label className="block text-sm font-medium text-slate-700">
              Name
              <input
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}

          <label className="block text-sm font-medium text-slate-700">
            Email
            <input
              autoComplete="email"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Password
            <input
              autoComplete={isRegistering ? "new-password" : "current-password"}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting
              ? "Please wait..."
              : isRegistering
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {isRegistering ? "Already have an account?" : "New here?"}{" "}
          <button
            className="font-semibold text-indigo-600 hover:text-indigo-700"
            onClick={switchMode}
            type="button"
          >
            {isRegistering ? "Sign in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}

export default AuthForm;
