import type {
  BotAnswer,
  BotQuestion,
  Permission,
  Session,
  Share,
  Shares,
  Subtask,
  SubtaskPatch,
  Task,
  TaskPatch,
} from "../../../shared/types.ts";
import { today } from "./dates.ts";
import { loadSession } from "./session.ts";

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

/** Our API always answers { error }; a proxy in front of an API that is down does not. */
async function readErrorMessage(response: Response): Promise<string> {
  if (response.headers.get("Content-Type")?.includes("application/json")) {
    const body = (await response.json()) as { error: string };
    return body.error;
  }
  return "The server is not answering. Try again in a moment.";
}

function buildHeaders(): Headers {
  const headers = new Headers({ "Content-Type": "application/json" });
  const session = loadSession();
  if (session) headers.set("Authorization", `Bearer ${session.token}`);
  return headers;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: buildHeaders(),
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new ApiRequestError(response.status, await readErrorMessage(response));
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function register(email: string, password: string): Promise<Session> {
  return request("POST", "/auth/register", { email, password });
}

export function login(email: string, password: string): Promise<Session> {
  return request("POST", "/auth/login", { email, password });
}

export function fetchTasks(ownerId: string): Promise<Task[]> {
  return request("GET", `/tasks?ownerId=${encodeURIComponent(ownerId)}`);
}

export function createTask(task: Task): Promise<Task> {
  return request("POST", "/tasks", task);
}

export function patchTask(id: string, patch: TaskPatch): Promise<Task> {
  return request("PATCH", `/tasks/${id}`, patch);
}

export function deleteTask(id: string): Promise<void> {
  return request("DELETE", `/tasks/${id}`);
}

export function createSubtask(taskId: string, subtask: Subtask): Promise<Subtask> {
  return request("POST", `/tasks/${taskId}/subtasks`, subtask);
}

export function patchSubtask(taskId: string, subtaskId: string, patch: SubtaskPatch): Promise<void> {
  return request("PATCH", `/tasks/${taskId}/subtasks/${subtaskId}`, patch);
}

export function deleteSubtask(taskId: string, subtaskId: string): Promise<void> {
  return request("DELETE", `/tasks/${taskId}/subtasks/${subtaskId}`);
}

export function fetchShares(): Promise<Shares> {
  return request("GET", "/shares");
}

export function createShare(email: string, permission: Permission): Promise<Share> {
  return request("POST", "/shares", { email, permission });
}

export function deleteShare(id: string): Promise<void> {
  return request("DELETE", `/shares/${id}`);
}

export function askTudor(question: string): Promise<BotAnswer> {
  const body: BotQuestion = { question, today: today() };
  return request("POST", "/bot", body);
}
