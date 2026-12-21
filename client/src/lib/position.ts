import type { Task } from "../../../shared/types.ts";

/** The position that puts a task between two neighbours; a missing one means the end of the list. */
export function positionBetween(before: Task | undefined, after: Task | undefined): number {
  if (before && after) return (before.position + after.position) / 2;
  if (before) return before.position + 1;
  if (after) return after.position - 1;
  return 0;
}
