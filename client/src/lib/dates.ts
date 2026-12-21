const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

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

/** For example "Tue, 22 Dec". */
export function formatDeadline(date: string): string {
  const day = parseLocalDate(date);
  return `${weekdayFormat.format(day)}, ${dayFormat.format(day)}`;
}
