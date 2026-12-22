import { CalendarDays, Grid2x2, ListChecks, Timer, type LucideIcon } from "lucide-react";
import type { Ref } from "react";
import { addressOf, VIEWS, type View } from "../hooks/useView.ts";
import { TudorFace } from "./Logo.tsx";

const ICONS: Record<View, LucideIcon> = { List: ListChecks, Calendar: CalendarDays, Matrix: Grid2x2, Focus: Timer };

const ITEM =
  "flex items-center font-medium transition-colors max-md:h-13 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:rounded-full max-md:text-xs max-md:text-ink-soft md:h-10 md:gap-3 md:rounded-xl md:px-3 md:text-[0.9375rem] md:text-frame-soft md:hover:bg-white/10 md:hover:text-white";
const CHOSEN = "max-md:bg-accent-soft max-md:text-accent md:bg-white/15 md:text-white";

interface NavigationProps {
  view: View;
  tudorOpen: boolean;
  tudorButton: Ref<HTMLButtonElement>;
  onTudor: () => void;
}

/** A bar at the bottom of a phone, where the thumb is; the side of the frame on a larger screen. */
export function Navigation({ view, tudorOpen, tudorButton, onTudor }: NavigationProps) {
  return (
    <nav
      aria-label="Views"
      className="max-md:pointer-events-none max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:bg-linear-to-t max-md:from-sheet max-md:from-40% max-md:px-3 max-md:pt-10 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] md:[--focus:white]"
    >
      <div className="flex max-md:pointer-events-auto max-md:rounded-full max-md:border max-md:border-line max-md:bg-raised max-md:p-1 max-md:shadow-raised md:flex-col md:gap-0.5">
        {VIEWS.map((name) => {
          const Icon = ICONS[name];
          return (
            <a
              key={name}
              href={addressOf(name)}
              aria-current={view === name ? "page" : undefined}
              className={`${ITEM} ${view === name ? CHOSEN : ""}`}
            >
              <Icon aria-hidden className="size-5" />
              {name}
            </a>
          );
        })}
        <button
          ref={tudorButton}
          type="button"
          aria-expanded={tudorOpen}
          onClick={onTudor}
          className={`${ITEM} ${tudorOpen ? CHOSEN : ""}`}
        >
          <TudorFace className="size-5 fill-brand stroke-white md:fill-white md:stroke-frame" />
          <span>
            <span className="max-md:hidden">Ask </span>Tudor
          </span>
        </button>
      </div>
    </nav>
  );
}
