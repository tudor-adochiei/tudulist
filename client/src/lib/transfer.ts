import {
  CATEGORIES,
  RECURRENCES,
  STATUSES,
  TITLE_MAX_LENGTH,
  type TaskDraft,
} from "../../../shared/types.ts";

const COLUMNS = ["title", "category", "deadline", "recurrence", "status"] as const;
type Column = (typeof COLUMNS)[number];
type RawTask = Partial<Record<Column, unknown>>;

const BOM = "\uFEFF";

export function toCsv(tasks: TaskDraft[]): string {
  const rows = tasks.map((task) => COLUMNS.map((column) => writeCell(task[column] ?? "")));
  return BOM + [COLUMNS, ...rows].map((cells) => cells.join(",") + "\r\n").join("");
}

export function toJson(tasks: TaskDraft[]): string {
  const drafts: TaskDraft[] = tasks.map(({ title, category, deadline, recurrence, status }) => ({
    title,
    category,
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
  const [header = [], ...rows] = parseCsv(text);
  const positions = findColumns(header);
  return rows.flatMap((cells, index) => {
    if (cells.every((cell) => cell === "")) return [];
    // The header is row 1 in a spreadsheet, so the first task is row 2.
    return [readTask(readCells(cells, positions), index + 2)];
  });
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

function findColumns(header: string[]): Record<Column, number> {
  const names = header.map((name) => name.trim().toLowerCase());
  const missing = COLUMNS.find((column) => !names.includes(column));
  if (missing) {
    throw new Error(`The column "${missing}" is missing. The first row must be ${COLUMNS.join(",")}.`);
  }
  return Object.fromEntries(
    COLUMNS.map((column) => [column, names.indexOf(column)]),
  ) as Record<Column, number>;
}

function readCells(cells: string[], positions: Record<Column, number>): RawTask {
  const read = (column: Column) => unescapeFormula(cells[positions[column]] ?? "");
  return {
    title: read("title"),
    category: read("category"),
    deadline: read("deadline") || null,
    recurrence: read("recurrence"),
    status: read("status"),
  };
}

function readTask(raw: RawTask, row: number): TaskDraft {
  return {
    title: readTitle(raw.title, row),
    category: readChoice("category", CATEGORIES, raw.category, row),
    deadline: readDeadline(raw.deadline, row),
    recurrence: readChoice("recurrence", RECURRENCES, raw.recurrence, row),
    status: readChoice("status", STATUSES, raw.status, row),
  };
}

function readTitle(value: unknown, row: number): string {
  if (typeof value !== "string" || value.trim() === "") throw rowError(row, "the title is empty");
  const title = value.trim();
  if (title.length > TITLE_MAX_LENGTH) {
    throw rowError(row, `the title is longer than ${TITLE_MAX_LENGTH} characters`);
  }
  return title;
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

function parseCsv(text: string): string[][] {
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
    } else if (char === ",") {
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
