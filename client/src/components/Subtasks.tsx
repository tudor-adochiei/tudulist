import { X } from "lucide-react";
import type { Task } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";

interface SubtasksProps {
  task: Task;
  store: TaskStore;
  canEdit: boolean;
  /** The task's edit form is open. Only there can a subtask be deleted. */
  editing: boolean;
}

export function Subtasks({ task, store, canEdit, editing }: SubtasksProps) {
  if (task.subtasks.length === 0) return null;
  return (
    <ul className={editing ? "" : "mt-1.5"}>
      {task.subtasks.map((subtask) => (
        <li key={subtask.id} className="flex items-start text-[0.9375rem]">
          <label className={`flex min-h-10 min-w-0 flex-1 items-center gap-2.5 py-1 md:min-h-8 ${canEdit ? "cursor-pointer" : ""}`}>
            <input
              type="checkbox"
              aria-label={`Subtask ${subtask.title}`}
              checked={subtask.done}
              disabled={!canEdit}
              onChange={() => store.tickSubtask(task.id, subtask.id, !subtask.done)}
              className="tick-box size-4.5"
            />
            <span className={`min-w-0 break-words ${subtask.done ? "text-ink-soft line-through" : ""}`}>{subtask.title}</span>
          </label>
          {editing && (
            <button
              type="button"
              aria-label={`Delete subtask ${subtask.title}`}
              onClick={() => store.removeSubtask(task.id, subtask.id)}
              className="button-icon size-10 hover:text-danger md:size-8"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
