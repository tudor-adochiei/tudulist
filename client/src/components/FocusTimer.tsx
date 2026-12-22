import { Coffee, Pause, Play, RotateCcw, Timer as TimerIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "./Logo.tsx";
import { Ring } from "./Ring.tsx";
import { ViewHeader } from "./ViewHeader.tsx";

const MINUTE = 60_000;
const PHASES = {
  focus: { label: "Focus", minutes: 25, Icon: TimerIcon },
  break: { label: "Break", minutes: 5, Icon: Coffee },
};
type Phase = keyof typeof PHASES;

interface Timer {
  phase: Phase;
  /** Milliseconds left at the last tick. */
  remaining: number;
  /** When the phase ends, or null while the timer waits for Start. */
  endsAt: number | null;
  rounds: number;
  message: string;
}

function duration(phase: Phase): number {
  return PHASES[phase].minutes * MINUTE;
}

/** The start of a phase, waiting for Start. */
function phaseStart(phase: Phase, rounds: number, message: string): Timer {
  return { phase, remaining: duration(phase), endsAt: null, rounds, message };
}

function start(timer: Timer, now: number): Timer {
  return { ...timer, endsAt: now + timer.remaining, message: "" };
}

function pause(timer: Timer, now: number): Timer {
  return { ...tick(timer, now), endsAt: null };
}

function reset({ rounds }: Timer): Timer {
  return phaseStart("focus", rounds, "");
}

function tick(timer: Timer, now: number): Timer {
  if (timer.endsAt === null) return timer;
  const remaining = timer.endsAt - now;
  return remaining > 0 ? { ...timer, remaining } : nextPhase(timer);
}

function nextPhase({ phase, rounds }: Timer): Timer {
  return phase === "focus" ? phaseStart("break", rounds + 1, "Time for a break") : phaseStart("focus", rounds, "Back to work");
}

/** Running, paused on the way, or with something to say. */
function inUse({ phase, remaining, endsAt, message }: Timer): boolean {
  return endsAt !== null || remaining < duration(phase) || message !== "";
}

function formatClock(seconds: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

interface FocusTimerProps {
  /** The Focus screen is open. On the other screens, a timer in use shrinks to a pill. */
  full: boolean;
  onOpen: () => void;
}

export function FocusTimer({ full, onOpen }: FocusTimerProps) {
  const [timer, setTimer] = useState(() => phaseStart("focus", 0, ""));
  const running = timer.endsAt !== null;
  const seconds = Math.ceil(timer.remaining / 1000);
  const { label, minutes, Icon: PhaseIcon } = PHASES[timer.phase];
  const ToggleIcon = running ? Pause : Play;
  const toggleLabel = running ? "Pause" : "Start";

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

  if (full) {
    return (
      <section aria-label="Focus timer" className="mx-auto flex w-full max-w-3xl animate-enter flex-col max-md:min-h-[calc(100dvh-13rem)] md:flex-1">
        <ViewHeader title="Focus" note="25 minutes of work, then a 5 minute break" />
        <div className="flex flex-1 flex-col items-center justify-center gap-8 pt-6">
          <div className="@container relative grid aspect-square w-full max-w-[clamp(15rem,100dvh-24rem,28rem)] grid-rows-[1fr_auto_1fr] justify-items-center">
            {timer.phase === "break" && <div className="absolute inset-[8%] rounded-full bg-accent-soft" />}
            {/* One piece for each minute. It empties clockwise, like a clock. */}
            <Ring share={seconds / (minutes * 60)} thickness={5} pieces={minutes} className="absolute inset-0 size-full -scale-y-100" />
            <p role="status" className={`relative flex items-center gap-2 self-end text-lg ${timer.message ? "font-semibold text-accent" : "font-medium text-ink-soft"}`}>
              <PhaseIcon aria-hidden className="size-5" />
              {timer.message || label}
            </p>
            <p role="timer" className="relative text-[27cqw] leading-[1.15] font-semibold tracking-tighter tabular-nums">
              {formatClock(seconds)}
            </p>
            <div className="relative flex w-3/5 flex-col items-center gap-2 text-ink-soft">
              <p>
                {timer.rounds} {timer.rounds === 1 ? "round" : "rounds"} done
              </p>
              <div className="flex w-full items-center justify-center gap-1">
                {Array.from({ length: timer.rounds }, (_, round) => (
                  <Logo key={round} className="max-w-5 min-w-0 flex-1 animate-enter fill-brand stroke-white" />
                ))}
              </div>
            </div>
          </div>
          <div className="grid w-full max-w-80 grid-cols-2 gap-3">
            <button type="button" onClick={toggle} className="button-primary h-14 rounded-2xl text-base">
              <ToggleIcon aria-hidden className="size-5 fill-current" />
              {toggleLabel}
            </button>
            <button type="button" onClick={() => setTimer(reset)} className="button-quiet h-14 rounded-2xl bg-fill text-base text-ink hover:bg-line">
              <RotateCcw aria-hidden className="size-5" />
              Reset
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!inUse(timer)) return null;
  // From md up it sticks inside <main>, whose top padding counts too: -top-6 leaves the same gap as top-3 on a phone.
  return (
    <section
      aria-label="Focus timer"
      className={`sticky top-3 z-10 mx-auto mb-4 flex w-fit animate-enter items-center rounded-full p-0.5 text-sm font-semibold shadow-raised [--focus:currentColor] md:-top-6 md:p-1 ${timer.message ? "bg-brand text-white" : "bg-ink text-sheet"}`}
    >
      <button type="button" onClick={onOpen} className="flex h-11 items-center gap-2 rounded-full px-3.5 hover:bg-current/15 md:h-8 md:px-3">
        <PhaseIcon aria-hidden className="size-4.5" />
        <span className="sr-only">Open the timer,</span>
        <span className="tabular-nums">{formatClock(seconds)}</span>
      </button>
      <span role="status">{timer.message}</span>
      <button type="button" aria-label={toggleLabel} onClick={toggle} className="grid size-11 place-items-center rounded-full hover:bg-current/15 md:size-8">
        <ToggleIcon aria-hidden className="size-4 fill-current" />
      </button>
    </section>
  );
}
