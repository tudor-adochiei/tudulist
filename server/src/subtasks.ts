import { Router } from "express";
import type { Collections } from "./db.ts";
import { requireEditableTask } from "./tasks.ts";
import { HttpError, parseSubtask, parseSubtaskPatch } from "./validation.ts";

/** Each request changes one subtask, so two people can work on the same task without undoing each other. */
export function subtasksRouter(collections: Collections): Router {
  const { tasks } = collections;
  const router = Router();

  router.post("/:id/subtasks", async (req, res) => {
    const subtask = parseSubtask(req.body);
    const { id } = req.params;
    await requireEditableTask(collections, res.locals.userId, id);
    // The browser sends a subtask again when it never saw the answer, so a repeat adds nothing.
    await tasks.updateOne({ _id: id, "subtasks.id": { $ne: subtask.id } }, { $push: { subtasks: subtask } });
    res.status(201).json(subtask);
  });

  router.patch("/:id/subtasks/:subtaskId", async (req, res) => {
    const { done } = parseSubtaskPatch(req.body);
    const { id, subtaskId } = req.params;
    await requireEditableTask(collections, res.locals.userId, id);
    const { matchedCount } = await tasks.updateOne(
      { _id: id, "subtasks.id": subtaskId },
      { $set: { "subtasks.$.done": done } },
    );
    if (matchedCount === 0) throw subtaskNotFound();
    res.status(204).end();
  });

  router.delete("/:id/subtasks/:subtaskId", async (req, res) => {
    const { id, subtaskId } = req.params;
    await requireEditableTask(collections, res.locals.userId, id);
    const { matchedCount } = await tasks.updateOne(
      { _id: id, "subtasks.id": subtaskId },
      { $pull: { subtasks: { id: subtaskId } } },
    );
    if (matchedCount === 0) throw subtaskNotFound();
    res.status(204).end();
  });

  return router;
}

function subtaskNotFound(): HttpError {
  return new HttpError(404, "This subtask does not exist");
}
