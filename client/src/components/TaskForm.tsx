import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TaskDraft, TaskFields as Fields } from "../../../shared/types.ts";
import { TaskFields } from "./TaskFields.tsx";

const EMPTY: Fields = {
  title: "",
  notes: "",
  category: "Personal",
  priority: "none",
  tags: [],
  deadline: null,
  recurrence: "none",
};
const LABELS = {
  title: "Task",
  notes: "Notes",
  category: "Category",
  priority: "Priority",
  tags: "Tags",
  deadline: "Deadline",
  recurrence: "Repeats",
};

/** One line until it is needed. It stays open after a task is added, ready for the next one. */
export function TaskForm({ onAdd }: { onAdd: (draft: TaskDraft) => void }) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(0);
  const opener = useRef<HTMLButtonElement>(null);

  function add(fields: Fields) {
    onAdd({ ...fields, status: "pending", subtasks: [] });
    setAdded(added + 1);
  }

  function close() {
    flushSync(() => setOpen(false));
    opener.current?.focus();
  }

  if (!open) {
    return (
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="group mt-6 flex h-14 w-full items-center gap-3 rounded-2xl border border-line px-3 text-left text-ink-soft transition-colors hover:border-accent hover:text-ink"
      >
        <span className="grid size-8 place-items-center rounded-[0.625rem] bg-brand text-white transition-colors group-hover:bg-brand-strong">
          <Plus aria-hidden className="size-5" />
        </span>
        Add a task
      </button>
    );
  }
  return (
    <div className="mt-6 animate-enter rounded-2xl border border-accent p-4 shadow-raised">
      <TaskFields
        key={added}
        initial={EMPTY}
        labels={LABELS}
        submitLabel="Add task"
        onSubmit={add}
        onCancel={close}
      />
    </div>
  );
}
