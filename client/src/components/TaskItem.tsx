import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, GripVertical, ListPlus, Repeat, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Task, TaskFields as Fields, TaskPatch } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";
import { CATEGORY_COLOURS } from "../lib/categories.ts";
import { formatDeadline, today } from "../lib/dates.ts";
import { PRIORITY_STYLES } from "../lib/priorities.ts";
import { PriorityFlag } from "./PriorityFlag.tsx";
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
  /** The task as it was when its edit form opened; undefined while the form is closed. */
  opened: Task | undefined;
  onOpen: () => void;
  onClose: () => void;
  onDelete: () => void;
}

export function TaskItem({ task, store, canEdit, canReorder, opened, onOpen, onClose, onDelete }: TaskItemProps) {
  /** What is typed for the next subtask, or null while its field is closed. */
  const [newSubtask, setNewSubtask] = useState<string | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const sortable = useSortable({ id: task.id, disabled: !canReorder || opened !== undefined });
  const completed = task.status === "completed";
  const subtasks = (
    <Subtasks
      task={task}
      store={store}
      canEdit={canEdit}
      editing={opened !== undefined}
      typed={newSubtask}
      onTyped={setNewSubtask}
      onAdd={addSubtask}
    />
  );

  function addSubtask() {
    const title = newSubtask?.trim();
    if (title) store.addSubtask(task.id, title);
  }

  function close() {
    setNewSubtask(null);
    flushSync(onClose);
    editButton.current?.focus();
  }

  function save(before: Task, after: Fields) {
    const patch = changedFields(before, after);
    if (Object.keys(patch).length > 0) store.update(task.id, patch);
    addSubtask();
    close();
  }

  const tickBox = (
    <label className={`-ml-2 grid h-12 w-10 shrink-0 place-items-center ${canEdit ? "cursor-pointer" : ""}`}>
      <input
        type="checkbox"
        aria-label={task.title}
        checked={completed}
        disabled={!canEdit}
        onChange={() => store.setStatus(task, completed ? "pending" : "completed")}
        className={`tick-box size-5.5 ${PRIORITY_STYLES[task.priority].box}`}
      />
    </label>
  );

  if (opened) {
    return (
      <li ref={sortable.setNodeRef} className="my-3 animate-enter rounded-2xl border border-accent bg-sheet p-4 shadow-raised">
        <TaskFields
          initial={opened}
          labels={LABELS}
          submitLabel="Save"
          tickBox={tickBox}
          onSubmit={(fields) => save(opened, fields)}
          onCancel={close}
        />
        <div className="mt-4 border-t border-line pt-3">
          {subtasks}
          <button type="button" onClick={onDelete} className="button-quiet -ml-3.5 hover:bg-danger-soft hover:text-danger">
            <Trash2 aria-hidden className="size-4" />
            Delete task
          </button>
        </div>
      </li>
    );
  }
  return (
    <li
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }}
      className={`flex gap-1 border-b border-line last:border-b-0 ${sortable.isDragging ? "relative z-10 rounded-xl border-transparent bg-raised shadow-raised" : ""}`}
    >
      {tickBox}
      <div className="min-w-0 flex-1 py-3">
        {canEdit ? (
          <button
            ref={editButton}
            type="button"
            aria-label={`Edit ${task.title}`}
            onClick={onOpen}
            className={`block w-full rounded text-left break-words ${titleStyle(completed)}`}
          >
            {task.title}
          </button>
        ) : (
          <p className={`break-words ${titleStyle(completed)}`}>{task.title}</p>
        )}
        <Details task={task} />
        {task.notes && (
          <p className={`mt-1.5 text-[0.9375rem] break-words whitespace-pre-wrap text-ink-soft ${canEdit ? "line-clamp-3" : ""}`}>
            {task.notes}
          </p>
        )}
        {subtasks}
      </div>
      {canEdit && (
        <div className="-mr-2 flex shrink-0 self-start pt-0.5 md:pt-1.5">
          <button
            type="button"
            aria-label={`Add a subtask to ${task.title}`}
            title="Add a subtask"
            onClick={() => setNewSubtask("")}
            className="button-icon row-action [@media(hover:none)]:hidden"
          >
            <ListPlus aria-hidden className="size-4.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${task.title}`}
            title="Delete"
            onClick={onDelete}
            className="button-icon row-action hover:bg-danger-soft hover:text-danger [@media(hover:none)]:hidden"
          >
            <Trash2 aria-hidden className="size-4.5" />
          </button>
          {canReorder && (
            <button
              type="button"
              {...sortable.attributes}
              {...sortable.listeners}
              ref={sortable.setActivatorNodeRef}
              aria-label={`Reorder ${task.title}`}
              title="Drag to reorder"
              className="button-icon row-action cursor-grab touch-none"
            >
              <GripVertical aria-hidden className="size-4.5" />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function titleStyle(completed: boolean): string {
  return `font-medium decoration-1 transition-colors ${completed ? "text-ink-soft line-through" : ""}`;
}

/** Everything a task says about itself in one line under its title. */
function Details({ task }: { task: Task }) {
  const overdue = task.status === "pending" && task.deadline !== null && task.deadline < today();
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] leading-5 text-ink-soft">
      <span className={`rounded-full px-2 font-medium ${CATEGORY_COLOURS[task.category]}`}>{task.category}</span>
      <PriorityFlag priority={task.priority} />
      {task.deadline && (
        <span className={`flex items-center gap-1 ${overdue ? "font-medium text-danger" : ""}`}>
          <CalendarDays aria-hidden className="size-3.5" />
          {overdue && "Overdue, "}
          {formatDeadline(task.deadline)}
        </span>
      )}
      {task.recurrence !== "none" && (
        <span className="flex items-center gap-1">
          <Repeat aria-hidden className="size-3.5" />
          {task.recurrence === "daily" ? "Every day" : "Every week"}
        </span>
      )}
      {task.tags.map((tag) => (
        <span key={tag}>#{tag}</span>
      ))}
    </div>
  );
}
