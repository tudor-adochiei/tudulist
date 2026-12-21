import { useState, type FormEvent } from "react";
import { TITLE_MAX_LENGTH, type Task } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";

interface SubtasksProps {
  task: Task;
  store: TaskStore;
  canEdit: boolean;
}

export function Subtasks({ task, store, canEdit }: SubtasksProps) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");

  function add() {
    if (title.trim() === "") return;
    store.addSubtask(task.id, title.trim());
    setTitle("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    add();
  }

  function finish() {
    add();
    setAdding(false);
  }

  return (
    <div className="col-span-full pb-1">
      {task.subtasks.length > 0 && (
        <ul>
          {task.subtasks.map((subtask) => (
            <li key={subtask.id} className="flex items-center text-sm">
              <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  aria-label={`Subtask ${subtask.title}`}
                  checked={subtask.done}
                  disabled={!canEdit}
                  onChange={() => store.tickSubtask(task.id, subtask.id, !subtask.done)}
                  className="size-4 shrink-0 accent-pen"
                />
                <span className={`min-w-0 break-words ${subtask.done ? "text-ink-soft line-through" : ""}`}>
                  {subtask.title}
                </span>
              </label>
              {canEdit && (
                <button
                  type="button"
                  aria-label={`Delete subtask ${subtask.title}`}
                  onClick={() => store.removeSubtask(task.id, subtask.id)}
                  className="size-10 shrink-0 rounded text-ink-soft hover:text-teacher"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && !adding && (
        <button
          type="button"
          aria-label={`Add a subtask to ${task.title}`}
          onClick={() => setAdding(true)}
          className="min-h-10 text-xs font-medium text-ink-soft hover:text-pen"
        >
          + Subtask
        </button>
      )}
      {canEdit && adding && (
        <form onSubmit={submit} className="flex gap-2 pr-3 pb-1">
          <input
            autoFocus
            aria-label={`New subtask for ${task.title}`}
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            autoComplete="off"
            onChange={(event) => setTitle(event.target.value)}
            className="h-10 min-w-0 flex-1 rounded border border-line bg-sheet px-2 text-base"
          />
          <button type="submit" className="h-10 rounded border border-pen px-3 text-sm text-pen hover:bg-pen-soft">
            Add
          </button>
          <button type="button" onClick={finish} className="h-10 px-2 text-sm text-ink-soft hover:text-pen">
            Done
          </button>
        </form>
      )}
    </div>
  );
}
