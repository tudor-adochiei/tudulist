import { useState, type SyntheticEvent } from "react";
import { PASSWORD_MIN_LENGTH, type Session } from "../../../shared/types.ts";
import { ApiRequestError, login, register } from "../lib/api.ts";

const MODES = {
  login: {
    submit: "Log in",
    switchTo: "New here?",
    passwordAutoComplete: "current-password",
    send: login,
  },
  register: {
    submit: "Create account",
    switchTo: "I have an account",
    passwordAutoComplete: "new-password",
    send: register,
  },
} as const;

const FIELD =
  "min-h-11 w-full border-b border-ink-soft bg-transparent px-1 text-base text-ink focus-visible:border-pen";

export function AuthPage({ onSession }: { onSession: (session: Session) => void }) {
  const [mode, setMode] = useState<keyof typeof MODES>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { submit, switchTo, passwordAutoComplete, send } = MODES[mode];

  function switchMode() {
    setMode(mode === "login" ? "register" : "login");
    setError(null);
  }

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (mode === "register" && password.length < PASSWORD_MIN_LENGTH) {
      setError(`The password needs at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    setError(null);
    setSending(true);
    try {
      onSession(await send(email.trim(), password));
    } catch (failure) {
      setError(describe(failure));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-pen bg-sheet p-1.5 shadow-lg">
        <div className="rounded-xl border border-line px-5 py-7 sm:px-8">
          <h1 className="text-center font-hand text-4xl font-bold text-pen">tudulist</h1>
          <p className="mt-2 border-b border-line pb-4 text-center text-ink-soft">
            Your tasks in one list, and Tudor to tell you what to do next.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <label className="block text-sm font-medium text-ink-soft">
              Email
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={FIELD}
              />
            </label>
            <div>
              <label className="block text-sm font-medium text-ink-soft">
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={passwordAutoComplete}
                  required
                  aria-describedby={mode === "register" ? "password-hint" : undefined}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={FIELD}
                />
              </label>
              {mode === "register" && (
                <p id="password-hint" className="mt-1.5 text-sm text-ink-soft">
                  At least {PASSWORD_MIN_LENGTH} characters.
                </p>
              )}
            </div>

            {error && (
              <p role="alert" className="rounded-md bg-pen-soft px-3 py-2 text-sm font-medium text-ink">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={sending}
              className="min-h-11 w-full rounded-lg bg-pen px-4 font-semibold text-sheet hover:bg-ink disabled:cursor-wait disabled:opacity-60"
            >
              {submit}
            </button>
          </form>

          <button
            type="button"
            onClick={switchMode}
            className="mx-auto mt-3 block min-h-11 px-3 text-sm font-medium text-pen underline underline-offset-4"
          >
            {switchTo}
          </button>
        </div>
      </div>
    </main>
  );
}

function describe(failure: unknown): string {
  return failure instanceof ApiRequestError
    ? failure.message
    : "Could not reach the server. Check your connection and try again.";
}
