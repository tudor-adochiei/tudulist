import { useState } from "react";
import type { Task, TaskDraft } from "../../../shared/types.ts";
import type { TaskStore } from "../hooks/useTasks.ts";
import { formatFullDay, today } from "../lib/dates.ts";
import { Ring } from "./Ring.tsx";
import { TaskForm } from "./TaskForm.tsx";
import { TaskList } from "./TaskList.tsx";
import { Toolbar, type Filter, type Sort } from "./Toolbar.tsx";
import { ViewHeader } from "./ViewHeader.tsx";

interface ListViewProps {
  title: string;
  store: TaskStore;
  canEdit: boolean;
  onDelete: (task: Task) => void;
}

export function ListView({ title, store, canEdit, onDelete }: ListViewProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("position");
  const [search, setSearch] = useState("");

  /** A new task is always shown, so a search or filter that would hide it ends. */
  function add(draft: TaskDraft): Promise<void> {
    setSearch("");
    if (filter === "completed") setFilter("all");
    return store.add([draft]);
  }

  return (
    <div className="mx-auto w-full max-w-3xl animate-enter">
      <ViewHeader title={title} note={`${formatFullDay(today())}${canEdit ? "" : ", read only"}`}>
        {!store.loading && <Counter tasks={store.tasks} />}
      </ViewHeader>
      {canEdit && <TaskForm onAdd={add} />}
      {(store.loading || store.tasks.length > 0) && (
        <Toolbar filter={filter} onFilter={setFilter} sort={sort} onSort={setSort} search={search} onSearch={setSearch} />
      )}
      <TaskList store={store} canEdit={canEdit} filter={filter} sort={sort} search={search} onDelete={onDelete} />
    </div>
  );
}

function Counter({ tasks }: { tasks: Task[] }) {
  const completed = tasks.filter(({ status }) => status === "completed").length;
  return (
    <div className="flex items-center gap-3">
      <p className="text-right text-sm leading-snug tabular-nums">
        <span className="block font-semibold">{tasks.length - completed} pending</span>
        <span className="block text-ink-soft">{completed} completed</span>
      </p>
      <Ring share={tasks.length === 0 ? 0 : completed / tasks.length} thickness={13} className="size-11" />
    </div>
  );
}
