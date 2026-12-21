import { useId } from "react";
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

interface ToolbarProps {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  search: string;
  onSearch: (search: string) => void;
}

export function Toolbar({ filter, onFilter, sort, onSort, search, onSearch }: ToolbarProps) {
  const sortId = useId();

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div role="group" aria-label="Filter tasks" className="flex w-full sm:w-auto">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => onFilter(value)}
            className="h-10 border-b-2 border-transparent px-3 text-sm text-ink-soft hover:text-pen aria-pressed:border-pen aria-pressed:font-semibold aria-pressed:text-pen"
          >
            {label}
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        className="h-10 w-32 min-w-0 flex-1 rounded border border-line bg-sheet px-2 text-base sm:text-sm"
      />
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={sortId} className="sr-only text-ink-soft sm:not-sr-only">
          Sort by
        </label>
        <select
          id={sortId}
          value={sort}
          onChange={(event) => onSort(event.target.value as Sort)}
          className="h-10 rounded border border-line bg-sheet px-2"
        >
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
