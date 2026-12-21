import { Router } from "express";
import type { Collection } from "mongodb";
import type { Task } from "../../shared/types.ts";
import { isDuplicateKey, type Collections, type TaskDocument } from "./db.ts";
import { requirePermission } from "./shares.ts";
import { HttpError, parseString, parseTask, parseTaskPatch } from "./validation.ts";

export function tasksRouter(collections: Collections): Router {
  const { tasks, shares } = collections;
  const router = Router();

  router.get("/", async (req, res) => {
    const ownerId = parseString(req.query.ownerId, "ownerId");
    await requirePermission(shares, res.locals.userId, ownerId, "read");
    const documents = await tasks.find({ ownerId }).sort({ position: 1 }).toArray();
    res.json(documents.map(toTask));
  });

  router.post("/", async (req, res) => {
    const task = parseTask(req.body);
    await requirePermission(shares, res.locals.userId, task.ownerId, "edit");
    res.status(201).json(toTask(await insertOnce(tasks, toDocument(task))));
  });

  router.patch("/:id", async (req, res) => {
    const patch = parseTaskPatch(req.body);
    await requireEditableTask(collections, res.locals.userId, req.params.id);
    const updated = await tasks.findOneAndUpdate(
      { _id: req.params.id },
      { $set: patch },
      { returnDocument: "after" },
    );
    if (!updated) throw taskNotFound();
    res.json(toTask(updated));
  });

  router.delete("/:id", async (req, res) => {
    await requireEditableTask(collections, res.locals.userId, req.params.id);
    await tasks.deleteOne({ _id: req.params.id });
    res.status(204).end();
  });

  return router;
}

/** Throws unless the task exists and this person may change it. */
export async function requireEditableTask(
  { tasks, shares }: Collections,
  userId: string,
  id: string,
): Promise<void> {
  const { ownerId } = await findTask(tasks, id);
  await requirePermission(shares, userId, ownerId, "edit");
}

async function findTask(tasks: Collection<TaskDocument>, id: string): Promise<TaskDocument> {
  const task = await tasks.findOne({ _id: id });
  if (!task) throw taskNotFound();
  return task;
}

function taskNotFound(): HttpError {
  return new HttpError(404, "This task does not exist");
}

/** The browser sends a task again when it never saw the answer, so a repeat is not an error. */
async function insertOnce(
  tasks: Collection<TaskDocument>,
  task: TaskDocument,
): Promise<TaskDocument> {
  try {
    await tasks.insertOne(task);
    return task;
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const stored = await findTask(tasks, task._id);
    if (stored.ownerId !== task.ownerId) throw new HttpError(409, "This task id is already in use");
    return stored;
  }
}

function toTask({ _id, ...fields }: TaskDocument): Task {
  return { id: _id, ...fields };
}

function toDocument({ id, ...fields }: Task): TaskDocument {
  return { _id: id, ...fields };
}
