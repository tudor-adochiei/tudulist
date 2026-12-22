// Drives the whole app in a browser. Needs the API on :3000 and the client on :5173. Run: npm run e2e
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { chromium, type Locator } from "playwright";
import type { Session, SubtaskPatch, Task, TaskPatch } from "../shared/types.ts";

const APP = "http://localhost:5173";
const API = "http://localhost:3000/api";
const SHOTS = process.env.SHOTS_DIR ?? `${tmpdir()}/tudulist-shots`;
const EMAIL = `e2e-${Date.now()}@example.com`;
const PASSWORD = "parola-buna-1";

/** "YYYY-MM-DD" in the local time zone, `days` from today. */
function day(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
page.setDefaultTimeout(8000);

const problems: string[] = [];
let offline = false;
page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  if (offline && /net::ERR_|Failed to load resource/.test(message.text())) return;
  problems.push(`console: ${message.text()} (${message.location().url})`);
});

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

const button = (name: string) => page.getByRole("button", { name, exact: true });
const checkbox = (title: string) => page.getByRole("checkbox", { name: title, exact: true });
const item = (title: string) => page.getByRole("listitem").filter({ has: checkbox(title) });
const visible = (target: Locator) => target.waitFor({ state: "visible" });
const gone = (target: Locator) => target.waitFor({ state: "detached" });

