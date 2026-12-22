import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import type { Category, Priority, Task, TaskFields as Fields, TaskPatch } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";
import { formatDeadline, today } from "../lib/dates.ts";
import { Subtasks } from "./Subtasks.tsx";
import { TaskFields } from "./TaskFields.tsx";

const LABELS = {
  title: "Edit task",
  deadline: "Edit deadline",
  category: "Edit category",
  recurrence: "Edit repeats",
  priority: "Edit priority",
  tags: "Edit tags",
  notes: "Edit notes",
};

const CATEGORY_COLOURS: Record<Category, string> = {
  Work: "bg-work-soft text-work",
  Personal: "bg-personal-soft text-personal",
  Shopping: "bg-shopping-soft text-shopping",
};

const PRIORITY_MARKS: Record<Priority, string> = { none: "", low: "Low", medium: "! Medium", high: "!! High" };

const PENCIL = "M4 20h4L19 9l-4-4L4 16v4z";
const BIN = "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13";
const GRIP = "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01";
const REPEAT = "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5";
const TICK = "M5 13l4 4L19 7";

function icon(path: string, size: string) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

/** Leaves out what the person did not touch, so saving cannot undo what someone else changed meanwhile. */
function changedFields(before: Fields, after: Fields): TaskPatch {
  const changed = Object.entries(after).filter(
    ([name, value]) => JSON.stringify(value) !== JSON.stringify(before[name as keyof Fields]),
  );
  return Object.fromEntries(changed);
}

interface TaskItemProps {
  task: Task;
  store: TaskStore;
  canEdit: boolean;
  canReorder: boolean;
}

export function TaskItem({ task, store, canEdit, canReorder }: TaskItemProps) {
  /** The task as it was when its edit form opened; null while the form is closed. */
  const [opened, setOpened] = useState<Task | null>(null);
  const sortable = useSortable({ id: task.id, disabled: !canReorder || opened !== null });
  const completed = task.status === "completed";
  const overdue = !completed && task.deadline !== null && task.deadline < today();
  const button = "grid size-10 place-items-center rounded text-ink-soft";

  function save(before: Task, after: Fields) {
    const patch = changedFields(before, after);
    if (Object.keys(patch).length > 0) store.update(task.id, patch);
    setOpened(null);
  }

  return (
    <li
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }}
      className={`flex border-b border-line ${sortable.isDragging ? "relative z-10 bg-pen-soft" : ""}`}
    >
      <div className="w-12 shrink-0">
        {canEdit ? (
          <label className="grid h-11 cursor-pointer place-items-center">
            <input
              type="checkbox"
              aria-label={task.title}
              checked={completed}
              onChange={() => store.setStatus(task, completed ? "pending" : "completed")}
              className="size-5 accent-pen"
            />
          </label>
        ) : (
          completed && (
            <span className="grid h-11 place-items-center text-pen">
              {icon(TICK, "size-5")}
              <span className="sr-only">Completed</span>
            </span>
          )
        )}
      </div>
      {opened ? (
        <div className="min-w-0 flex-1 px-3 py-2">
          <TaskFields
            initial={opened}
            labels={LABELS}
            submitLabel="Save"
            autoFocus
            onSubmit={(fields) => save(opened, fields)}
            onCancel={() => setOpened(null)}
          />
        </div>
      ) : (
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 pl-3">
          <p className={`col-span-2 pt-2.5 break-words sm:col-span-1 ${completed ? "text-ink-soft line-through" : ""}`}>
            {task.title}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs text-ink-soft">
            <span className={`rounded px-1.5 py-0.5 font-medium ${CATEGORY_COLOURS[task.category]}`}>{task.category}</span>
            {task.priority !== "none" && <span className="font-semibold text-ink">{PRIORITY_MARKS[task.priority]}</span>}
            {overdue && <span className="font-semibold text-teacher">Overdue</span>}
            {task.deadline && <span className={overdue ? "text-teacher" : ""}>{formatDeadline(task.deadline)}</span>}
            {task.recurrence !== "none" && (
              <span className="flex items-center gap-1">
                {icon(REPEAT, "size-3.5")}
                {task.recurrence === "daily" ? "Every day" : "Every week"}
              </span>
            )}
            {task.tags.map((tag) => (
              <span key={tag} className="text-pen">
                #{tag}
              </span>
            ))}
          </div>
          {canEdit && (
            <div className="flex sm:col-start-2 sm:row-span-2 sm:row-start-1">
              <button type="button" aria-label={`Edit ${task.title}`} onClick={() => setOpened(task)} className={`${button} hover:text-pen`}>
                {icon(PENCIL, "size-4.5")}
              </button>
              <button type="button" aria-label={`Delete ${task.title}`} onClick={() => store.remove(task.id)} className={`${button} hover:text-teacher`}>
                {icon(BIN, "size-4.5")}
              </button>
              {canReorder && (
                <button
                  type="button"
                  {...sortable.attributes}
                  {...sortable.listeners}
                  ref={sortable.setActivatorNodeRef}
                  aria-label={`Reorder ${task.title}`}
                  className={`${button} cursor-grab touch-none hover:text-pen`}
                >
                  {icon(GRIP, "size-4.5")}
                </button>
              )}
            </div>
          )}
          {task.notes && (
            <p className="col-span-full pr-3 pb-1 text-sm break-words whitespace-pre-wrap text-ink-soft">{task.notes}</p>
          )}
          <Subtasks task={task} store={store} canEdit={canEdit} />
        </div>
      )}
    </li>
  );
}
