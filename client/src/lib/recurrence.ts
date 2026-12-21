import type { Recurrence, Task } from "../../../shared/types.ts";
import { addDays } from "./dates.ts";

const INTERVAL_DAYS: Record<Exclude<Recurrence, "none">, number> = { daily: 1, weekly: 7 };

/** The first occurrence after today; a task without a deadline repeats from today. */
export function nextDeadline(task: Task, today: string): string {
  if (task.recurrence === "none") throw new Error(`"${task.title}" does not repeat.`);
  const interval = INTERVAL_DAYS[task.recurrence];
  let next = addDays(task.deadline ?? today, interval);
  while (next <= today) next = addDays(next, interval);
  return next;
}
