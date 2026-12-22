import {
  CATEGORIES,
  NEW_TASK,
  NOTES_MAX_LENGTH,
  PRIORITIES,
  RECURRENCES,
  STATUSES,
  TITLE_MAX_LENGTH,
  type Subtask,
  type TaskDraft,
} from "../../../shared/types.ts";
import { parseTags, tagsProblem } from "./tags.ts";

const COLUMNS = ["title", "notes", "category", "priority", "tags", "deadline", "recurrence", "status", "subtasks"] as const;
type Column = (typeof COLUMNS)[number];
type RawTask = Partial<Record<Column, unknown>>;

const BOM = "\uFEFF";

export function toCsv(tasks: TaskDraft[]): string {
  const rows = tasks.map((task) => COLUMNS.map((column) => writeCell(cellText(task, column))));
  return BOM + [COLUMNS, ...rows].map((cells) => cells.join(",") + "\r\n").join("");
}

function cellText(task: TaskDraft, column: Column): string {
  if (column === "tags") return task.tags.join(", ");
  if (column === "subtasks") return task.subtasks.map(({ title, done }) => `[${done ? "x" : " "}] ${title}`).join("\n");
  return task[column] ?? "";
}

export function toJson(tasks: TaskDraft[]): string {
  const drafts = tasks.map(({ title, notes, category, priority, tags, deadline, recurrence, status, subtasks }) => ({
    title,
    notes,
    category,
    priority,
    tags,
    subtasks: subtasks.map((subtask) => ({ title: subtask.title, done: subtask.done })),
    deadline,
    recurrence,
    status,
  }));
  return JSON.stringify(drafts, null, 2);
}

export function parseTasksFile(name: string, text: string): TaskDraft[] {
  const content = text.startsWith(BOM) ? text.slice(BOM.length) : text;
  const lowerName = name.toLowerCase();
  if (lowerName.endsWith(".csv")) return parseCsvTasks(content);
  if (lowerName.endsWith(".json")) return parseJsonTasks(content);
  throw new Error("Choose a .csv or a .json file.");
}

function parseCsvTasks(text: string): TaskDraft[] {
  const [firstRow = [], ...rows] = parseCsv(text, separatorOf(text));
  const header = firstRow.map((name) => name.trim().toLowerCase());
  if (!header.includes("title")) {
    throw new Error(`The first row must name the columns. "title" is needed, the others can be ${COLUMNS.slice(1).join(", ")}.`);
  }
  return rows.flatMap((cells, index) => {
    if (cells.every((cell) => cell === "")) return [];
    // The header is row 1 in a spreadsheet, so the first task is row 2.
    return [readTask(readCells(header, cells), index + 2)];
  });
}

/** Excel writes semicolons where the comma is the decimal sign, as in Romania. */
function separatorOf(text: string): "," | ";" {
  const [firstLine = ""] = text.split("\n", 1);
  return firstLine.includes(";") ? ";" : ",";
}

function parseJsonTasks(text: string): TaskDraft[] {
  const items = parseJson(text);
  if (!Array.isArray(items)) throw new Error("The JSON file must contain a list of tasks.");
  return items.map((item: unknown, index) => {
    if (typeof item !== "object" || item === null) throw rowError(index + 1, "this is not a task");
    return readTask(item, index + 1);
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
}

/** Only the cells that say something. The rest stays as in a new task. */
function readCells(header: string[], cells: string[]): RawTask {
  const task: RawTask = {};
  for (const column of COLUMNS) {
    const text = unescapeFormula(cells[header.indexOf(column)] ?? "");
    if (text !== "") task[column] = readCell(column, text);
  }
  return task;
}

function readCell(column: Column, text: string): unknown {
  if (column === "tags") return parseTags(text);
  if (column === "subtasks") return parseSubtaskLines(text);
  if (column === "deadline") return toIsoDate(text);
  return text;
}

/** Excel in Romanian saves 2026-12-24 as 24.12.2026. */
function toIsoDate(text: string): string {
  return text.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, "$3-$2-$1");
}

/** One line for each subtask, as cellText writes them: "[x] Milk" is done, "[ ] Bread" is not. */
function parseSubtaskLines(text: string): Omit<Subtask, "id">[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line !== "")
    .map((line) => ({ title: line.replace(/^\[[x ]\] /, ""), done: line.startsWith("[x] ") }));
}

