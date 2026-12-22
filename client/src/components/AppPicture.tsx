import { CalendarDays, Flag } from "lucide-react";
import type { Category } from "../../../shared/types.ts";
import { CATEGORY_COLOURS } from "../lib/categories.ts";
import { Tudor } from "./Tudor.tsx";

interface PictureTask {
  title: string;
  category: Category;
  /** When its tick draws itself. A task without one is still open. */
  ticked?: string;
}

const TASKS: PictureTask[] = [
  { title: "Buy a present for Ioana", category: "Shopping", ticked: "delay-300" },
  { title: "Send the project", category: "Work", ticked: "delay-550" },
  { title: "Study for the maths test", category: "Personal" },
];

/** What the app looks like in use, for people who have not logged in yet. */
export function AppPicture({ className }: { className: string }) {
  return (
    <div aria-hidden className={className}>
      <div className="rounded-[1.25rem] bg-sheet px-5 pt-4 pb-10 text-ink shadow-raised motion-safe:animate-enter">
        <p className="flex items-baseline gap-2 font-semibold">
          Due today <span className="text-sm font-normal text-ink-soft">{TASKS.length}</span>
        </p>
        {TASKS.map((task) => (
          <PictureRow key={task.title} {...task} />
        ))}
      </div>
      <div className="-mt-7 -mr-[18%] ml-[6%] flex items-end">
        <p className="relative mb-5 min-w-0 flex-1 rounded-2xl bg-ink p-4 text-[0.9375rem] leading-snug text-sheet shadow-raised after:absolute after:-right-1.5 after:bottom-5 after:size-4 after:rotate-45 after:rounded-tr-sm after:bg-ink motion-safe:animate-enter motion-safe:[animation-delay:800ms] motion-safe:[animation-fill-mode:both]">
          Two down. Now study for the maths test: it is due today and has high priority.
        </p>
        <Tudor mood="hello" className="-mt-32 h-52 shrink-0 lg:-mt-52 lg:h-72" />
      </div>
    </div>
  );
}

function PictureRow({ title, category, ticked }: PictureTask) {
  return (
    <div className="flex gap-3 border-b border-line py-3 last:border-b-0">
      <span
        className={`mt-px grid size-5.5 shrink-0 place-items-center rounded-[0.4375rem] border-[1.5px] transition-colors duration-200 ${ticked ? `border-brand bg-brand starting:border-edge starting:bg-transparent ${ticked}` : "border-high"}`}
      >
        {ticked && (
          <svg viewBox="0 0 14 14" className="size-3.5 stroke-white" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M2.5 7.5l3 3 6-6.5"
              pathLength="1"
              strokeDasharray="1"
              className={`transition-[stroke-dashoffset] duration-300 [stroke-dashoffset:0] starting:[stroke-dashoffset:1] ${ticked}`}
            />
          </svg>
        )}
      </span>
      <div className="min-w-0">
        <p
          className={`font-medium ${ticked ? `text-ink-soft line-through decoration-1 transition-colors duration-300 starting:text-ink starting:decoration-transparent ${ticked}` : ""}`}
        >
          {title}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] leading-5 text-ink-soft">
          <span className={`rounded-full px-2 font-medium ${CATEGORY_COLOURS[category]}`}>{category}</span>
          {!ticked && (
            <span className="flex items-center gap-1 font-medium text-high">
              <Flag className="size-3.5 fill-current" />
              High
            </span>
          )}
          <span className="flex items-center gap-1">
            <CalendarDays className="size-3.5" />
            Today
          </span>
        </p>
      </div>
    </div>
  );
}
