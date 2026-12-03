import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser, registerUser } from "../services/api";
import { useStudioStore } from "../store/studio";

export function Auth() {
  const navigate = useNavigate();
  const { setUser } = useStudioStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await loginUser({ email, password })
          : await registerUser({ email, password, name: name || undefined });
      setUser(res.user);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12 bg-white text-[#111111]">
      <div className="w-full max-w-sm rounded border border-[#e4e4e7] bg-[#fafafa] p-6">
        <h1 className="text-lg font-semibold">
          {mode === "login" ? "Sign in to LiveMorph" : "Create Account"}
        </h1>
        <p className="mt-1 text-xs text-[#52525b]">
          Required to request metered Live AI sessions and enforce per-user budgets.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
          {mode === "register" && (
            <div>
              <label htmlFor="auth-name" className="block text-[11px] text-[#52525b] mb-1">
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded border border-[#e4e4e7] bg-white px-3 py-2 text-xs outline-none focus:border-[#2563eb]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-[11px] text-[#52525b] mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="creator@example.com"
              className="w-full rounded border border-[#e4e4e7] bg-white px-3 py-2 text-xs outline-none focus:border-[#2563eb]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-[11px] text-[#52525b] mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded border border-[#e4e4e7] bg-white px-3 py-2 text-xs outline-none focus:border-[#2563eb]"
            />
          </div>

          {error && (
            <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded bg-[#2563eb] py-2 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
          >
            {loading ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-[#52525b]">
          {mode === "login" ? (
            <>
              No account yet?{" "}
              <button
                type="button"
                onClick={() => setMode("register")}
                className="text-[#2563eb] hover:underline"
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setMode("login")}
                className="text-[#2563eb] hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