function readTask(given: RawTask, row: number): TaskDraft {
  const raw = { ...NEW_TASK, ...given };
  return {
    title: readTitle("title", raw.title, row),
    notes: readNotes(raw.notes, row),
    priority: readChoice("priority", PRIORITIES, raw.priority, row),
    tags: readTags(raw.tags, row),
    subtasks: readSubtasks(raw.subtasks, row),
    category: readChoice("category", CATEGORIES, raw.category, row),
    deadline: readDeadline(raw.deadline, row),
    recurrence: readChoice("recurrence", RECURRENCES, raw.recurrence, row),
    status: readChoice("status", STATUSES, raw.status, row),
  };
}

function readTitle(name: string, value: unknown, row: number): string {
  if (typeof value !== "string" || value.trim() === "") throw rowError(row, `the ${name} is empty`);
  const title = value.trim();
  if (title.length > TITLE_MAX_LENGTH) {
    throw rowError(row, `the ${name} is longer than ${TITLE_MAX_LENGTH} characters`);
  }
  return title;
}

function readNotes(value: unknown, row: number): string {
  if (typeof value !== "string" || value.length > NOTES_MAX_LENGTH) {
    throw rowError(row, `the notes must be text of at most ${NOTES_MAX_LENGTH} characters`);
  }
  return value.trim();
}

function readTags(value: unknown, row: number): string[] {
  if (!Array.isArray(value) || !value.every((tag) => typeof tag === "string")) {
    throw rowError(row, "the tags must be a list of words");
  }
  const tags = parseTags(value.join(","));
  const problem = tagsProblem(tags);
  if (problem) throw rowError(row, problem);
  return tags;
}

function readSubtasks(value: unknown, row: number): Subtask[] {
  if (!Array.isArray(value)) throw rowError(row, "the subtasks must be a list");
  return value.map((item: unknown) => readSubtask(item, row));
}

function readSubtask(value: unknown, row: number): Subtask {
  if (typeof value !== "object" || value === null) throw rowError(row, "this is not a subtask");
  const { title, done } = value as Partial<Record<keyof Subtask, unknown>>;
  if (typeof done !== "boolean") throw rowError(row, '"done" must be true or false for each subtask');
  return { id: crypto.randomUUID(), title: readTitle("subtask title", title, row), done };
}

function readDeadline(value: unknown, row: number): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || !isDate(value)) {
    throw rowError(row, "the deadline must be a real date like 2026-12-31, or empty");
  }
  return value;
}

function readChoice<T extends string>(
  column: Column,
  choices: readonly T[],
  value: unknown,
  row: number,
): T {
  const choice = choices.find((option) => option === value);
  if (!choice) throw rowError(row, `the ${column} must be one of ${choices.join(", ")}`);
  return choice;
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function rowError(row: number, problem: string): Error {
  return new Error(`Row ${row}: ${problem}`);
}

function writeCell(value: string): string {
  const cell = escapeFormula(value);
  return /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

/** Spreadsheets run a cell that starts with = + - @ as a formula; an apostrophe makes it text. */
function escapeFormula(value: string): string {
  return /^'*[=+\-@]/.test(value) ? `'${value}` : value;
}

function unescapeFormula(cell: string): string {
  return /^'+[=+\-@]/.test(cell) ? cell.slice(1) : cell;
}

function parseCsv(text: string, separator: "," | ";"): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    const next = text.charAt(i + 1);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (next === '"') cell += text.charAt(++i);
      else quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && next === "\n") i++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted) throw new Error("The CSV file ends in the middle of a quoted cell.");
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows;
}
