import { Plus, X } from "lucide-react";
import type { FormEvent } from "react";
import { TITLE_MAX_LENGTH, type Task } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";

interface SubtasksProps {
  task: Task;
  store: TaskStore;
  canEdit: boolean;
  /** The task's edit form is open, so everything that changes subtasks stays in sight. */
  editing: boolean;
  /** What is typed for the next one, or null while its field is closed. */
  typed: string | null;
  onTyped: (typed: string | null) => void;
  onAdd: () => void;
}

export function Subtasks({ task, store, canEdit, editing, typed, onTyped, onAdd }: SubtasksProps) {
  return (
    <div className={editing ? "" : "empty:hidden [&:not(:empty)]:mt-1.5"}>
      {task.subtasks.length > 0 && (
        <ul>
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
              {canEdit && (
                <button
                  type="button"
                  aria-label={`Delete subtask ${subtask.title}`}
                  onClick={() => store.removeSubtask(task.id, subtask.id)}
                  className={`button-icon size-10 hover:text-danger md:size-8 ${editing ? "" : "row-action [@media(hover:none)]:hidden"}`}
                >
                  <X aria-hidden className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {typed !== null && <SubtaskForm task={task} typed={typed} onTyped={onTyped} onAdd={onAdd} />}
      {editing && typed === null && (
        <button
          type="button"
          aria-label={`Add a subtask to ${task.title}`}
          onClick={() => onTyped("")}
          className="button-quiet -ml-3.5"
        >
          <Plus aria-hidden className="size-4" />
          Add a subtask
        </button>
      )}
    </div>
  );
}

interface SubtaskFormProps {
  task: Task;
  typed: string;
  onTyped: (typed: string | null) => void;
  onAdd: () => void;
}

function SubtaskForm({ task, typed, onTyped, onAdd }: SubtaskFormProps) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onAdd();
    onTyped("");
  }

  function finish() {
    onAdd();
    onTyped(null);
  }

  return (
    <form onSubmit={submit} className="mt-1 flex flex-wrap gap-1.5">
      <input
        autoFocus
        aria-label={`New subtask for ${task.title}`}
        placeholder="Next step"
        value={typed}
        maxLength={TITLE_MAX_LENGTH}
        autoComplete="off"
        onChange={(event) => onTyped(event.target.value)}
        className="field h-11 min-w-40 flex-1 md:h-10 md:text-[0.9375rem]"
      />
      <button type="submit" className="button-quiet text-accent hover:text-accent">
        Add
      </button>
      <button type="button" onClick={finish} className="button-quiet">
        Done
      </button>
    </form>
  );
}
