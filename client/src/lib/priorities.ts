import type { Priority } from "../../../shared/types.ts";

/** The colour of the flag, and of the tick box while the task is pending. */
export const PRIORITY_STYLES: Record<Priority, { label: string; flag: string; box: string }> = {
  none: { label: "", flag: "", box: "" },
  low: { label: "Low", flag: "text-accent", box: "" },
  medium: { label: "Medium", flag: "text-medium", box: "not-checked:border-medium" },
  high: { label: "High", flag: "text-high", box: "not-checked:border-high" },
};
