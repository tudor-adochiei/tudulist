import type { Task } from "../../../shared/types.ts";

interface UndoToastProps {
  task: Task;
  onUndo: () => void;
  onClose: () => void;
}

/** Goes away when its line runs out. The line waits while the toast is pointed at or focused. */
export function UndoToast({ task, onUndo, onClose }: UndoToastProps) {
  return (
    <div className="group animate-enter overflow-hidden rounded-2xl bg-ink text-sheet shadow-raised [--focus:var(--color-sheet)]">
      <div className="flex items-center gap-2 py-1.5 pr-1.5 pl-4 text-sm">
        <p className="min-w-0 flex-1 truncate">Deleted “{task.title}”</p>
        <button type="button" onClick={onUndo} className="h-10 shrink-0 rounded-xl px-4 font-semibold -outline-offset-2 hover:bg-sheet/15">
          Undo
        </button>
      </div>
      <div
        onAnimationEnd={(event) => {
          event.stopPropagation();
          onClose();
        }}
        className="h-0.5 origin-left animate-countdown bg-sheet/60 group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused]"
      />
    </div>
  );
}
