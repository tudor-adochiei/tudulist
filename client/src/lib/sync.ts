import {
  ApiRequestError,
  createSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  fetchTasks,
  patchSubtask,
  patchTask,
} from "./api.ts";
import {
  type Change,
  type LocalDb,
  deleteOutboxEntry,
  firstOutboxEntry,
  localDb,
  replaceTasks,
} from "./localDb.ts";
import { loadSession } from "./session.ts";

export interface SyncResult {
  outcome: "synced" | "offline" | "signedOut";
  /** What the server refused, in its own words. */
  refusals: string[];
}

function isRefusal(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.status < 500 && error.status !== 401;
}

/** fetch throws a TypeError without a connection; a proxy answers 5xx when the API is down. */
export function outcomeOf(error: unknown): SyncResult["outcome"] {
  if (error instanceof TypeError) return "offline";
  if (error instanceof ApiRequestError) return error.status === 401 ? "signedOut" : "offline";
  throw error;
}

async function send(change: Change): Promise<void> {
  switch (change.type) {
    case "create":
      await createTask(change.task);
      break;
    case "update":
      await patchTask(change.id, change.patch);
      break;
    case "delete":
      await deleteTask(change.id);
      break;
    case "addSubtask":
      await createSubtask(change.id, change.subtask);
      break;
    case "tickSubtask":
      await patchSubtask(change.id, change.subtaskId, { done: change.done });
      break;
    case "deleteSubtask":
      await deleteSubtask(change.id, change.subtaskId);
      break;
  }
}

async function collectRefusal(refusals: string[], call: () => Promise<void>): Promise<void> {
  try {
    await call();
  } catch (error) {
    if (!isRefusal(error)) throw error;
    refusals.push(error.message);
  }
}

/** The token comes from the saved session, so another person's log-in must not send these changes. */
function requireSession(userId: string): void {
  if (loadSession()?.user.id !== userId) throw new ApiRequestError(401, "Log in again.");
}

async function sendOutbox(db: LocalDb, userId: string, refusals: string[]): Promise<void> {
  for (let entry = await firstOutboxEntry(db); entry; entry = await firstOutboxEntry(db)) {
    const { key, change } = entry;
    requireSession(userId);
    await collectRefusal(refusals, () => send(change));
    await deleteOutboxEntry(db, key);
  }
}

async function reloadTasks(db: LocalDb, userId: string, ownerId: string): Promise<void> {
  requireSession(userId);
  await replaceTasks(db, ownerId, await fetchTasks(ownerId));
}

async function runSync(userId: string, ownerId: string): Promise<SyncResult> {
  const db = await localDb(userId);
  const refusals: string[] = [];
  try {
    await sendOutbox(db, userId, refusals);
    await collectRefusal(refusals, () => reloadTasks(db, userId, ownerId));
    return { outcome: "synced", refusals };
  } catch (error) {
    return { outcome: outcomeOf(error), refusals };
  }
}

/** The lock queues syncs one after another, across tabs too, because they share the outbox. */
export function sync(userId: string, ownerId: string): Promise<SyncResult> {
  return navigator.locks.request(`tudulist-sync-${userId}`, () => runSync(userId, ownerId));
}
