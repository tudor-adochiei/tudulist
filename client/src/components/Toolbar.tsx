import { ArrowUpDown, ChevronDown, Search } from "lucide-react";
import type { Status } from "../../../shared/types.ts";

export type Filter = "all" | Status;
export type Sort = "position" | "createdAt" | "deadline" | "priority";

const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["pending", "Pending"],
  ["completed", "Completed"],
];

const SORTS: [Sort, string][] = [
  ["position", "My order"],
  ["createdAt", "Creation date"],
  ["deadline", "Deadline"],
  ["priority", "Priority"],
];

const ICON = "pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-ink-soft";

interface ToolbarProps {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  search: string;
  onSearch: (search: string) => void;
}

export function Toolbar({ filter, onFilter, sort, onSort, search, onSearch }: ToolbarProps) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Filter tasks" className="flex w-full rounded-full bg-fill p-1 sm:w-auto">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => onFilter(value)}
            className="h-9 flex-1 rounded-full px-3.5 text-sm font-medium text-ink-soft transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink aria-pressed:shadow-xs md:h-7"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="relative min-w-32 flex-1 sm:ml-auto sm:max-w-52">
        <Search aria-hidden className={`${ICON} left-3`} />
        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          className="chip w-full text-ink"
        />
      </div>
      <div className="relative">
        <ArrowUpDown aria-hidden className={`${ICON} left-3`} />
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(event) => onSort(event.target.value as Sort)}
          className="chip field-sizing-content items-center pr-8"
        >
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className={`${ICON} right-2.5`} />
      </div>
    </div>
  );
}
