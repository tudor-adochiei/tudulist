export const TITLE_MAX_LENGTH = 100;
export const PASSWORD_MIN_LENGTH = 8;
export const QUESTION_MAX_LENGTH = 500;

export const CATEGORIES = ["Work", "Personal", "Shopping"] as const;
export type Category = (typeof CATEGORIES)[number];

export const STATUSES = ["pending", "completed"] as const;
export type Status = (typeof STATUSES)[number];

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

/** The fields a person fills in. */
export interface TaskFields {
  title: string;
  category: Category;
  /** "YYYY-MM-DD" */
  deadline: string | null;
  recurrence: Recurrence;
}

/** What the add form and an imported file produce. */
export type TaskDraft = TaskFields & { status: Status };

export interface Task extends TaskDraft {
  /** A UUID made in the browser. */
  id: string;
  ownerId: string;
  position: number;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

export type TaskPatch = Partial<TaskDraft & Pick<Task, "position">>;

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
