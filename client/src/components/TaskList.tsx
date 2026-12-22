import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useState } from "react";
import { PRIORITIES, type Task } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";
import { today } from "../lib/dates.ts";
import { positionBetween } from "../lib/position.ts";
import { TaskItem } from "./TaskItem.tsx";
import type { Filter, Sort } from "./Toolbar.tsx";

const NO_DEADLINE = "9999-12-31";

const COMPARE: Record<Sort, (a: Task, b: Task) => number> = {
  position: (a, b) => a.position - b.position,
  createdAt: (a, b) => b.createdAt.localeCompare(a.createdAt),
  deadline: (a, b) => (a.deadline ?? NO_DEADLINE).localeCompare(b.deadline ?? NO_DEADLINE),
  priority: (a, b) => PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority),
};

function matches(task: Task, search: string): boolean {
  const words = [task.title, task.notes, ...task.tags.map((tag) => `#${tag}`), ...task.subtasks.map(({ title }) => title)];
  return words.join("\n").toLowerCase().includes(search.trim().toLowerCase());
}

const NO_MATCHES: Record<Filter, string> = {
  all: "This page is still blank.",
  pending: "Nothing left to do here. Well done.",
  completed: "Nothing completed yet. Tick a task when it is done.",
};

/** An open edit form: its task as it was when the form opened, and the section it was in. */
interface OpenForm {
  task: Task;
  dueToday: boolean;
}

interface TaskListProps {
  store: TaskStore;
  canEdit: boolean;
  filter: Filter;
  sort: Sort;
  search: string;
}

export function TaskList({ store, canEdit, filter, sort, search }: TaskListProps) {
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Moving or hiding a task would throw away what is typed in its form, so it keeps its place until the form closes.
  const [openForms, setOpenForms] = useState<OpenForm[]>([]);
  const formOf = (task: Task) => openForms.find((form) => form.task.id === task.id);
  const placedAs = (task: Task) => formOf(task)?.task ?? task;

  const visible = store.tasks
    .filter((task) => formOf(task) || ((filter === "all" || task.status === filter) && matches(task, search)))
    .toSorted((a, b) => COMPARE[sort](placedAs(a), placedAs(b)));
  const isDueToday = (task: Task) => formOf(task)?.dueToday ?? (task.status === "pending" && task.deadline === today());
  const dueToday = visible.filter(isDueToday);
  // The key is not the heading: when a key changes, React rebuilds the section and loses what is typed in it.
  const sections = [
    { key: "today", heading: "Due today", tasks: dueToday },
    {
      key: "others",
      heading: dueToday.length > 0 ? "Other tasks" : "Tasks",
      tasks: visible.filter((task) => !isDueToday(task)),
    },
  ].filter((section) => section.tasks.length > 0);

  // Neighbours come from the full list, so tasks hidden by the filter keep their place.
  function move({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const target = store.tasks.findIndex((task) => task.id === over.id);
    const others = store.tasks.filter((task) => task.id !== active.id);
    store.update(String(active.id), { position: positionBetween(others[target - 1], others[target]) });
  }

  const titleOf = (id?: UniqueIdentifier) => store.tasks.find((task) => task.id === id)?.title ?? "the list";
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) => `${titleOf(active.id)} is over ${titleOf(over?.id)}.`,
    onDragEnd: ({ active, over }) => `${titleOf(active.id)} was dropped on ${titleOf(over?.id)}.`,
    onDragCancel: ({ active }) => `${titleOf(active.id)} went back to its place.`,
  };

  if (store.tasks.length === 0) {
    return (
      <p className="py-8 pr-4 pl-15 text-ink-soft">
        {canEdit ? "This page is still blank. Write your first task above." : "Nothing on this list yet."}
      </p>
    );
  }
  if (visible.length === 0) return <p className="py-8 pr-4 pl-15 text-ink-soft">{search.trim() ? "No task matches this search." : NO_MATCHES[filter]}</p>;

  return sections.map(({ key, heading, tasks }) => (
    <section key={key}>
      <h2 className="border-b border-line pt-4 pb-1 pl-15 font-hand text-lg font-semibold text-pen">{heading}</h2>
      <DndContext accessibility={{ announcements }} sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
        <SortableContext items={tasks} strategy={verticalListSortingStrategy}>
          <ul>
            {tasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                store={store}
                canEdit={canEdit}
                canReorder={canEdit && sort === "position"}
                opened={formOf(task)?.task}
                onOpen={() => setOpenForms([...openForms, { task, dueToday: isDueToday(task) }])}
                onClose={() => setOpenForms(openForms.filter((form) => form.task.id !== task.id))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  ));
}
