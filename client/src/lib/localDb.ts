import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import type { Subtask, Task, TaskPatch } from "../../../shared/types.ts";

export type Change =
  | { type: "create"; task: Task }
  | { type: "delete"; id: string }
  | TaskEdit;

/** A change to a task that stays; `id` is the task's. */
type TaskEdit =
  | { type: "update"; id: string; patch: TaskPatch }
  | { type: "addSubtask"; id: string; subtask: Subtask }
  | { type: "tickSubtask"; id: string; subtaskId: string; done: boolean }
  | { type: "deleteSubtask"; id: string; subtaskId: string };

export interface OutboxEntry {
  key: number;
  change: Change;
}

interface Schema extends DBSchema {
  tasks: { key: string; value: Task; indexes: { ownerId: string } };
  outbox: { key: number; value: Change };
}

export type LocalDb = IDBPDatabase<Schema>;
type WriteTransaction = IDBPTransaction<Schema, ("tasks" | "outbox")[], "readwrite">;

const openDatabases = new Map<string, Promise<LocalDb>>();

function openDatabase(userId: string): Promise<LocalDb> {
  return openDB<Schema>(`tudulist-${userId}`, 1, {
    upgrade(db) {
      db.createObjectStore("tasks", { keyPath: "id" }).createIndex("ownerId", "ownerId");
      db.createObjectStore("outbox", { autoIncrement: true });
    },
  });
}

/** One connection per user for the life of the page. */
export function localDb(userId: string): Promise<LocalDb> {
  const db = openDatabases.get(userId) ?? openDatabase(userId);
  openDatabases.set(userId, db);
  return db;
}

export async function readTasks(db: LocalDb, ownerId: string): Promise<Task[]> {
  return byPosition(await db.getAllFromIndex("tasks", "ownerId", ownerId));
}

function byPosition(tasks: Task[]): Task[] {
  return tasks.toSorted((a, b) => a.position - b.position);
}

export function countOutbox(db: LocalDb): Promise<number> {
  return db.count("outbox");
}

export async function firstOutboxEntry(db: LocalDb): Promise<OutboxEntry | null> {
  const cursor = await db.transaction("outbox").store.openCursor();
  return cursor && { key: cursor.key, change: cursor.value };
}

export function deleteOutboxEntry(db: LocalDb, key: number): Promise<void> {
  return db.delete("outbox", key);
}

function editTask(task: Task, edit: TaskEdit): Task {
  switch (edit.type) {
    case "update":
      return { ...task, ...edit.patch };
    case "addSubtask":
      return { ...task, subtasks: [...task.subtasks, edit.subtask] };
    case "tickSubtask":
      return {
        ...task,
        subtasks: task.subtasks.map((subtask) =>
          subtask.id === edit.subtaskId ? { ...subtask, done: edit.done } : subtask,
        ),
      };
    case "deleteSubtask":
      return { ...task, subtasks: task.subtasks.filter(({ id }) => id !== edit.subtaskId) };
  }
}

/** The list as it will be once the change is saved. */
export function withChange(tasks: Task[], change: Change): Task[] {
  if (change.type === "create") return byPosition([...tasks, change.task]);
  if (change.type === "delete") return tasks.filter(({ id }) => id !== change.id);
  return byPosition(tasks.map((task) => (task.id === change.id ? editTask(task, change) : task)));
}

async function changeTask(transaction: WriteTransaction, change: Change): Promise<void> {
  const tasks = transaction.objectStore("tasks");
  if (change.type === "create") {
    await tasks.put(change.task);
  } else if (change.type === "delete") {
    await tasks.delete(change.id);
  } else {
    const task = await tasks.get(change.id);
    if (!task) throw new Error("This task no longer exists.");
    await tasks.put(editTask(task, change));
  }
}

export async function saveChanges(db: LocalDb, changes: Change[]): Promise<void> {
  const transaction: WriteTransaction = db.transaction(["tasks", "outbox"], "readwrite");
  for (const change of changes) {
    await changeTask(transaction, change);
    await transaction.objectStore("outbox").add(change);
  }
  await transaction.done;
}

/** Keeps the local copy when changes are waiting, because the server's list does not have them yet. */
export async function replaceTasks(db: LocalDb, ownerId: string, tasks: Task[]): Promise<void> {
  const transaction = db.transaction(["tasks", "outbox"], "readwrite");
  if ((await transaction.objectStore("outbox").count()) > 0) return;
  const store = transaction.objectStore("tasks");
  for (const id of await store.index("ownerId").getAllKeys(ownerId)) await store.delete(id);
  for (const task of tasks) await store.put(task);
  await transaction.done;
}
