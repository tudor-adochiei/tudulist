// Drives the whole app in a browser. Needs the API on :3000 and the client on :5173. Run: npm run e2e
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { chromium, type BrowserContextOptions, type Locator, type Page } from "playwright";
import type { Session, SubtaskPatch, Task, TaskPatch } from "../shared/types.ts";

const APP = "http://localhost:5173";
const API = "http://localhost:3000/api";
const SHOTS = process.env.SHOTS_DIR ?? `${tmpdir()}/tudulist-shots`;
const EMAIL = `e2e-${Date.now()}@example.com`;
const PASSWORD = "parola-buna-1";

/** "YYYY-MM-DD" in the local time zone. */
function toDay(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

/** `days` from today. */
function day(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDay(date);
}

/** The first day of the month that is `months` from this one. */
function firstOfMonth(months: number): string {
  const date = new Date();
  return toDay(new Date(date.getFullYear(), date.getMonth() + months, 1));
}

mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const problems: string[] = [];
let offline = false;
const page = watched(await context.newPage());

/** Its errors fail the last check. */
function watched(target: Page): Page {
  target.setDefaultTimeout(8000);
  target.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  target.on("console", (message) => {
    if (message.type() !== "error") return;
    if (offline && /net::ERR_|Failed to load resource|\[vite\]|Vite server/.test(message.text())) return;
    problems.push(`console: ${message.text()} (${message.location().url})`);
  });
  return target;
}

async function check(name: string, run: () => Promise<void>) {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (error) {
    console.log(`FAIL  ${name}`);
    console.error(error);
    if (problems.length > 0) console.error("Browser errors so far:\n" + problems.join("\n"));
    await page.screenshot({ path: `${SHOTS}/failure.png` });
    await browser.close();
    process.exit(1);
  }
}

let session: Session;

/** A new browser that knows nothing but the log-in. It has not opened the app yet. */
async function newBrowser(options: BrowserContextOptions, person = session): Promise<Page> {
  const other = await browser.newContext(options);
  await other.addInitScript((saved) => localStorage.setItem("tudulist-session", saved), JSON.stringify(person));
  return watched(await other.newPage());
}

async function serverTasks(): Promise<Task[]> {
  const response = await fetch(`${API}/tasks?ownerId=${session.user.id}`, { headers: { Authorization: `Bearer ${session.token}` } });
  assert.equal(response.status, 200);
  return response.json();
}

/** Waits until the outbox has reached the server. */
async function onServer(what: string, holds: (tasks: Task[]) => boolean): Promise<Task[]> {
  const deadline = Date.now() + 8000;
  let tasks = await serverTasks();
  while (!holds(tasks)) {
    assert.ok(Date.now() < deadline, `never reached the server: ${what}. It has: ${JSON.stringify(tasks)}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
    tasks = await serverTasks();
  }
  return tasks;
}

async function pathOf(title: string): Promise<string> {
  const task = (await serverTasks()).find((one) => one.title === title);
  assert.ok(task, `"${title}" is not on the server`);
  return `/tasks/${task.id}`;
}

/** A change made on another device, which this page has not seen yet. */
async function changeElsewhere(path: string, patch: TaskPatch | SubtaskPatch) {
  const response = await fetch(API + path, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${session.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  assert.ok(response.ok, `the other device got ${response.status}`);
}

/** The page also does this by itself every 30 seconds. */
const refresh = () => page.evaluate(() => window.dispatchEvent(new Event("online")));

/** The person comes back to the window from another one. */
const comeBack = (target: Page) => target.evaluate(() => window.dispatchEvent(new Event("focus")));

const button = (name: string) => page.getByRole("button", { name, exact: true });
/** List, Calendar, Matrix or Focus. */
const open = (screen: string) => page.getByRole("link", { name: screen, exact: true }).click();
const checkbox = (title: string) => page.getByRole("checkbox", { name: title, exact: true });
const item = (title: string) => page.getByRole("listitem").filter({ has: checkbox(title) });
/** A part of the list, by its heading. */
const section = (heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
const visible = (target: Locator) => target.waitFor({ state: "visible" });
const gone = (target: Locator) => target.waitFor({ state: "detached" });

async function openAddForm() {
  if (await button("Add a task").isVisible()) await button("Add a task").click();
}

async function addTask(title: string, options: { category?: string; deadline?: string; repeats?: string } = {}) {
  await openAddForm();
  await page.getByLabel("Task", { exact: true }).fill(title);
  if (options.category) await page.getByLabel("Category", { exact: true }).selectOption({ label: options.category });
  await page.getByLabel("Deadline", { exact: true }).fill(options.deadline ?? "");
  if (options.repeats) await page.getByLabel("Repeats", { exact: true }).selectOption({ label: options.repeats });
  await button("Add task").click();
  await visible(checkbox(title).first());
  // The form stays open for the next task. An edit form has a Cancel button too, so only one may be open.
  await button("Cancel").click();
}

/** The titles on the page, from top to bottom. */
function shownTitles(): Promise<string[]> {
  return page.getByRole("listitem").getByRole("checkbox").evaluateAll((boxes) =>
    boxes.map((box) => box.getAttribute("aria-label") ?? (box as HTMLInputElement).labels?.[0]?.textContent?.trim() ?? "").filter((name) => !name.startsWith("Subtask ")),
  );
}

async function assertOrder(what: string, expected: string[]) {
  const wanted = expected.join(" | ");
  const deadline = Date.now() + 8000;
  let shown = "";
  do {
    shown = (await shownTitles()).filter((title) => expected.includes(title)).join(" | ");
    if (shown === wanted) return;
    await page.waitForTimeout(50);
  } while (Date.now() < deadline);
  assert.equal(shown, wanted, what);
}

async function isStruckThrough(title: string): Promise<boolean> {
  return item(title).first().evaluate((li) =>
    [li, ...li.querySelectorAll("*")].some((element) => getComputedStyle(element).textDecorationLine.includes("line-through")),
  );
}

await check("log-in page, then create an account", async () => {
  await page.goto(APP);
  await visible(button("Log in"));
  await page.screenshot({ path: `${SHOTS}/1-login.png` });
  await button("Create an account").click();
  await page.getByLabel("Email", { exact: true }).fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await button("Create account").click();
  await visible(button("Log out"));
  const response = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  assert.equal(response.status, 200);
  session = await response.json();
});

await check("an empty title, and one over 100 characters, are refused in the form", async () => {
  const field = page.getByLabel("Task", { exact: true });
  await visible(page.getByText("Nothing to do yet"));
  await openAddForm();
  await button("Add task").click();
  await visible(page.getByText("Write what you have to do."));
  await field.fill("   ");
  await button("Add task").click();
  await field.fill("a".repeat(101));
  await visible(page.getByText("101/100"));
  await button("Add task").click();
  await visible(page.getByText("Use at most 100 characters."));
  assert.equal(await page.getByRole("listitem").getByRole("checkbox").count(), 0);
  assert.equal((await serverTasks()).length, 0);
});

await check("add tasks in every category", async () => {
  await addTask("Buy milk", { category: "Shopping" });
  await addTask("Plan the trip", { category: "Personal", deadline: day(5) });
  await addTask("Write the report", { category: "Work", deadline: day(0) });
  await addTask("Call the bank", { category: "Personal", deadline: day(-1) });
  const tasks = await onServer("four tasks", (all) => all.length === 4);
  const categories = Object.fromEntries(tasks.map((task) => [task.title, task.category]));
  assert.deepEqual(categories, { "Buy milk": "Shopping", "Plan the trip": "Personal", "Write the report": "Work", "Call the bank": "Personal" });
});

await check("a task due today is under Due today, a late one says Overdue", async () => {
  const heading = page.getByRole("heading", { name: "Due today" });
  await visible(heading);
  const first = heading.locator("xpath=following::li[1]");
  await visible(first.getByRole("checkbox", { name: "Write the report", exact: true }));
  const overdue = item("Call the bank").getByText("Overdue");
  await visible(overdue);
  const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
  assert.notEqual(await background(overdue), await background(item("Write the report").getByText("Today")), "the overdue date has no colour of its own");
  assert.equal(await item("Plan the trip").getByText("Overdue").count(), 0);
  assert.equal(await item("Write the report").first().getByText("Overdue").count(), 0);
});

await check("every task shows its edit, delete and drag buttons without pointing at it", async () => {
  await page.mouse.move(0, 0);
  for (const title of ["Buy milk", "Write the report", "Plan the trip", "Call the bank"]) {
    for (const action of ["Edit", "Delete", "Reorder"]) {
      const opacity = await button(`${action} ${title}`).evaluate((element) => getComputedStyle(element).opacity);
      assert.equal(opacity, "1", `${action} ${title} is hidden`);
    }
  }
});

await check("completing a task changes the counter and strikes it through", async () => {
  await visible(page.getByText("4 pending"));
  await visible(page.getByText("0 completed"));
  assert.equal(await isStruckThrough("Buy milk"), false);
  // At once, not only when the browser has saved it.
  const tickedAtOnce = await checkbox("Buy milk").evaluate((box: HTMLInputElement) => {
    box.click();
    return document.querySelector<HTMLInputElement>('input[aria-label="Buy milk"]')?.checked;
  });
  assert.equal(tickedAtOnce, true);
  await visible(page.getByText("3 pending"));
  await visible(page.getByText("1 completed"));
  assert.equal(await checkbox("Buy milk").isChecked(), true);
  assert.equal(await isStruckThrough("Buy milk"), true);
  const faded = await item("Buy milk").getByText("Shopping").evaluate((label) => getComputedStyle(label.closest("div.grayscale") ?? label).filter);
  assert.equal(faded, "grayscale(1)");
  await visible(section("Completed tasks").getByRole("checkbox", { name: "Buy milk", exact: true }));
  assert.equal(await section("Completed tasks").getByRole("checkbox").count(), 1);
  await onServer("Buy milk completed", (all) => all.some((task) => task.title === "Buy milk" && task.status === "completed"));
});

await check("filters show pending or completed tasks", async () => {
  await button("Completed").click();
  assert.equal(await button("Completed").getAttribute("aria-pressed"), "true");
  await gone(checkbox("Call the bank"));
  assert.deepEqual([...new Set(await shownTitles())], ["Buy milk"]);
  await button("Pending").click();
  await gone(checkbox("Buy milk"));
  assert.deepEqual((await shownTitles()).toSorted(), ["Call the bank", "Plan the trip", "Write the report"]);
  await button("All").click();
  await visible(checkbox("Buy milk"));
});

await check("sort by deadline, and by creation date", async () => {
  const sort = page.getByLabel("Sort by");
  await sort.selectOption({ label: "Deadline" });
  await assertOrder("by deadline, tasks without one last", ["Call the bank", "Plan the trip", "Buy milk"]);
  await sort.selectOption({ label: "Creation date" });
  const shown = (await shownTitles()).filter((title) => title !== "Write the report");
  const oldestFirst = ["Buy milk", "Plan the trip", "Call the bank"];
  assert.ok([oldestFirst.join(), oldestFirst.toReversed().join()].includes(shown.join()), `by creation date: ${shown}`);
  await sort.selectOption({ label: "My order" });
});

await check("edit a task", async () => {
  await button("Edit Plan the trip").click();
  await page.getByLabel("Edit task", { exact: true }).fill("Plan the trip to Brașov");
  await page.getByLabel("Edit category", { exact: true }).selectOption({ label: "Work" });
  await page.getByLabel("Edit deadline", { exact: true }).fill(day(6));
  await page.getByLabel("Edit priority", { exact: true }).selectOption({ label: "Medium" });
  await page.getByLabel("Edit tags", { exact: true }).fill("travel, winter");
  await page.getByLabel("Edit notes", { exact: true }).fill("Ask about the tyres");
  await button("Save").click();
  await visible(checkbox("Plan the trip to Brașov"));
  await onServer("the edit", (all) =>
    all.some(
      (task) =>
        task.title === "Plan the trip to Brașov" &&
        isDeepStrictEqual(
          [task.category, task.deadline, task.priority, task.tags, task.notes],
          ["Work", day(6), "medium", ["travel", "winter"], "Ask about the tyres"],
        ),
    ),
  );
});

await check("a new task keeps its priority, tags and notes", async () => {
  await openAddForm();
  await page.getByLabel("Priority", { exact: true }).selectOption({ label: "High" });
  await page.getByLabel("Tags", { exact: true }).fill("#school #exam, school");
  await page.getByLabel("Notes", { exact: true }).fill(" Chapter 3\nChapter 4 ");
  await addTask("Study maths", { deadline: day(0) });
  for (const text of ["High", "#school", "#exam", "Chapter 4"]) await visible(item("Study maths").getByText(text));
  await onServer("the priority, tags and notes", (all) =>
    all.some(
      (task) =>
        task.title === "Study maths" &&
        isDeepStrictEqual([task.priority, task.tags, task.notes], ["high", ["school", "exam"], "Chapter 3\nChapter 4"]),
    ),
  );
});

await check("subtasks: add, tick and delete", async () => {
  const saved = (what: string, expected: [string, boolean][]) =>
    onServer(what, (all) => {
      const task = all.find((one) => one.title === "Study maths");
      return isDeepStrictEqual(task?.subtasks.map(({ title, done }) => [title, done]), expected);
    });
  const field = page.getByLabel("New subtask for Study maths");
  await button("Edit Study maths").click();
  await field.fill("Exercise 1");
  await page.keyboard.press("Enter");
  await visible(checkbox("Subtask Exercise 1"));
  assert.equal(await field.inputValue(), "");
  // Typed but not added: Save adds it too.
  await field.fill("Exercise 2");
  await button("Save").click();
  await saved("two subtasks", [["Exercise 1", false], ["Exercise 2", false]]);
  // The page has not seen this tick when it sends its own.
  const study = (await serverTasks()).find((task) => task.title === "Study maths")!;
  await changeElsewhere(`/tasks/${study.id}/subtasks/${study.subtasks[1]!.id}`, { done: true });
  await checkbox("Subtask Exercise 1").click();
  await saved("one tick from each device", [["Exercise 1", true], ["Exercise 2", true]]);
  await button("Edit Study maths").click();
  await button("Delete subtask Exercise 2").click();
  await button("Cancel").click();
  await saved("the deleted subtask", [["Exercise 1", true]]);
});

await check("search looks in titles, notes, tags and subtasks", async () => {
  const search = page.getByLabel("Search tasks");
  for (const words of ["MATHS", "chapter 3", "#exam", "exercise 1"]) {
    await search.fill(words);
    await gone(checkbox("Call the bank"));
    await visible(checkbox("Study maths"));
    await search.fill("");
    await visible(checkbox("Call the bank"));
  }
});

await check("a new task is shown even if the search would hide it", async () => {
  const search = page.getByLabel("Search tasks");
  await search.fill("maths");
  await gone(checkbox("Call the bank"));
  await addTask("Sleep early");
  assert.equal(await search.inputValue(), "");
  await button("Delete Sleep early").click();
  await gone(checkbox("Sleep early"));
  await onServer("the delete", (all) => !all.some((task) => task.title === "Sleep early"));
});

await check("sort by priority", async () => {
  await page.getByLabel("Sort by").selectOption({ label: "Priority" });
  await assertOrder("high before none", ["Study maths", "Write the report"]);
  await assertOrder("medium before none, completed last", ["Plan the trip to Brașov", "Call the bank", "Buy milk"]);
  await page.getByLabel("Sort by").selectOption({ label: "My order" });
});

await check("a deleted task can be put back exactly as it was", async () => {
  const before = (await serverTasks()).find((task) => task.title === "Study maths")!;
  assert.deepEqual([before.tags, before.subtasks.length], [["school", "exam"], 1]);
  await button("Delete Study maths").click();
  await gone(checkbox("Study maths"));
  await onServer("the delete", (all) => !all.some(({ id }) => id === before.id));
  await button("Undo").click();
  await visible(checkbox("Study maths"));
  await visible(checkbox("Subtask Exercise 1"));
  await gone(button("Undo"));
  await onServer("the same task", (all) => all.some((task) => isDeepStrictEqual(task, before)));
});

await check("a task deleted from its edit form comes back closed, and the focus stays on the page", async () => {
  const focused = () => page.evaluate(() => document.activeElement?.tagName);
  await button("Edit Study maths").click();
  await page.getByLabel("Edit task", { exact: true }).fill("Study something else");
  await button("Delete task").click();
  await gone(checkbox("Study maths"));
  assert.equal(await focused(), "MAIN");
  await button("Undo").click();
  await visible(button("Edit Study maths"));
  assert.equal(await button("Save").count(), 0);
  assert.equal(await focused(), "MAIN");
});

await check("the calendar and the matrix show a task in its place", async () => {
  await open("Calendar");
  const today = page.getByRole("cell").filter({ has: page.locator("[aria-current=date]") });
  await visible(today.getByText("Study maths"));
  await open("Matrix");
  const urgent = page.getByRole("region", { name: "Matrix" }).locator("section").filter({ hasText: "Urgent and important" });
  await visible(urgent.getByText("Study maths"));
  await open("List");
  await button("Delete Study maths").click();
  await onServer("the delete", (all) => !all.some((task) => task.title === "Study maths"));
});

await check("the calendar shows the tasks of a chosen day, and moves between months", async () => {
  // Written by the browser, because Node may punctuate a date differently.
  const written = (date: string, format: Intl.DateTimeFormatOptions) =>
    page.evaluate(([value, how]) => new Intl.DateTimeFormat("en-GB", how).format(new Date(`${value}T00:00:00`)), [date, format] as const);
  const fullDay = (date: string) => written(date, { weekday: "long", day: "numeric", month: "long" });
  const showsMonth = async (first: string) =>
    visible(page.getByRole("heading", { level: 1, name: await written(first, { month: "long", year: "numeric" }), exact: true }));
  const panel = async (date: string) => page.getByRole("heading", { level: 2, name: await fullDay(date), exact: true }).locator("xpath=..");

  await open("Calendar");
  await showsMonth(firstOfMonth(0));
  await visible((await panel(day(0))).getByText("Write the report"));

  if (!day(6).startsWith(day(0).slice(0, 7))) await button("Next month").click();
  await page.getByRole("button", { name: `${await fullDay(day(6))}, 1 task Plan the trip to Brașov`, exact: true }).click();
  await visible((await panel(day(6))).getByText("Plan the trip to Brașov"));
  assert.equal(await (await panel(day(6))).getByText("Write the report").count(), 0);

  await button("Today").click();
  await button("Next month").click();
  await showsMonth(firstOfMonth(1));
  await visible(await panel(firstOfMonth(1)));
  await button("Previous month").click();
  await button("Previous month").click();
  await showsMonth(firstOfMonth(-1));
  await button("Today").click();
  await showsMonth(firstOfMonth(0));
  await visible((await panel(day(0))).getByText("Write the report"));
  await open("List");
});

await check("Back returns to the list, and a reload stays on the same screen", async () => {
  const region = (name: string) => page.getByRole("region", { name, exact: true });
  await open("Calendar");
  await visible(region("Calendar"));
  await gone(checkbox("Call the bank"));
  await page.goBack();
  await visible(checkbox("Call the bank"));
  await gone(region("Calendar"));
  await open("Matrix");
  await visible(region("Matrix"));
  await page.reload();
  await visible(region("Matrix").getByText("Write the report"));
  await gone(checkbox("Call the bank"));
  await open("List");
});

await check("saving an edit sends only what changed, so a change from another device stays", async () => {
  const firstPatch = page.waitForRequest((request) => request.method() === "PATCH");
  await button("Edit Call the bank").click();
  await button("Save").click();
  // Nothing was changed, so the first request must come from the second visit to the form.
  await button("Edit Call the bank").click();
  await changeElsewhere(await pathOf("Call the bank"), { priority: "high" });
  await changeElsewhere(await pathOf("Buy milk"), { notes: "Two bottles" });
  await refresh();
  // The list has refreshed behind the form, which still says None.
  await visible(item("Buy milk").getByText("Two bottles"));
  await page.getByLabel("Edit notes", { exact: true }).fill("Ask about the card");
  await button("Save").click();
  assert.deepEqual((await firstPatch).postDataJSON(), { notes: "Ask about the card" });
  await onServer("both changes", (tasks) =>
    tasks.some((task) => task.title === "Call the bank" && task.priority === "high" && task.notes === "Ask about the card"),
  );
});

await check("an open edit form keeps its text when the sections change", async () => {
  const field = page.getByLabel("Edit task", { exact: true });
  await visible(page.getByRole("heading", { name: "Other pending tasks" }));
  await button("Edit Call the bank").click();
  await field.fill("Call the bank again");
  // The only task due today: without it, "Other pending tasks" is called "Pending tasks".
  await checkbox("Write the report").click();
  await visible(page.getByRole("heading", { name: "Pending tasks", exact: true }));
  assert.equal(await field.inputValue(), "Call the bank again");
  await button("Cancel").click();
  await checkbox("Write the report").click();
  await visible(page.getByRole("heading", { name: "Other pending tasks" }));
});

await check("a task keeps its place and its typed text until its edit form closes", async () => {
  const notes = page.getByLabel("Edit notes", { exact: true });
  const search = page.getByLabel("Search tasks");
  const dueToday = section("Due today");

  // Ticked before saving: a completed task is not due any more.
  await button("Edit Write the report").click();
  await notes.fill("Add the chart");
  await checkbox("Write the report").click();
  await onServer("the tick", (all) => all.some((task) => task.title === "Write the report" && task.status === "completed"));
  assert.equal(await notes.inputValue(), "Add the chart");
  await button("Save").click();
  await gone(dueToday);
  await checkbox("Write the report").click();
  await visible(dueToday.getByText("Add the chart"));

  // Neither the filter nor the search matches the task being edited.
  await button("Edit Call the bank").click();
  await notes.fill("Ask about the loan");
  await button("Completed").click();
  await search.fill("nothing like this");
  await gone(checkbox("Buy milk"));
  assert.equal(await notes.inputValue(), "Ask about the loan");
  await search.fill("");
  await button("All").click();

  // Another device moves the task to today.
  await changeElsewhere(await pathOf("Call the bank"), { deadline: day(0) });
  await changeElsewhere(await pathOf("Buy milk"), { notes: "Three bottles" });
  await refresh();
  await visible(item("Buy milk").getByText("Three bottles"));
  assert.equal(await dueToday.getByRole("checkbox", { name: "Call the bank", exact: true }).count(), 0);
  assert.equal(await notes.inputValue(), "Ask about the loan");
  await button("Save").click();
  await visible(dueToday.getByText("Ask about the loan"));
  await changeElsewhere(await pathOf("Call the bank"), { deadline: day(-1) });
  await refresh();
  await visible(item("Call the bank").getByText("Overdue"));
});

await check("text typed in an edit form survives a visit to the calendar", async () => {
  const notes = page.getByLabel("Edit notes", { exact: true });
  await button("Edit Call the bank").click();
  await notes.fill("Not saved yet");
  await open("Calendar");
  await visible(page.getByRole("table"));
  assert.equal(await notes.isVisible(), false);
  await open("List");
  assert.equal(await notes.inputValue(), "Not saved yet");
  await button("Cancel").click();
});

await check("the focus timer starts, pauses and resets", async () => {
  const clock = page.getByRole("timer");
  await open("Focus");
  await button("Start").click();
  await visible(clock.filter({ hasText: /^24:5\d$/ }));
  await button("Pause").click();
  const paused = await clock.textContent();
  await page.waitForTimeout(1200);
  assert.equal(await clock.textContent(), paused);
  await button("Reset").click();
  assert.equal(await clock.textContent(), "25:00");
});

await check("the timer keeps running on the other screens", async () => {
  const pill = page.getByRole("region", { name: "Focus timer" }).getByText(/^\d\d:\d\d$/);
  const secondsLeft = async (clock: Locator) => {
    const [minutes, seconds] = (await clock.innerText()).split(":").map(Number);
    return minutes! * 60 + seconds!;
  };
  await open("List");
  await gone(pill);
  await open("Focus");
  await button("Start").click();
  await open("List");
  await visible(checkbox("Call the bank"));
  const first = await secondsLeft(pill);
  await page.waitForTimeout(1200);
  const second = await secondsLeft(pill);
  assert.ok(second < first, `the timer stood still at ${second} seconds`);
  await button("Pause").click();
  await visible(button("Start"));
  await pill.click();
  const onFocusScreen = await secondsLeft(page.getByRole("timer"));
  assert.ok(second - onFocusScreen >= 0 && second - onFocusScreen <= 2, `${second} seconds in the list, ${onFocusScreen} on the Focus screen`);
  await button("Reset").click();
  await open("List");
  await gone(pill);
});

await check("delete a task", async () => {
  await button("Delete Buy milk").click();
  await gone(checkbox("Buy milk"));
  await onServer("the delete", (all) => all.length === 3 && !all.some((task) => task.title === "Buy milk"));
});

await check("reorder with the keyboard, and the order survives a reload", async () => {
  await addTask("Water the plants");
  const before = await onServer("the new task", (all) => all.some((task) => task.title === "Water the plants"));
  const rest = before.filter((task) => task.deadline !== day(0));
  const [moved, target] = [rest.at(-1)!, rest.at(-2)!];
  await assertOrder("the order before moving", rest.map((task) => task.title));
  const handle = button(`Reorder ${moved.title}`);
  const announced = (text: string) =>
    page.waitForFunction((part) => [...document.querySelectorAll("[id^=DndLiveRegion]")].some((region) => region.textContent?.includes(part)), text);
  await handle.focus();
  await page.keyboard.press("Space");
  await announced(moved.title);
  // The sensor starts listening for arrows just after it picks the task up.
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-pressed") === "true");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowUp");
  await announced(target.title);
  await page.keyboard.press("Space");
  const wanted = [...rest.slice(0, -2), moved, target].map((task) => task.title);
  await assertOrder("the order after moving", wanted);
  await onServer("the new order", (all) => all.filter((task) => task.deadline !== day(0)).map((task) => task.title).join() === wanted.join());
  await page.reload();
  await visible(checkbox(moved.title));
  await assertOrder("the order after a reload", wanted);
});

await check("a daily task comes back tomorrow once completed", async () => {
  await addTask("Take the vitamins", { category: "Personal", deadline: day(0), repeats: "Daily" });
  await button("Edit Take the vitamins").click();
  await page.getByLabel("New subtask for Take the vitamins").fill("With water");
  await button("Save").click();
  await checkbox("Subtask With water").click();
  await onServer("the finished subtask", (all) => all.some((task) => task.subtasks.some(({ done }) => done)));
  await checkbox("Take the vitamins").click();
  const tasks = await onServer("the next occurrence", (all) => all.filter((task) => task.title === "Take the vitamins").length === 2);
  const copies = tasks.filter((task) => task.title === "Take the vitamins").map((task) => [task.status, task.deadline, task.recurrence, task.subtasks[0]?.done]);
  assert.deepEqual(copies.toSorted(), [["completed", day(0), "none", true], ["pending", day(1), "daily", false]]);
  // Ticked by mistake, unticked and ticked again: tomorrow's is there already.
  await section("Completed tasks").getByRole("checkbox", { name: "Take the vitamins", exact: true }).click();
  await section("Due today").getByRole("checkbox", { name: "Take the vitamins", exact: true }).click();
  await visible(section("Completed tasks").getByRole("checkbox", { name: "Take the vitamins", exact: true }));
  assert.equal(await checkbox("Take the vitamins").count(), 2);
  await page.waitForFunction(() => document.querySelectorAll("li input[type=checkbox]:not(:checked, [aria-label^=Subtask])").length === 5);
});

await check("offline, the page still opens, and a task added there is kept and synced", async () => {
  offline = true;
  await context.setOffline(true);
  await page.reload();
  await visible(page.getByText(/Offline/).first());
  await addTask("Written offline", { category: "Work" });
  await page.reload();
  await visible(checkbox("Written offline"));
  assert.equal((await serverTasks()).some((task) => task.title === "Written offline"), false);
  await context.setOffline(false);
  await gone(page.getByText(/Offline/).first());
  await onServer("the offline task", (all) => all.filter((task) => task.title === "Written offline").length === 1);
  offline = false;
  await page.reload();
  await visible(checkbox("Written offline"));
});

await check("screenshots of the full list", async () => {
  await page.screenshot({ path: `${SHOTS}/2-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await visible(checkbox("Written offline"));
  // The menu, always open on a wide page, fades out.
  await button("Log out").waitFor({ state: "hidden" });
  await page.screenshot({ path: `${SHOTS}/3-phone.png`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(overflow, 0, `the phone page scrolls sideways by ${overflow}px`);
  const search = await page.getByLabel("Search tasks").boundingBox();
  assert.ok(search!.width > 100, `the search box is only ${search!.width}px wide on a phone`);
  await page.setViewportSize({ width: 1280, height: 900 });
});

await check("on a phone the tasks start on the first screen, above the tab bar", async () => {
  const phone = await newBrowser({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const phoneButton = (name: string) => phone.getByRole("button", { name, exact: true });
  const first = phone.getByRole("listitem").getByRole("checkbox").first();
  await phone.goto(APP);
  await visible(first);
  const [task, bar] = await Promise.all([first.boundingBox(), phone.getByRole("navigation", { name: "Views" }).boundingBox()]);
  assert.ok(bar!.y > 700 && bar!.y + bar!.height <= 844, `the tab bar is at ${bar!.y}px`);
  assert.ok(task!.y > 0 && task!.y + task!.height < bar!.y, `the first task is at ${task!.y}px, the tab bar at ${bar!.y}px`);

  await phoneButton("Menu").tap();
  await visible(phoneButton("Log out"));
  await phone.touchscreen.tap(40, 500);
  await phoneButton("Log out").waitFor({ state: "hidden" });

  // A phone's row has no room for the delete button, so it is only in the edit form.
  const title = await first.getAttribute("aria-label");
  assert.equal(await phoneButton(`Delete ${title}`).isVisible(), false);
  await visible(phoneButton(`Reorder ${title}`));
  await phoneButton(`Edit ${title}`).tap();
  await visible(phoneButton("Delete task"));
  await phone.context().close();
});

await check("the page follows the computer's light or dark setting", async () => {
  /** From 0 (black) to 255 (white). */
  const brightness = (target: Locator, property: "color" | "backgroundColor") =>
    target.evaluate((element, name) => {
      const [red, green, blue] = getComputedStyle(element)[name].match(/[\d.]+/g)!.map(Number);
      return (red! + green! + blue!) / 3;
    }, property);
  const colours = async (target: Page) => ({
    sheet: await brightness(target.getByRole("main"), "backgroundColor"),
    title: await brightness(target.getByRole("heading", { level: 1 }), "color"),
  });
  const light = await colours(page);
  assert.ok(light.sheet > 200 && light.title < 60, `light: ${JSON.stringify(light)}`);
  const night = await newBrowser({ colorScheme: "dark" });
  await night.goto(APP);
  await visible(night.getByRole("listitem").first());
  const dark = await colours(night);
  assert.ok(dark.sheet < 60 && dark.title > 200, `dark: ${JSON.stringify(dark)}`);
  await night.context().close();
});

await check("while the server is slow, the list says it is loading, not that it is empty", async () => {
  const slow = await newBrowser({});
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await slow.route("**/api/tasks?*", async (route) => {
    await held;
    await route.continue();
  });
  await slow.goto(APP);
  await visible(slow.getByText("Loading your tasks"));
  await slow.waitForTimeout(300);
  assert.equal(await slow.getByText("Loading your tasks").count(), 1);
  assert.equal(await slow.getByText("Nothing to do yet").count(), 0);
  answer();
  await visible(slow.getByRole("checkbox", { name: "Written offline", exact: true }));
  assert.equal(await slow.getByText("Loading your tasks").count(), 0);
  await slow.context().close();
});

await check("while the server is down, the list does not say it is empty", async () => {
  const other = await newBrowser({});
  await other.route("**/api/**", (route) => route.abort());
  offline = true;
  await other.goto(APP);
  await visible(other.getByText("Your tasks could not be loaded."));
  assert.equal(await other.getByText("Nothing to do yet").count(), 0);
  await other.context().close();
  offline = false;
});

await check("when the server stops and comes back, the page says Offline and shows no error", async () => {
  offline = true;
  await page.route("**/api/**", (route) => route.abort());
  await comeBack(page);
  await visible(page.getByText(/^Offline/));
  assert.equal(await page.getByRole("alert").count(), 0);
  await page.unroute("**/api/**");
  await comeBack(page);
  await gone(page.getByText(/^Offline/));
  offline = false;
});

await check("the Tudor panel opens", async () => {
  await button("Ask Tudor").click();
  const panel = page.getByRole("dialog", { name: "Tudor" });
  await visible(panel);
  await visible(panel.getByRole("button", { name: "What do I have to do?" }));
  await visible(panel.getByLabel("Question for Tudor"));
  await page.screenshot({ path: `${SHOTS}/4-tudor.png` });
  await page.reload();
  await visible(checkbox("Written offline"));
});

await check("a long answer from Tudor opens at its start", async () => {
  const reply = `Start with this one. ${"Then do the next one. ".repeat(40)}`;
  await page.route("**/api/bot", (route) => route.fulfill({ json: { reply } }));
  await button("Ask Tudor").click();
  const panel = page.getByRole("dialog", { name: "Tudor" });
  await panel.getByRole("button", { name: "What do I have to do?" }).click();
  const answer = panel.getByText("Start with this one.");
  await visible(answer);
  await page.waitForTimeout(200); // the panel scrolls just after the answer appears
  const [title, start] = await Promise.all([panel.getByRole("heading").boundingBox(), answer.boundingBox()]);
  assert.ok(start!.y > title!.y + title!.height, `the answer starts at ${start!.y}px, under the panel's title`);
  await page.unroute("**/api/bot");
  await page.reload();
  await visible(checkbox("Written offline"));
});

let csv = "";

await check("export JSON and CSV", async () => {
  const count = (await serverTasks()).length;
  const [json] = await Promise.all([page.waitForEvent("download"), button("Export JSON").click()]);
  const exported = JSON.parse(await readFile(await json.path(), "utf8"));
  assert.equal(exported.length, count);
  assert.ok(exported.some((task: Task) => task.title === "Plan the trip to Brașov"));
  const [sheet] = await Promise.all([page.waitForEvent("download"), button("Export CSV").click()]);
  csv = await readFile(await sheet.path(), "utf8");
  assert.ok(csv.includes("Plan the trip to Brașov"));
  assert.ok(csv.includes("[x] With water"));
});

await check("import a CSV", async () => {
  const count = (await serverTasks()).length;
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  const row = rows.find((line) => line.includes("Plan the trip to Brașov"))!;
  const imported = [header, row.replace("Plan the trip to Brașov", '"Bread, eggs and ""good"" cheese"')].join("\n");
  await page.getByLabel("Import tasks").setInputFiles({ name: "tasks.csv", mimeType: "text/csv", buffer: Buffer.from(imported) });
  await visible(checkbox('Bread, eggs and "good" cheese'));
  const tasks = await onServer("the imported task", (all) => all.length === count + 1);
  const task = tasks.find((one) => one.title === 'Bread, eggs and "good" cheese');
  assert.deepEqual([task?.category, task?.deadline, task?.status], ["Work", day(6), "pending"]);
  assert.deepEqual([task?.priority, task?.tags, task?.notes], ["medium", ["travel", "winter"], "Ask about the tyres"]);
});

await check("import a JSON file with subtasks, and refuse a bad one", async () => {
  const importPack = (subtasks: unknown) => {
    const pack = { title: "Pack", notes: " Warm things ", category: "Personal", priority: "low", tags: ["#travel", "travel"], deadline: null, recurrence: "none", status: "pending", subtasks };
    const buffer = Buffer.from(JSON.stringify([pack]));
    return page.getByLabel("Import tasks").setInputFiles({ name: "tasks.json", mimeType: "application/json", buffer });
  };
  await importPack([{ title: " ", done: false }]);
  await visible(page.getByText("Row 1: the subtask title is empty"));
  await importPack([{ title: "Socks", done: true }]);
  await visible(checkbox("Subtask Socks"));
  assert.equal(await checkbox("Subtask Socks").isChecked(), true);
  assert.equal(await item("Pack").getByText("#travel").count(), 1);
  await onServer("the notes without spaces around them", (all) => all.some((task) => task.notes === "Warm things"));
  await button("Delete Pack").click();
  await onServer("the delete", (all) => !all.some((task) => task.title === "Pack"));
});

await check("import a short CSV as Excel saves it in Romania, with only some of the columns", async () => {
  const sheet = `\uFEFFtitle;deadline;category\r\nBuy stamps;${day(6).split("-").reverse().join(".")};Shopping\r\nCall grandma;;\r\n`;
  await page.getByLabel("Import tasks").setInputFiles({ name: "tasks.csv", mimeType: "text/csv", buffer: Buffer.from(sheet) });
  const isNew = ({ title }: Task) => title === "Buy stamps" || title === "Call grandma";
  const tasks = await onServer("both tasks", (all) => all.filter(isNew).length === 2);
  const fields = tasks.filter(isNew).map((task) => [task.title, task.category, task.deadline, task.status]);
  assert.deepEqual(fields, [["Buy stamps", "Shopping", day(6), "pending"], ["Call grandma", "Personal", null, "pending"]]);
  await button("Delete Buy stamps").click();
  await button("Delete Call grandma").click();
  await onServer("the deletes", (all) => !all.some(isNew));
});

await check("share the list with another person, first to read and then to edit", async () => {
  const response = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `guest-${EMAIL}`, password: PASSWORD }),
  });
  assert.equal(response.status, 201);
  const guest: Session = await response.json();
  const guestPage = await newBrowser({ viewport: { width: 1280, height: 900 } }, guest);
  await guestPage.goto(APP);
  await visible(guestPage.getByText("Nothing to do yet"));
  const sharedList = guestPage.getByRole("button", { name: `${EMAIL}'s list`, exact: true });
  const sharedTask = guestPage.getByRole("checkbox", { name: "Written offline", exact: true });
  const share = async (permission: string) => {
    await page.getByLabel("Email of the other person").fill(guest.user.email);
    await page.getByLabel("Permission", { exact: true }).selectOption({ label: permission });
    await button("Share list").click();
    await visible(page.getByRole("dialog").getByRole("listitem").filter({ hasText: permission }));
  };

  await button("Share").click();
  await share("Can only read");
  await comeBack(guestPage);
  await sharedList.click();
  await visible(sharedTask);
  assert.equal(await sharedTask.isDisabled(), true);
  assert.equal(await guestPage.getByRole("button", { name: "Add a task", exact: true }).count(), 0);

  await share("Can edit");
  await comeBack(guestPage);
  await sharedTask.click();
  await onServer("the guest's tick", (all) => all.some((task) => task.title === "Written offline" && task.status === "completed"));

  await guestPage.getByRole("button", { name: "My list", exact: true }).click();
  await button(`Stop sharing with ${guest.user.email}`).click();
  await visible(page.getByText("Only you can see this list."));
  await comeBack(guestPage);
  await gone(sharedList);
  await guestPage.context().close();
  await button("Close").click();
});

await check("log out and in again: the tasks are still there, and another tab follows", async () => {
  const count = (await serverTasks()).length;
  const tab = watched(await context.newPage());
  await tab.goto(APP);
  await visible(tab.getByRole("checkbox", { name: "Written offline", exact: true }));
  await button("Log out").click();
  await visible(button("Log in"));
  await visible(tab.getByRole("button", { name: "Log in", exact: true }));
  assert.equal(await page.getByText("Written offline").count(), 0);
  await page.getByLabel("Email", { exact: true }).fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await button("Log in").click();
  await visible(checkbox("Written offline"));
  await visible(tab.getByRole("checkbox", { name: "Written offline", exact: true }));
  await tab.close();
  await page.waitForFunction((expected) => document.querySelectorAll("li input[type=checkbox]:not([aria-label^=Subtask])").length === expected, count);
});

await check("no errors in the browser", async () => {
  assert.deepEqual(problems, []);
});

await browser.close();
console.log("\nApp: all checks pass");
