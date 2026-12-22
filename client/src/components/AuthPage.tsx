import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import { PASSWORD_MIN_LENGTH, type Session } from "../../../shared/types.ts";
import { ApiRequestError, login, register } from "../lib/api.ts";
import { AppPicture } from "./AppPicture.tsx";
import { Logo } from "./Logo.tsx";

const MODES = {
  login: {
    title: "Log in",
    submit: "Log in",
    question: "New here?",
    switchTo: "Create an account",
    passwordAutoComplete: "current-password",
    send: login,
  },
  register: {
    title: "Create your account",
    submit: "Create account",
    question: "Already have an account?",
    switchTo: "Log in instead",
    passwordAutoComplete: "new-password",
    send: register,
  },
} as const;

const LABEL = "mb-1.5 block text-sm font-medium";

export function AuthPage({ onSession }: { onSession: (session: Session) => void }) {
  const [mode, setMode] = useState<keyof typeof MODES>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordShown, setPasswordShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { title, submit, question, switchTo, passwordAutoComplete, send } = MODES[mode];
  const PasswordIcon = passwordShown ? EyeOff : Eye;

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
    <div className="flex min-h-dvh flex-col md:grid md:h-dvh md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:grid-rows-1">
      <Welcome />
      <main className="flex-1 rounded-t-[1.25rem] bg-sheet px-5 pt-8 pb-8 md:my-2.5 md:mr-2.5 md:overflow-y-auto md:rounded-[1.25rem] md:px-10 md:pt-[max(3rem,21dvh)]">
        <div className="mx-auto max-w-sm">
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">{title}</h1>
          <form onSubmit={handleSubmit} className="mt-6">
            <label htmlFor="email" className={LABEL}>
              Email
            </label>
            <input
              id="email"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field"
            />

            <label htmlFor="password" className={`mt-4 ${LABEL}`}>
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={passwordShown ? "text" : "password"}
                name="password"
                autoComplete={passwordAutoComplete}
                required
                aria-describedby={mode === "register" ? "password-hint" : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field pr-13"
              />
              <button
                type="button"
                aria-label={passwordShown ? "Hide password" : "Show password"}
                onClick={() => setPasswordShown(!passwordShown)}
                className="button-icon absolute top-1/2 right-0.5 -translate-y-1/2 md:right-1.5"
              >
                <PasswordIcon aria-hidden className="size-5" />
              </button>
            </div>
            {mode === "register" && (
              <p id="password-hint" className="mt-1.5 text-sm text-ink-soft">
                At least {PASSWORD_MIN_LENGTH} characters.
              </p>
            )}

            {error && (
              <p role="alert" className="mt-4 flex gap-2.5 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
                <CircleAlert aria-hidden className="size-5" />
                {error}
              </p>
            )}

            <button type="submit" disabled={sending} className="button-primary mt-6 h-12 w-full text-base md:h-12">
              {sending && <LoaderCircle aria-hidden className="size-4.5 animate-spin" />}
              {submit}
            </button>
          </form>

          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 text-sm text-ink-soft">
            {question}
            <button type="button" onClick={switchMode} className="h-11 rounded-lg font-semibold text-accent underline-offset-4 hover:underline">
              {switchTo}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}

/** The blue side: what the app is, and what it looks like. A phone gets only the words. */
function Welcome() {
  return (
    <header className="relative overflow-hidden px-5 pt-5 pb-7 text-white md:flex md:flex-col md:px-10 md:py-[min(3.5rem,5dvh)] lg:px-14">
      <svg
        aria-hidden
        viewBox="7 9 19 15"
        fill="none"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute -right-1/4 -bottom-1/4 w-[120%] stroke-white/8 md:-right-1/3 md:bottom-[-8%] md:w-[150%]"
      >
        <path d="M9 16.5l5 5L23.5 11" />
      </svg>
      <p className="relative flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <Logo className="size-7 fill-white stroke-frame" />
        tudulist
      </p>
      <p className="relative mt-5 max-w-[21ch] text-2xl leading-[1.12] font-semibold tracking-tight text-balance md:mt-auto md:text-[clamp(1.75rem,min(3.4vw,6dvh),3rem)]">
        Your tasks in one list, and Tudor to tell you what to do next.
      </p>
      <AppPicture className="relative mt-[min(2.5rem,4dvh)] mb-auto max-w-md max-md:hidden" />
    </header>
  );
}

function describe(failure: unknown): string {
  return failure instanceof ApiRequestError
    ? failure.message
    : "Could not reach the server. Check your connection and try again.";
}
