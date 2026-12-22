import { useCallback, useEffect, useRef, useState } from "react";
import type { Session, Status, Task, TaskDraft, TaskPatch } from "../../../shared/types.ts";
import { today } from "../lib/dates.ts";
import { type Change, countOutbox, localDb, readTasks, saveChanges, withChange } from "../lib/localDb.ts";
import { positionBetween } from "../lib/position.ts";
import { nextDeadline } from "../lib/recurrence.ts";
import { sync } from "../lib/sync.ts";

const SYNC_INTERVAL_MS = 30_000;

export interface TaskStore {
  /** By position. */
  tasks: Task[];
  /** Nothing to show yet, and the server has not sent the tasks. */
  loading: boolean;
  /** Changes that are not on the server yet. */
  waiting: number;
  online: boolean;
  error: string | null;
  dismissError(): void;
  add(drafts: TaskDraft[]): Promise<void>;
  update(id: string, patch: TaskPatch): Promise<void>;
  remove(id: string): Promise<void>;
  /** Puts a deleted task back as it was. */
  restore(task: Task): Promise<void>;
  /** Completing a recurring task also adds the next one, which takes over the repeat. */
  setStatus(task: Task, status: Status): Promise<void>;
  addSubtask(id: string, title: string): Promise<void>;
  tickSubtask(id: string, subtaskId: string, done: boolean): Promise<void>;
  removeSubtask(id: string, subtaskId: string): Promise<void>;
}

function draftNextOccurrence(task: Task): TaskDraft {
  return {
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    tags: task.tags,
    subtasks: task.subtasks.map(({ title }) => ({ id: crypto.randomUUID(), title, done: false })),
    category: task.category,
    deadline: nextDeadline(task, today()),
    recurrence: task.recurrence,
    status: "pending",
  };
}

/** New tasks go to the end of the list. */
function buildCreates(ownerId: string, tasks: Task[], drafts: TaskDraft[]): Change[] {
  const firstPosition = positionBetween(tasks.at(-1), undefined);
  const createdAt = new Date().toISOString();
  return drafts.map((draft, index) => ({
    type: "create",
    task: { ...draft, id: crypto.randomUUID(), ownerId, position: firstPosition + index, createdAt },
  }));
}

export function useTasks(session: Session, ownerId: string, onSignedOut: () => void): TaskStore {
  const userId = session.user.id;
  const [lists, setLists] = useState<Record<string, Task[]>>({});
  const [syncedOwnerId, setSyncedOwnerId] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState<string | null>(null);

  // Null once unmounted, so a sync that ends late cannot log out the next person.
  const signOut = useRef<(() => void) | null>(null);
  useEffect(() => {
    signOut.current = onSignedOut;
    return () => {
      signOut.current = null;
    };
  }, [onSignedOut]);

  const showLocal = useCallback(async () => {
    const db = await localDb(userId);
    const [tasks, count] = await Promise.all([readTasks(db, ownerId), countOutbox(db)]);
    setLists((current) => ({ ...current, [ownerId]: tasks }));
    setWaiting(count);
  }, [userId, ownerId]);

  const syncAndShow = useCallback(async () => {
    const { outcome, refusals } = await sync(userId, ownerId);
    await showLocal();
    if (outcome === "synced") setSyncedOwnerId(ownerId);
    setOnline(outcome !== "offline");
    if (refusals.length > 0) setError(refusals.join(" "));
    if (outcome === "signedOut") signOut.current?.();
  }, [userId, ownerId, showLocal]);

  useEffect(() => {
    const syncNow = () => void syncAndShow();
    const syncIfVisible = () => {
      if (document.visibilityState === "visible") syncNow();
    };
    void showLocal();
    syncNow();
    const timer = setInterval(syncIfVisible, SYNC_INTERVAL_MS);
    window.addEventListener("focus", syncNow);
    window.addEventListener("online", syncNow);
    window.addEventListener("offline", syncNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", syncNow);
      window.removeEventListener("online", syncNow);
      window.removeEventListener("offline", syncNow);
    };
  }, [showLocal, syncAndShow]);

  /** Shows the change before it is saved: a dropped or ticked task must not jump back while the browser writes. */
  async function change(changes: Change[]): Promise<void> {
    setLists((current) => ({ ...current, [ownerId]: changes.reduce(withChange, current[ownerId] ?? []) }));
    try {
      await saveChanges(await localDb(userId), changes);
    } catch (failure) {
      setError((failure as Error).message);
    }
    await showLocal();
    void syncAndShow();
  }

  const tasks = lists[ownerId] ?? [];
  return {
    tasks,
    loading: tasks.length === 0 && syncedOwnerId !== ownerId,
    waiting,
    online,
    error,
    dismissError: () => setError(null),
    add: (drafts) => change(buildCreates(ownerId, tasks, drafts)),
    update: (id, patch) => change([{ type: "update", id, patch }]),
    remove: (id) => change([{ type: "delete", id }]),
    restore: (task) => change([{ type: "create", task }]),
    setStatus: (task, status) => {
      const repeats = status === "completed" && task.recurrence !== "none";
      if (!repeats) return change([{ type: "update", id: task.id, patch: { status } }]);
      const next = buildCreates(ownerId, tasks, [draftNextOccurrence(task)]);
      return change([{ type: "update", id: task.id, patch: { status, recurrence: "none" } }, ...next]);
    },
    addSubtask: (id, title) =>
      change([{ type: "addSubtask", id, subtask: { id: crypto.randomUUID(), title, done: false } }]),
    tickSubtask: (id, subtaskId, done) => change([{ type: "tickSubtask", id, subtaskId, done }]),
    removeSubtask: (id, subtaskId) => change([{ type: "deleteSubtask", id, subtaskId }]),
  };
}
