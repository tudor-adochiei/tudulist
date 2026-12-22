export const TITLE_MAX_LENGTH = 100;
export const NOTES_MAX_LENGTH = 2000;
export const TAG_MAX_LENGTH = 30;
export const PASSWORD_MIN_LENGTH = 8;
export const QUESTION_MAX_LENGTH = 500;

export const CATEGORIES = ["Work", "Personal", "Shopping"] as const;
export type Category = (typeof CATEGORIES)[number];

export const STATUSES = ["pending", "completed"] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ["none", "low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const RECURRENCES = ["none", "daily", "weekly"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export const PERMISSIONS = ["read", "edit"] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface User {
  id: string;
  email: string;
}

export interface Session {
  token: string;
  user: User;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

/** The fields a person fills in. */
export interface TaskFields {
  title: string;
  notes: string;
  category: Category;
  priority: Priority;
  tags: string[];
  /** "YYYY-MM-DD" */
  deadline: string | null;
  recurrence: Recurrence;
}

/** What the add form and an imported file produce. */
export type TaskDraft = TaskFields & { status: Status; subtasks: Subtask[] };

/** What a new task starts with, in the form, in the API and in an imported file. Only the title has to be given. */
export const NEW_TASK: Omit<TaskDraft, "title"> = {
  notes: "",
  category: "Personal",
  priority: "none",
  tags: [],
  deadline: null,
  recurrence: "none",
  status: "pending",
  subtasks: [],
};

export interface Task extends TaskDraft {
  /** A UUID. The app makes it in the browser, so that a task can start offline. */
  id: string;
  ownerId: string;
  position: number;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

/** Subtasks are not here: each one is added, ticked and deleted by its own request. */
export type TaskPatch = Partial<TaskFields & Pick<Task, "status" | "position">>;

export type SubtaskPatch = Pick<Subtask, "done">;

export interface Share {
  id: string;
  owner: User;
  guest: User;
  permission: Permission;
}

export interface Shares {
  granted: Share[];
  received: Share[];
}

export interface BotQuestion {
  question: string;
  /** The person's local date, "YYYY-MM-DD". */
  today: string;
}

export interface BotAnswer {
  reply: string;
}
