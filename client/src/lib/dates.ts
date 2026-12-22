const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dayOfYearFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const fullDayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Midnight in the user's own time zone; `new Date(date)` would read it as UTC. */
function parseLocalDate(date: string): Date {
  return new Date(`${date}T00:00:00`);
}

export function today(): string {
  return toDateString(new Date());
}

export function addDays(date: string, days: number): string {
  const result = parseLocalDate(date);
  result.setDate(result.getDate() + days);
  return toDateString(result);
}

/** For example "Tuesday 22 December". */
export function formatFullDay(date: string): string {
  return fullDayFormat.format(parseLocalDate(date));
}

/** "Today", "Tomorrow", or for example "Tue, 22 Dec". Another year is named. */
export function formatDeadline(date: string): string {
  if (date === today()) return "Today";
  if (date === addDays(today(), 1)) return "Tomorrow";
  const day = parseLocalDate(date);
  const sameYear = date.slice(0, 4) === today().slice(0, 4);
  return `${weekdayFormat.format(day)}, ${(sameYear ? dayFormat : dayOfYearFormat).format(day)}`;
}
