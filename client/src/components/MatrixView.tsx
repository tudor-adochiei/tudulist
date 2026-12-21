import type { Task } from "../../../shared/types.ts";
import { addDays, formatDeadline, today } from "../lib/dates.ts";

const URGENT_DAYS = 2;

const QUADRANTS = [
  { heading: "Urgent and important", important: true, urgent: true, empty: "Nothing to do right away." },
  { heading: "Important, not urgent", important: true, urgent: false, empty: "Nothing to plan." },
  { heading: "Urgent, not important", important: false, urgent: true, empty: "Nothing to get out of the way." },
  { heading: "Neither", important: false, urgent: false, empty: "Nothing here." },
];

function isImportant(task: Task): boolean {
  return task.priority === "medium" || task.priority === "high";
}

export function MatrixView({ tasks }: { tasks: Task[] }) {
  const now = today();
  const urgentUntil = addDays(now, URGENT_DAYS);
  const isUrgent = (task: Task) => task.deadline !== null && task.deadline <= urgentUntil;
  const pending = tasks.filter((task) => task.status === "pending");

  // The left padding keeps the text right of the sheet's red margin line.
  return (
    <section aria-label="Matrix" className="pl-12">
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {QUADRANTS.map(({ heading, important, urgent, empty }) => {
          const matching = pending.filter((task) => isImportant(task) === important && isUrgent(task) === urgent);
          return (
            <section key={heading} className="min-w-0 bg-sheet px-3 pt-3 pb-4 sm:min-h-40">
              <h2 className="font-hand text-lg font-semibold text-pen">{heading}</h2>
              {matching.length === 0 ? (
                <p className="pt-1 text-sm text-ink-soft">{empty}</p>
              ) : (
                <ul>
                  {matching.map((task) => {
                    const overdue = task.deadline !== null && task.deadline < now;
                    return (
                      <li key={task.id} className="py-1.5">
                        <p className="break-words">{task.title}</p>
                        {task.deadline && (
                          <p className={`text-xs ${overdue ? "font-semibold text-teacher" : "text-ink-soft"}`}>
                            {overdue && "Overdue, "}
                            {formatDeadline(task.deadline)}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
