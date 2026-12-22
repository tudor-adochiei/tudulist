import { Plus } from "lucide-react";
import { TITLE_MAX_LENGTH } from "../../../shared/types.ts";

interface NewSubtaskProps {
  taskTitle: string;
  typed: string;
  onTyped: (typed: string) => void;
  onAdd: () => void;
}

/** Enter adds the subtask and leaves the field ready for the next one. */
export function NewSubtask({ taskTitle, typed, onTyped, onAdd }: NewSubtaskProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onAdd();
      }}
      className="relative mt-1.5 flex items-center gap-1"
    >
      <Plus aria-hidden className="pointer-events-none absolute left-3 size-4 text-ink-soft" />
      <input
        aria-label={`New subtask for ${taskTitle}`}
        placeholder="Add a subtask"
        value={typed}
        maxLength={TITLE_MAX_LENGTH}
        autoComplete="off"
        onChange={(event) => onTyped(event.target.value)}
        className="chip flex-1 text-ink"
      />
      <button type="submit" className="button-quiet text-accent hover:text-accent">
        Add
      </button>
    </form>
  );
}