async function addTask(title: string, options: { category?: string; deadline?: string; repeats?: string } = {}) {
  await page.getByLabel("Task", { exact: true }).fill(title);
  if (options.category) await page.getByLabel("Category", { exact: true }).selectOption({ label: options.category });
  await page.getByLabel("Deadline", { exact: true }).fill(options.deadline ?? "");
  if (options.repeats) await page.getByLabel("Repeats", { exact: true }).selectOption({ label: options.repeats });
  await button("Add task").click();
  await visible(checkbox(title).first());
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
  await button("New here?").click();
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

await check("an empty title is refused in the form", async () => {
  const field = page.getByLabel("Task", { exact: true });
  await button("Add task").click();
  await field.fill("   ");
  await button("Add task").click();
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
  await visible(item("Call the bank").getByText("Overdue"));
  assert.equal(await item("Plan the trip").getByText("Overdue").count(), 0);
  assert.equal(await item("Write the report").first().getByText("Overdue").count(), 0);
});

await check("completing a task changes the counter and strikes it through", async () => {
  await visible(page.getByText("4 pending"));
  await visible(page.getByText("0 completed"));
  assert.equal(await isStruckThrough("Buy milk"), false);
  await checkbox("Buy milk").click();
  await visible(page.getByText("3 pending"));
  await visible(page.getByText("1 completed"));
  assert.equal(await checkbox("Buy milk").isChecked(), true);
  assert.equal(await isStruckThrough("Buy milk"), true);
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
  await button("Add a subtask to Study maths").click();
  await field.fill("Exercise 1");
  await page.keyboard.press("Enter");
  await visible(checkbox("Subtask Exercise 1"));
  await field.fill("Exercise 2");
  await button("Done").click();
  await saved("two subtasks", [["Exercise 1", false], ["Exercise 2", false]]);
  // The page has not seen this tick when it sends its own.
  const study = (await serverTasks()).find((task) => task.title === "Study maths")!;
  await changeElsewhere(`/tasks/${study.id}/subtasks/${study.subtasks[1]!.id}`, { done: true });
  await checkbox("Subtask Exercise 1").click();
  await saved("one tick from each device", [["Exercise 1", true], ["Exercise 2", true]]);
  await button("Delete subtask Exercise 2").click();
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

await check("sort by priority", async () => {
  await page.getByLabel("Sort by").selectOption({ label: "Priority" });
  await assertOrder("high before none", ["Study maths", "Write the report"]);
  await assertOrder("medium before none", ["Plan the trip to Brașov", "Buy milk", "Call the bank"]);
  await page.getByLabel("Sort by").selectOption({ label: "My order" });
});

await check("the calendar and the matrix show a task in its place", async () => {
  await button("Calendar").click();
  const today = page.getByRole("cell").filter({ has: page.locator("[aria-current=date]") });
  await visible(today.getByText("Study maths"));
  await button("Matrix").click();
  const urgent = page.getByRole("region", { name: "Matrix" }).locator("section").filter({ hasText: "Urgent and important" });
  await visible(urgent.getByText("Study maths"));
  await button("List").click();
  await button("Delete Study maths").click();
  await onServer("the delete", (all) => !all.some((task) => task.title === "Study maths"));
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
  await visible(page.getByRole("heading", { name: "Other tasks" }));
  await button("Edit Call the bank").click();
  await field.fill("Call the bank again");
  // The only task due today: without it, "Other tasks" is called "Tasks".
  await checkbox("Write the report").click();
  await visible(page.getByRole("heading", { name: "Tasks", exact: true }));
  assert.equal(await field.inputValue(), "Call the bank again");
  await button("Cancel").click();
  await checkbox("Write the report").click();
  await visible(page.getByRole("heading", { name: "Other tasks" }));
});

await check("a task keeps its place and its typed text until its edit form closes", async () => {
  const notes = page.getByLabel("Edit notes", { exact: true });
  const search = page.getByLabel("Search tasks");
  const dueToday = page.locator("section").filter({ has: page.getByRole("heading", { name: "Due today" }) });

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

await check("the focus timer starts, pauses and resets", async () => {
  const clock = page.getByRole("timer");
  await button("Start").click();
  await visible(clock.filter({ hasText: /^24:5\d$/ }));
  await button("Pause").click();
  const paused = await clock.textContent();
  await page.waitForTimeout(1200);
  assert.equal(await clock.textContent(), paused);
  await button("Reset").click();
  assert.equal(await clock.textContent(), "25:00");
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
  await button("Add a subtask to Take the vitamins").click();
  await page.getByLabel("New subtask for Take the vitamins").fill("With water");
  await button("Done").click();
  await checkbox("Subtask With water").click();
  await onServer("the finished subtask", (all) => all.some((task) => task.subtasks.some(({ done }) => done)));
  await checkbox("Take the vitamins").click();
  const tasks = await onServer("the next occurrence", (all) => all.filter((task) => task.title === "Take the vitamins").length === 2);
  const copies = tasks.filter((task) => task.title === "Take the vitamins").map((task) => [task.status, task.deadline, task.recurrence, task.subtasks[0]?.done]);
  assert.deepEqual(copies.toSorted(), [["completed", day(0), "daily", true], ["pending", day(1), "daily", false]]);
  await page.waitForFunction(() => document.querySelectorAll("li input[type=checkbox]:not(:checked, [aria-label^=Subtask])").length === 5);
});

await check("a task added offline is kept and synced", async () => {
  offline = true;
  await context.setOffline(true);
  await visible(page.getByText(/Offline/).first());
  await addTask("Written offline", { category: "Work" });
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
  await page.screenshot({ path: `${SHOTS}/3-phone.png`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(overflow, 0, `the phone page scrolls sideways by ${overflow}px`);
  const search = await page.getByLabel("Search tasks").boundingBox();
  assert.ok(search!.width > 100, `the search box is only ${search!.width}px wide on a phone`);
  await page.setViewportSize({ width: 1280, height: 900 });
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

await check("log out and in again: the tasks are still there", async () => {
  const count = (await serverTasks()).length;
  await button("Log out").click();
  await visible(button("Log in"));
  assert.equal(await page.getByText("Written offline").count(), 0);
  await page.getByLabel("Email", { exact: true }).fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await button("Log in").click();
  await visible(checkbox("Written offline"));
  await page.waitForFunction((expected) => document.querySelectorAll("li input[type=checkbox]:not([aria-label^=Subtask])").length === expected, count);
});

await check("no errors in the browser", async () => {
  assert.deepEqual(problems, []);
});

await browser.close();
console.log("\nApp: all checks pass");
