import { CircleAlert } from "lucide-react";
import type { Task } from "../../../shared/types.ts";
import { addDays, formatDeadline, formatFullDay, today } from "../lib/dates.ts";
import { ViewHeader } from "./ViewHeader.tsx";

const URGENT_DAYS = 2;
const NO_DEADLINE = "9999-12-31";

interface Quadrant {
  heading: string;
  important: boolean;
  urgent: boolean;
  advice: string;
  empty: string;
  colours: string;
}

/** The more a square matters, the stronger its colour. On the blue one all text is white. */
const QUADRANTS: Quadrant[] = [
  {
    heading: "Urgent and important",
    important: true,
    urgent: true,
    advice: "Do these first.",
    empty: "Nothing to do right away.",
    colours: "bg-brand text-white [--color-danger:white] [--color-ink-soft:white] [--focus:white]",
  },
  {
    heading: "Important, not urgent",
    important: true,
    urgent: false,
    advice: "Plan when to do these.",
    empty: "Nothing to plan.",
    colours: "bg-accent-soft",
  },
  {
    heading: "Urgent, not important",
    important: false,
    urgent: true,
    advice: "Get these out of the way.",
    empty: "Nothing to get out of the way.",
    colours: "bg-fill",
  },
  {
    heading: "Neither",
    important: false,
    urgent: false,
    advice: "These can wait.",
    empty: "Nothing here.",
    colours: "inset-ring inset-ring-line",
  },
];

function isImportant(task: Task): boolean {
  return task.priority === "medium" || task.priority === "high";
}

function bySoonest(a: Task, b: Task): number {
  return (a.deadline ?? NO_DEADLINE).localeCompare(b.deadline ?? NO_DEADLINE);
}

/** On a wide screen the four squares fill the page and a busy one scrolls; on a phone each is as high as its tasks. */
export function MatrixView({ tasks }: { tasks: Task[] }) {
  const now = today();
  const urgentUntil = addDays(now, URGENT_DAYS);
  const isUrgent = (task: Task) => task.deadline !== null && task.deadline <= urgentUntil;
  const pending = tasks.filter((task) => task.status === "pending").toSorted(bySoonest);

  return (
    <section aria-label="Matrix" className="mx-auto flex w-full max-w-7xl animate-enter flex-col md:min-h-140 md:flex-1">
      <ViewHeader title="Matrix" note={`Urgent is due by ${formatFullDay(urgentUntil)}. Important has a medium or high priority.`} />
      <div className="mt-6 grid gap-3 md:min-h-0 md:flex-1 md:grid-cols-2 md:grid-rows-2">
        {QUADRANTS.map((quadrant) => (
          <Square
            key={quadrant.heading}
            quadrant={quadrant}
            now={now}
            tasks={pending.filter((task) => isImportant(task) === quadrant.important && isUrgent(task) === quadrant.urgent)}
          />
        ))}
      </div>
    </section>
  );
}

function Square({ quadrant, now, tasks }: { quadrant: Quadrant; now: string; tasks: Task[] }) {
  const { heading, advice, empty, colours } = quadrant;
  return (
    <section className={`@container flex min-h-0 min-w-0 flex-col rounded-2xl p-4 sm:p-5 ${colours}`}>
      <div className="flex items-baseline gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
        <span className="text-sm text-ink-soft tabular-nums">{tasks.length}</span>
      </div>
      <p className="text-[0.9375rem] text-ink-soft">{tasks.length === 0 ? empty : advice}</p>
      {tasks.length > 0 && (
        <ul
          aria-label={heading}
          tabIndex={0}
          className="mt-2 divide-y divide-current/15 scrollbar-thin scrollbar-thumb-current/50 scrollbar-track-transparent md:-mr-3 md:min-h-0 md:overflow-y-auto md:mask-b-from-[calc(100%-1.5rem)] md:pr-3 md:pb-6"
        >
          {tasks.map((task) => (
            <li key={task.id} className="py-2 last:pb-0 @sm:flex @sm:items-baseline @sm:justify-between @sm:gap-4">
              <p className="min-w-0 font-medium wrap-anywhere">{task.title}</p>
              {task.deadline && <Deadline date={task.deadline} overdue={task.deadline < now} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Deadline({ date, overdue }: { date: string; overdue: boolean }) {
  return (
    <p className={`shrink-0 text-sm ${overdue ? "font-medium text-danger" : "text-ink-soft"}`}>
      {overdue && <CircleAlert aria-hidden className="mr-1 inline size-3.5 align-[-0.125em]" />}
      {overdue && "Overdue: "}
      {formatDeadline(date)}
    </p>
  );
}
