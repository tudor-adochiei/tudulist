import type { Task } from "../../../shared/types.ts";

/**
 * The position that puts a task between two neighbours; a missing one means the end of the list.
 * It is a random place around the middle, because two devices that choose at the same time must not choose the same.
 */
export function positionBetween(before: Task | undefined, after: Task | undefined): number {
  const start = before?.position ?? (after ? after.position - 2 : 0);
  const end = after?.position ?? start + 2;
  return start + (end - start) * (0.25 + Math.random() / 2);
}
