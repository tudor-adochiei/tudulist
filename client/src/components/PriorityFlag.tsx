import { Flag } from "lucide-react";
import type { Priority } from "../../../shared/types.ts";
import { PRIORITY_STYLES } from "../lib/priorities.ts";

export function PriorityFlag({ priority }: { priority: Priority }) {
  if (priority === "none") return null;
  const { label, flag } = PRIORITY_STYLES[priority];
  return (
    <span className={`flex items-center gap-1 font-medium ${flag}`}>
      <Flag aria-hidden className="size-3.5 fill-current" />
      {label}
    </span>
  );
}
