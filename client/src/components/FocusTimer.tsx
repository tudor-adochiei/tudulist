import { useEffect, useState } from "react";

const MINUTE = 60_000;
const DURATIONS = { focus: 25 * MINUTE, break: 5 * MINUTE };
const LABELS = { focus: "Focus", break: "Break" };

interface Timer {
  phase: keyof typeof DURATIONS;
  /** Milliseconds left at the last tick. */
  remaining: number;
  /** When the phase ends, or null while the timer waits for Start. */
  endsAt: number | null;
  rounds: number;
  message: string;
}

const FIRST_ROUND: Timer = {
  phase: "focus",
  remaining: DURATIONS.focus,
  endsAt: null,
  rounds: 0,
  message: "",
};

function start(timer: Timer, now: number): Timer {
  return { ...timer, endsAt: now + timer.remaining, message: "" };
}

function pause(timer: Timer, now: number): Timer {
  return { ...tick(timer, now), endsAt: null };
}

function reset({ rounds }: Timer): Timer {
  return { ...FIRST_ROUND, rounds };
}

function tick(timer: Timer, now: number): Timer {
  if (timer.endsAt === null) return timer;
  const remaining = timer.endsAt - now;
  return remaining > 0 ? { ...timer, remaining } : nextPhase(timer);
}

function nextPhase({ phase, rounds }: Timer): Timer {
  return phase === "focus"
    ? { phase: "break", remaining: DURATIONS.break, endsAt: null, rounds: rounds + 1, message: "Time for a break" }
    : { phase: "focus", remaining: DURATIONS.focus, endsAt: null, rounds, message: "Back to work" };
}

function formatClock(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

export function FocusTimer() {
  const [timer, setTimer] = useState(FIRST_ROUND);
  const running = timer.endsAt !== null;

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setTimer((current) => tick(current, now));
    }, 250);
    return () => clearInterval(interval);
  }, [running]);

  function toggle() {
    const now = Date.now();
    setTimer((current) => (current.endsAt === null ? start(current, now) : pause(current, now)));
  }

  return (
    <section
      aria-label="Focus timer"
      className="flex items-center gap-3 rounded-md border border-line bg-sheet px-3 py-2"
    >
      <p role="timer" className="min-w-18 font-hand text-2xl font-bold tabular-nums">
        {formatClock(timer.remaining)}
      </p>
      <div className="min-w-0 flex-1 text-sm leading-tight">
        {!timer.message && <p className="font-medium">{LABELS[timer.phase]}</p>}
        <p role="status" className="font-medium">
          {timer.message}
        </p>
        <p className="text-ink-soft">Rounds: {timer.rounds}</p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={toggle}
          className="min-h-11 min-w-16 rounded-md bg-pen px-3 text-sm font-medium text-sheet hover:bg-ink"
        >
          {running ? "Pause" : "Start"}
        </button>
        <button
          type="button"
          onClick={() => setTimer(reset)}
          className="min-h-11 rounded-md border border-pen px-3 text-sm font-medium text-pen hover:bg-pen-soft"
        >
          Reset
        </button>
      </div>
    </section>
  );
}
