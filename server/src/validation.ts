import {
  CATEGORIES,
  NOTES_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PERMISSIONS,
  PRIORITIES,
  RECURRENCES,
  STATUSES,
  TAG_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type Category,
  type Permission,
  type Priority,
  type Recurrence,
  type Status,
  type Subtask,
  type SubtaskPatch,
  type Task,
  type TaskPatch,
} from "../../shared/types.ts";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Credentials {
  email: string;
  password: string;
}

export interface ShareRequest {
  email: string;
  permission: Permission;
}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 254;

export function parseObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new HttpError(400, "The request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}

export function parseString(value: unknown, name: string): string {
  if (typeof value !== "string") throw new HttpError(400, `${name} must be a string`);
  return value;
}

/** Whose list a request is about. When it does not say, it is the person's own. */
export function parseOwnerId(value: unknown, userId: string): string {
  return value === undefined ? userId : parseString(value, "ownerId");
}

/** Accepts only days that exist: "2026-02-30" is refused. */
export function parseDate(value: unknown, name: string): string {
  const date = parseString(value, name);
  if (!DATE.test(date) || !isSameInstant(`${date}T00:00:00.000Z`)) {
    throw new HttpError(400, `${name} must be a real date written as YYYY-MM-DD`);
  }
  return date;
}

export function parseRegistration(body: unknown): Credentials {
  const credentials = parseLogin(body);
  if (credentials.password.length < PASSWORD_MIN_LENGTH) {
    throw new HttpError(400, `The password must have at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  return credentials;
}

export function parseLogin(body: unknown): Credentials {
  const input = parseObject(body);
  return { email: parseEmail(input.email), password: parseString(input.password, "password") };
}

export function parseShareRequest(body: unknown): ShareRequest {
  const input = parseObject(body);
  return {
    email: parseEmail(input.email),
    permission: parseOneOf(input.permission, PERMISSIONS, "permission"),
  };
}

export function parseTask(body: unknown): Task {
  const input = parseObject(body);
  return {
    id: parseUuid(input.id, "id"),
    ownerId: parseString(input.ownerId, "ownerId"),
    title: parseTitle(input.title),
    notes: parseNotes(input.notes),
    priority: parsePriority(input.priority),
    tags: parseTags(input.tags),
    subtasks: parseSubtasks(input.subtasks),
    category: parseCategory(input.category),
    status: parseStatus(input.status),
    recurrence: parseRecurrence(input.recurrence),
    deadline: parseDeadline(input.deadline),
    position: parsePosition(input.position),
    createdAt: parseTimestamp(input.createdAt, "createdAt"),
  };
}

const patchParsers: { [Field in keyof Required<TaskPatch>]: (value: unknown) => Task[Field] } = {
  title: parseTitle,
  notes: parseNotes,
  priority: parsePriority,
  tags: parseTags,
  category: parseCategory,
  status: parseStatus,
  recurrence: parseRecurrence,
  deadline: parseDeadline,
  position: parsePosition,
};

export function parseTaskPatch(body: unknown): TaskPatch {
  const fields = Object.entries(parseObject(body));
  if (fields.length === 0) throw new HttpError(400, "There is nothing to change");
  return Object.fromEntries(
    fields.map(([name, value]) => [name, parsePatchField(name, value)]),
  ) as TaskPatch;
}

function parsePatchField(name: string, value: unknown): unknown {
  if (!Object.hasOwn(patchParsers, name)) throw new HttpError(400, `${name} cannot be changed`);
  return patchParsers[name as keyof TaskPatch](value);
}

function parseTitle(value: unknown): string {
  const title = parseString(value, "title").trim();
  if (title === "" || title.length > TITLE_MAX_LENGTH) {
    throw new HttpError(400, `The title must have between 1 and ${TITLE_MAX_LENGTH} characters`);
  }
  return title;
}

function parseNotes(value: unknown): string {
  const notes = parseString(value, "notes");
  if (notes.length > NOTES_MAX_LENGTH) {
    throw new HttpError(400, `The notes must have at most ${NOTES_MAX_LENGTH} characters`);
  }
  return notes;
}

function parsePriority(value: unknown): Priority {
  return parseOneOf(value, PRIORITIES, "priority");
}

function parseList(value: unknown, name: string): unknown[] {
  if (!Array.isArray(value)) throw new HttpError(400, `${name} must be a list`);
  return value;
}

function parseTags(value: unknown): string[] {
  return parseList(value, "tags").map(parseTag);
}

function parseTag(value: unknown): string {
  const tag = parseString(value, "tag").trim();
  if (tag === "" || tag.length > TAG_MAX_LENGTH) {
    throw new HttpError(400, `A tag must have between 1 and ${TAG_MAX_LENGTH} characters`);
  }
  return tag;
}

function parseSubtasks(value: unknown): Subtask[] {
  return parseList(value, "subtasks").map(parseSubtask);
}

export function parseSubtask(value: unknown): Subtask {
  const { id, title, done } = parseObject(value);
  return { id: parseUuid(id, "id"), title: parseTitle(title), done: parseBoolean(done, "done") };
}

export function parseSubtaskPatch(body: unknown): SubtaskPatch {
  return { done: parseBoolean(parseObject(body).done, "done") };
}

function parseBoolean(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new HttpError(400, `${name} must be true or false`);
  return value;
}

function parseCategory(value: unknown): Category {
  return parseOneOf(value, CATEGORIES, "category");
}

function parseStatus(value: unknown): Status {
  return parseOneOf(value, STATUSES, "status");
}

function parseRecurrence(value: unknown): Recurrence {
  return parseOneOf(value, RECURRENCES, "recurrence");
}

function parseDeadline(value: unknown): string | null {
  return value === null ? null : parseDate(value, "deadline");
}

function parsePosition(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new HttpError(400, "position must be a number");
  }
  return value;
}

function parseEmail(value: unknown): string {
  const email = parseString(value, "email").trim().toLowerCase();
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL.test(email)) {
    throw new HttpError(400, "Enter a valid email address");
  }
  return email;
}

function parseUuid(value: unknown, name: string): string {
  const uuid = parseString(value, name);
  if (!UUID.test(uuid)) throw new HttpError(400, `${name} must be a UUID`);
  return uuid;
}

function parseTimestamp(value: unknown, name: string): string {
  const timestamp = parseString(value, name);
  if (!isSameInstant(timestamp)) {
    throw new HttpError(400, `${name} must look like 2026-12-31T09:30:00.000Z`);
  }
  return timestamp;
}

/** True when the text is exactly what Date writes back, so nothing rolled over or was guessed. */
function isSameInstant(timestamp: string): boolean {
  const date = new Date(timestamp);
  return !Number.isNaN(date.getTime()) && date.toISOString() === timestamp;
}

function parseOneOf<Option extends string>(
  value: unknown,
  options: readonly Option[],
  name: string,
): Option {
  const match = options.find((option) => option === value);
  if (match === undefined) throw new HttpError(400, `${name} must be one of: ${options.join(", ")}`);
  return match;
}
