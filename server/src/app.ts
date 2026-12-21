import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { authRouter, requireUser } from "./auth.ts";
import { botRouter } from "./bot.ts";
import type { Collections } from "./db.ts";
import { sharesRouter } from "./shares.ts";
import { subtasksRouter } from "./subtasks.ts";
import { tasksRouter } from "./tasks.ts";
import { HttpError } from "./validation.ts";

export function createApp(collections: Collections, jwtSecret: string): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter(collections.users, jwtSecret));
  app.use("/api/tasks", requireUser(jwtSecret), tasksRouter(collections), subtasksRouter(collections));
  app.use("/api/shares", requireUser(jwtSecret), sharesRouter(collections));
  app.use("/api/bot", requireUser(jwtSecret), botRouter(collections.tasks));
  app.use(() => {
    throw new HttpError(404, "This address does not exist");
  });
  app.use(handleError);
  return app;
}

function handleError(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (isBodyError(error)) {
    res.status(error.status).json({ error: `The request body cannot be read: ${error.message}` });
  } else {
    console.error(error);
    res.status(500).json({ error: "Something went wrong on the server" });
  }
}

/** express.json() marks its errors with `expose`. Other libraries' errors can also carry a status. */
function isBodyError(error: unknown): error is Error & { status: number } {
  return error instanceof Error && "expose" in error && error.expose === true;
}
