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
import { TudorFace } from "./Logo.tsx";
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
  all: "No tasks here.",
  pending: "Nothing left to do here. Well done.",
  completed: "Nothing completed yet. Tick a task when it is done.",
};

type SectionKey = "today" | "pending" | "completed";

function sectionOf(task: Task): SectionKey {
  if (task.status === "completed") return "completed";
  return task.deadline === today() ? "today" : "pending";
}

/** An open edit form: its task as it was when the form opened, and the section it was in. */
interface OpenForm {
  task: Task;
  section: SectionKey;
}

interface TaskListProps {
  store: TaskStore;
  canEdit: boolean;
  filter: Filter;
  sort: Sort;
  search: string;
  onDelete: (task: Task) => void;
}

export function TaskList({ store, canEdit, filter, sort, search, onDelete }: TaskListProps) {
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Moving or hiding a task would throw away what is typed in its form, so it keeps its place until the form closes.
  const [openForms, setOpenForms] = useState<OpenForm[]>([]);
  const formOf = (task: Task) => openForms.find((form) => form.task.id === task.id);
  const placedAs = (task: Task) => formOf(task)?.task ?? task;
  const closeForm = (task: Task) => setOpenForms(openForms.filter((form) => form.task.id !== task.id));

  const visible = store.tasks
    .filter((task) => formOf(task) || ((filter === "all" || task.status === filter) && matches(task, search)))
    .toSorted((a, b) => COMPARE[sort](placedAs(a), placedAs(b)));
  const inSection = (key: SectionKey) => visible.filter((task) => (formOf(task)?.section ?? sectionOf(task)) === key);
  const dueToday = inSection("today");
  // The key is not the heading: when a key changes, React rebuilds the section and loses what is typed in it.
  const sections: { key: SectionKey; heading: string; tasks: Task[] }[] = [
    { key: "today", heading: "Due today", tasks: dueToday },
    { key: "pending", heading: dueToday.length > 0 ? "Other pending tasks" : "Pending tasks", tasks: inSection("pending") },
    { key: "completed", heading: "Completed tasks", tasks: inSection("completed") },
  ];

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

  if (store.loading) {
    return store.online ? <Loading /> : <Empty text="Your tasks could not be loaded. They show up here when the server answers." />;
  }
  if (store.tasks.length === 0) {
    return <Empty text={canEdit ? "Nothing to do yet. Add your first task above." : "Nothing on this list yet."} />;
  }
  if (visible.length === 0) return <Empty text={search.trim() ? "No task matches this search." : NO_MATCHES[filter]} />;

  return sections.filter(({ tasks }) => tasks.length > 0).map(({ key, heading, tasks }) => (
    <section key={key} className={`mt-4 px-3 pt-3 ${key === "today" ? "rounded-2xl bg-accent-soft pb-1" : ""}`}>
      <div className="flex items-baseline gap-2 pb-1">
        <h2 className="font-semibold">{heading}</h2>
        <span className="text-sm text-ink-soft tabular-nums">{tasks.length}</span>
      </div>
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
                onOpen={() => setOpenForms([...openForms, { task, section: key }])}
                onClose={() => closeForm(task)}
                onDelete={() => {
                  closeForm(task);
                  onDelete(task);
                }}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  ));
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center text-ink-soft">
      <TudorFace className="size-14 fill-accent-soft stroke-accent" />
      <p>{text}</p>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" className="mt-6 space-y-6 px-3">
      <span className="sr-only">Loading your tasks</span>
      {["w-3/5", "w-2/5", "w-1/2"].map((width) => (
        <div key={width} className="flex animate-pulse gap-4">
          <div className="size-5.5 rounded-[0.4375rem] bg-fill" />
          <div className="flex-1 space-y-2.5">
            <div className={`h-4 rounded-full bg-fill ${width}`} />
            <div className="h-3 w-24 rounded-full bg-fill" />
          </div>
        </div>
      ))}
    </div>
  );
}
