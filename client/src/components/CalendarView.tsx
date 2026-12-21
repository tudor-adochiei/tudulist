import { useState } from "react";
import type { Task } from "../../../shared/types.ts";
import { addDays, today } from "../lib/dates.ts";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

const STEP =
  "grid size-10 place-items-center rounded-md text-2xl leading-none text-pen hover:bg-pen-soft";

export function CalendarView({ tasks }: { tasks: Task[] }) {
  const now = today();
  const [month, setMonth] = useState(firstOfMonth(now));

  return (
    <section aria-label="Calendar">
      <div className="flex items-center justify-between gap-2 px-2 py-2">
        <button
          type="button"
          aria-label="Previous month"
          className={STEP}
          onClick={() => setMonth(firstOfMonth(addDays(month, -1)))}
        >
          ‹
        </button>
        <h2 aria-live="polite" className="font-hand text-xl font-bold">
          {monthFormat.format(localDate(month))}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          className={STEP}
          onClick={() => setMonth(nextMonth(month))}
        >
          ›
        </button>
      </div>
      <table className="w-full table-fixed">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" className="py-1 text-xs font-medium text-ink-soft">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(month).map((week) => (
            <tr key={week[0]}>
              {week.map((day) => (
                <DayCell
                  key={day}
                  day={day}
                  now={now}
                  outside={firstOfMonth(day) !== month}
                  tasks={tasks.filter((task) => task.deadline === day)}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface DayCellProps {
  day: string;
  now: string;
  outside: boolean;
  tasks: Task[];
}

function DayCell({ day, now, outside, tasks }: DayCellProps) {
  const isToday = day === now;
  return (
    <td
      className={`h-16 overflow-hidden border-t border-l border-line p-0.5 align-top first:border-l-0 sm:h-24 sm:p-1 ${outside ? "bg-paper" : ""}`}
    >
      <span
        aria-current={isToday ? "date" : undefined}
        className={`grid size-6 place-items-center rounded-full text-xs ${isToday ? "bg-pen font-bold text-sheet" : outside ? "text-ink-soft" : ""}`}
      >
        {Number(day.slice(8))}
      </span>
      {tasks.length > 0 && (
        <ul>
          {tasks.map((task) => (
            <li
              key={task.id}
              title={task.title}
              className={`truncate text-[11px] leading-4 sm:text-xs ${taskStyle(task, day < now)}`}
            >
              {task.title}
            </li>
          ))}
        </ul>
      )}
    </td>
  );
}

function taskStyle(task: Task, past: boolean): string {
  if (task.status === "completed") return "text-ink-soft line-through";
  return past ? "font-medium text-teacher" : "text-ink";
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
