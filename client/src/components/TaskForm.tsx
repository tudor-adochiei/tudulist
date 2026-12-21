import { useState } from "react";
import type { TaskDraft, TaskFields as Fields } from "../../../shared/types.ts";
import { TaskFields } from "./TaskFields.tsx";

const EMPTY: Fields = { title: "", category: "Personal", deadline: null, recurrence: "none" };
const LABELS = { title: "Task", deadline: "Deadline", category: "Category", recurrence: "Repeats" };

export function TaskForm({ onAdd }: { onAdd: (draft: TaskDraft) => void }) {
  const [added, setAdded] = useState(0);

  function add(fields: Fields) {
    onAdd({ ...fields, status: "pending" });
    setAdded(added + 1);
  }

  return (
    <TaskFields
      key={added}
      initial={EMPTY}
      labels={LABELS}
      submitLabel="Add task"
      autoFocus={added > 0}
      onSubmit={add}
    />
  );
}
