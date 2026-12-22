import { Check, ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { useState } from "react";
import type { Task } from "../../../shared/types.ts";
import { CATEGORY_COLOURS, CATEGORY_DOTS } from "../lib/categories.ts";
import { addDays, formatFullDay, today } from "../lib/dates.ts";
import { PriorityFlag } from "./PriorityFlag.tsx";
import { TudorFace } from "./TudorFace.tsx";
import { ViewHeader } from "./ViewHeader.tsx";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** What fits under the number in the lowest row, the "more" line included. */
const LINES_PER_DAY = 3;
const AGENDA_HEADING_ID = "chosen-day";
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

export function CalendarView({ tasks }: { tasks: Task[] }) {
  const now = today();
  const [chosen, setChosen] = useState(now);
  const month = firstOfMonth(chosen);

  /** Opens a month on today, or on its first day. */
  function openMonth(next: string) {
    setChosen(next === firstOfMonth(now) ? now : next);
  }

  return (
    <section aria-label="Calendar" className="mx-auto flex w-full max-w-7xl animate-enter flex-col md:flex-1">
      <ViewHeader title={monthFormat.format(localDate(month))} note="What is due, day by day">
        <div className="flex items-center justify-between rounded-xl border border-line max-sm:w-full">
          <button type="button" aria-label="Previous month" className="button-icon" onClick={() => openMonth(firstOfMonth(addDays(month, -1)))}>
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button type="button" className="button-quiet md:h-9" onClick={() => setChosen(now)}>
            Today
          </button>
          <button type="button" aria-label="Next month" className="button-icon" onClick={() => openMonth(nextMonth(month))}>
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
      </ViewHeader>

      <div className="mt-5 grid flex-1 gap-x-6 @max-4xl:content-start @4xl:grid-cols-[minmax(0,1fr)_17rem]">
        <table className="w-full table-fixed border-collapse border-b border-line @4xl:h-full">
          <thead>
            <tr>
              {WEEKDAYS.map((weekday) => (
                <th key={weekday} scope="col" className="pb-2 text-[0.8125rem] font-medium text-ink-soft @lg:pl-2.5 @lg:text-left">
                  {weekday}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeksOf(month).map((week) => (
              <tr key={week[0]}>
                {week.map((day) => (
                  <td key={day} className="relative h-13 border-t border-line p-0 nth-[n+6]:bg-fill/50 @lg:h-23">
                    <Day
                      day={day}
                      now={now}
                      outside={firstOfMonth(day) !== month}
                      chosen={day === chosen}
                      onChoose={() => setChosen(day)}
                      tasks={dueOn(tasks, day)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <Agenda day={chosen} now={now} tasks={dueOn(tasks, chosen)} />
      </div>
    </section>
  );
}

interface DayProps {
  day: string;
  now: string;
  outside: boolean;
  chosen: boolean;
  onChoose: () => void;
  tasks: Task[];
}

/** Titles where there is room for them, dots on a phone. The only task of a day may take two lines. */
function Day({ day, now, outside, chosen, onChoose, tasks }: DayProps) {
  const isToday = day === now;
  const titleLines = tasks.length === 1 ? "line-clamp-2 wrap-anywhere" : "truncate";
  const shown = tasks.length > LINES_PER_DAY ? tasks.slice(0, LINES_PER_DAY - 1) : tasks;
  const more = tasks.length - shown.length;
  return (
    <button
      type="button"
      aria-current={isToday ? "date" : undefined}
      aria-pressed={chosen}
      onClick={onChoose}
      className="absolute inset-0 flex flex-col gap-0.5 rounded-lg p-1 text-left text-xs leading-4.5 transition-colors hover:bg-fill focus-visible:z-1 aria-pressed:inset-ring-2 aria-pressed:inset-ring-accent @max-lg:items-center @max-lg:justify-center"
    >
      <span className="sr-only">
        {formatFullDay(day)}, {countOf(tasks, now)}
      </span>
      <span aria-hidden className="flex items-center justify-between text-sm leading-6 tabular-nums">
        <span
          className={`rounded-md px-1.5 ${isToday ? "min-w-6 bg-brand text-center font-semibold text-white" : outside ? "text-ink-soft" : "font-medium"}`}
        >
          {Number(day.slice(8))}
        </span>
        {tasks.some((task) => isOverdue(task, now)) && <CircleAlert className="mr-1.5 size-3.5 text-danger @max-lg:hidden" />}
      </span>
      <span aria-hidden className="flex h-3 items-center gap-1 text-[0.6875rem] font-medium text-ink-soft @lg:hidden">
        {shown.map((task) => (
          <span key={task.id} className={`size-1.75 ${dotStyle(task, now)}`} />
        ))}
        {more > 0 && `+${more}`}
      </span>
      {shown.map((task) => (
        <span key={task.id} className={`rounded-md px-1.5 font-medium @max-lg:hidden ${titleLines} ${labelStyle(task, now)}`}>
          {task.title}
        </span>
      ))}
      {more > 0 && <span className="px-1.5 text-ink-soft @max-lg:hidden">{more} more</span>}
    </button>
  );
}

/** The chosen day. Beside the month it scrolls by itself, so a busy day never changes the height of the weeks. */
function Agenda({ day, now, tasks }: { day: string; now: string; tasks: Task[] }) {
  return (
    <section
      aria-labelledby={AGENDA_HEADING_ID}
      tabIndex={0}
      className="border-line scrollbar-thin scrollbar-thumb-current/50 scrollbar-track-transparent @max-4xl:pt-5 @4xl:-mr-3 @4xl:overflow-y-auto @4xl:border-l @4xl:pr-3 @4xl:pl-6 @4xl:contain-size"
    >
      <h2 id={AGENDA_HEADING_ID} className="text-lg font-semibold tracking-tight">
        {formatFullDay(day)}
      </h2>
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-ink-soft">
          <TudorFace className="size-14" />
          <p>A free day. Nothing is due.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-soft">{countOf(tasks, now)}</p>
          <ul className="mt-2 divide-y divide-line">
            {tasks.map((task) => (
              <AgendaItem key={task.id} task={task} overdue={isOverdue(task, now)} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function AgendaItem({ task, overdue }: { task: Task; overdue: boolean }) {
  const completed = task.status === "completed";
  return (
    <li className="py-3">
      <p className={`font-medium wrap-anywhere decoration-1 ${completed ? "text-ink-soft line-through" : ""}`}>{task.title}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] leading-5 font-medium">
        <span className={`rounded-full px-2 ${CATEGORY_COLOURS[task.category]}`}>{task.category}</span>
        <PriorityFlag priority={task.priority} />
        {overdue && (
          <span className="flex items-center gap-1 text-danger">
            <CircleAlert aria-hidden className="size-3.5" />
            Overdue
          </span>
        )}
        {completed && (
          <span className="flex items-center gap-1 text-ink-soft">
            <Check aria-hidden className="size-3.5" />
            Completed
          </span>
        )}
      </div>
      {task.notes && <p className="mt-1.5 line-clamp-2 text-sm wrap-anywhere text-ink-soft">{task.notes}</p>}
    </li>
  );
}

/** What is due on a day, with the completed tasks at the end. */
function dueOn(tasks: Task[], day: string): Task[] {
  return tasks.filter((task) => task.deadline === day).toSorted((a, b) => b.status.localeCompare(a.status));
}

function isOverdue(task: Task, now: string): boolean {
  return task.status === "pending" && task.deadline !== null && task.deadline < now;
}

/** For example "3 tasks, 1 overdue". */
function countOf(tasks: Task[], now: string): string {
  const overdue = tasks.filter((task) => isOverdue(task, now)).length;
  const count = `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`;
  return overdue > 0 ? `${count}, ${overdue} overdue` : count;
}

function labelStyle(task: Task, now: string): string {
  if (task.status === "completed") return "bg-fill text-ink-soft line-through";
  return isOverdue(task, now) ? "bg-danger-soft text-danger" : CATEGORY_COLOURS[task.category];
}

/** The shape says it too, not only the colour: a ring is completed, a diamond is overdue. */
function dotStyle(task: Task, now: string): string {
  if (task.status === "completed") return "rounded-full border-[1.5px] border-ink-soft";
  return isOverdue(task, now) ? "rotate-45 rounded-[1px] bg-danger" : `rounded-full ${CATEGORY_DOTS[task.category]}`;
}

function weeksOf(month: string): string[][] {
  const leadingDays = (localDate(month).getDay() + 6) % 7;
  const weeks: string[][] = [];
  for (let monday = addDays(month, -leadingDays); monday < nextMonth(month); monday = addDays(monday, 7)) {
    weeks.push(WEEKDAYS.map((_, index) => addDays(monday, index)));
  }
  return weeks;
}

function firstOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function nextMonth(month: string): string {
  return firstOfMonth(addDays(month, 31));
}

function localDate(day: string): Date {
  return new Date(`${day}T00:00:00`);
}
