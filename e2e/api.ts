// Checks the API contract. Needs the API on :3000. Run: node e2e/api.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Session, Share, Shares, Subtask, Task } from "../shared/types.ts";

const API = "http://localhost:3000/api";
const PASSWORD = "parola-buna-1";

interface Reply {
  status: number;
  body: any;
}

async function call(method: string, path: string, token?: string, body?: unknown): Promise<Reply> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: text === "" ? null : JSON.parse(text) };
}

/** Every refusal has the right status and a readable message. */
function assertRefused(reply: Reply, status: number) {
  assert.equal(reply.status, status, `expected ${status}, got ${reply.status}: ${JSON.stringify(reply.body)}`);
  assert.equal(typeof reply.body.error, "string");
  assert.notEqual(reply.body.error, "");
}

function assertStatus(reply: Reply, status: number) {
  assert.equal(reply.status, status, `expected ${status}, got ${reply.status}: ${JSON.stringify(reply.body)}`);
}

async function check(name: string, run: () => Promise<void>) {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (error) {
    console.log(`FAIL  ${name}`);
    console.error(error);
    process.exit(1);
  }
}

async function register(name: string): Promise<Session> {
  const reply = await call("POST", "/auth/register", undefined, { email: `${name}-${randomUUID()}@example.com`, password: PASSWORD });
  assertStatus(reply, 201);
  return reply.body;
}

function makeTask(ownerId: string, title: string, position: number): Task {
  return {
    id: randomUUID(),
    ownerId,
    title,
    notes: "",
    category: "Work",
    priority: "none",
    tags: [],
    subtasks: [],
    deadline: null,
    recurrence: "none",
    status: "pending",
    position,
    createdAt: new Date().toISOString(),
  };
}

async function titles(token: string, ownerId: string): Promise<string[]> {
  const reply = await call("GET", `/tasks?ownerId=${ownerId}`, token);
  assertStatus(reply, 200);
  return reply.body.map((task: Task) => task.title);
}

function makeSubtask(title: string): Subtask {
  return { id: randomUUID(), title, done: false };
}

async function subtasksOf({ token, user }: Session, taskId: string): Promise<Subtask[]> {
  const reply = await call("GET", `/tasks?ownerId=${user.id}`, token);
  assertStatus(reply, 200);
  return reply.body.find((task: Task) => task.id === taskId).subtasks;
}

let ana: Session;
let dan: Session;
let milk: Task;
let share: Share;

await check("register gives a token and the user", async () => {
  ana = await register("ana");
  dan = await register("dan");
  assert.equal(typeof ana.token, "string");
  assert.match(ana.user.email, /^ana-/);
  assert.equal(JSON.stringify(ana).includes("assword"), false, "the answer must not contain the password hash");
});

await check("a taken email is refused (409)", async () => {
  assertRefused(await call("POST", "/auth/register", undefined, { email: ana.user.email, password: PASSWORD }), 409);
});

await check("a short password is refused (400)", async () => {
  assertRefused(await call("POST", "/auth/register", undefined, { email: `x-${randomUUID()}@example.com`, password: "scurta" }), 400);
});

await check("log in works, a wrong password does not (401)", async () => {
  const good = await call("POST", "/auth/login", undefined, { email: ana.user.email, password: PASSWORD });
  assertStatus(good, 200);
  assert.equal(good.body.user.id, ana.user.id);
  assertRefused(await call("POST", "/auth/login", undefined, { email: ana.user.email, password: "alta-parola" }), 401);
});

await check("an object instead of a password or email is refused (400)", async () => {
  assertRefused(await call("POST", "/auth/login", undefined, { email: { $gt: "" }, password: PASSWORD }), 400);
  assertRefused(await call("POST", "/auth/login", undefined, { email: ana.user.email, password: { $gt: "" } }), 400);
});

await check("no token and a bad token are refused (401)", async () => {
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`), 401);
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`, "not-a-token"), 401);
  const [header, , signature] = ana.token.split(".");
  const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
  const forged = `${header}.${encode({ sub: ana.user.id })}.${signature}`;
  const unsigned = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: ana.user.id })}.`;
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`, forged), 401);
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`, unsigned), 401);
});

await check("the handout's requests work as it writes them: your own list, and a task with only what its form asks for", async () => {
  const { token, user } = await register("handout");
  const bread = await call("POST", "/tasks", token, { title: "Bread", category: "Shopping", deadline: "2026-12-24" });
  assertStatus(bread, 201);
  const { id, createdAt, position, ...rest } = bread.body as Task;
  const wanted = { ...makeTask(user.id, "Bread", position), category: "Shopping", deadline: "2026-12-24" };
  assert.deepEqual({ ...rest, id, createdAt, position }, { ...wanted, id, createdAt });
  const bank = await call("POST", "/tasks", token, { title: "Call the bank" });
  assertStatus(bank, 201);
  assert.deepEqual([bank.body.category, bank.body.deadline, bank.body.status], ["Personal", null, "pending"]);
  assert.deepEqual((await call("GET", "/tasks", token)).body, [bread.body, bank.body]);
  assertStatus(await call("PATCH", `/tasks/${id}`, token, { status: "completed" }), 200);
  assertStatus(await call("DELETE", `/tasks/${bank.body.id}`, token), 204);
  assert.deepEqual((await call("GET", "/tasks", token)).body, [{ ...bread.body, status: "completed" }]);
  for (const title of ["", "   ", "x".repeat(101), undefined]) assertRefused(await call("POST", "/tasks", token, { title }), 400);
});

await check("create a task", async () => {
  milk = makeTask(ana.user.id, "Milk", 2);
  const reply = await call("POST", "/tasks", ana.token, milk);
  assertStatus(reply, 201);
  assert.deepEqual(reply.body, milk);
});

await check("the same id sent twice makes one task", async () => {
  const reply = await call("POST", "/tasks", ana.token, milk);
  assert.ok(reply.status === 200 || reply.status === 201, `got ${reply.status}`);
  assert.equal(reply.body.id, milk.id);
  assert.deepEqual(await titles(ana.token, ana.user.id), ["Milk"]);
});

await check("an empty title and 101 characters are refused (400), 100 are fine", async () => {
  assertRefused(await call("POST", "/tasks", ana.token, makeTask(ana.user.id, "", 9)), 400);
  assertRefused(await call("POST", "/tasks", ana.token, makeTask(ana.user.id, "   ", 9)), 400);
  assertRefused(await call("POST", "/tasks", ana.token, makeTask(ana.user.id, "x".repeat(101), 9)), 400);
  const longest = makeTask(ana.user.id, "x".repeat(100), 9);
  assertStatus(await call("POST", "/tasks", ana.token, longest), 201);
  assertStatus(await call("DELETE", `/tasks/${longest.id}`, ana.token), 204);
});

await check("an unknown category, a bad date and a missing body are refused (400)", async () => {
  const task = makeTask(ana.user.id, "Bad", 9);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, category: "Sport" }), 400);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, deadline: "tomorrow" }), 400);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, deadline: "2026-02-31" }), 400);
  assertRefused(await call("POST", "/tasks", ana.token), 400);
});

await check("an object where a string belongs is refused (400)", async () => {
  const task = makeTask(ana.user.id, "Bad", 9);
  for (const field of ["id", "ownerId", "title", "notes", "category", "priority", "tags", "subtasks", "deadline", "recurrence", "status", "position", "createdAt"]) {
    assertRefused(await call("POST", "/tasks", ana.token, { ...task, [field]: { $ne: null } }), 400);
  }
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, ana.token, { title: { $ne: null } }), 400);
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}&ownerId=${dan.user.id}`, ana.token), 400);
  assert.deepEqual((await call("GET", "/tasks?ownerId[$ne]=x", dan.token)).body, [], "a query for the database must not open another list");
});

await check("a bad priority, a subtask without title and an empty tag are refused (400)", async () => {
  const task = makeTask(ana.user.id, "Bad", 9);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, priority: "urgent" }), 400);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, subtasks: [{ id: randomUUID(), title: "", done: false }] }), 400);
  assertRefused(await call("POST", "/tasks", ana.token, { ...task, tags: [""] }), 400);
});

await check("change a task", async () => {
  const reply = await call("PATCH", `/tasks/${milk.id}`, ana.token, { title: "Oat milk", status: "completed", deadline: "2026-12-24" });
  assertStatus(reply, 200);
  assert.deepEqual(reply.body, { ...milk, title: "Oat milk", status: "completed", deadline: "2026-12-24" });
});

await check("an unknown field in a change is refused (400)", async () => {
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, ana.token, { ownerId: dan.user.id }), 400);
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, ana.token, { colour: "red" }), 400);
});

await check("subtasks are added, ticked and deleted one at a time", async () => {
  const task = makeTask(ana.user.id, "Pack", 9);
  const [socks, map] = [makeSubtask("Socks"), makeSubtask("Map")];
  const path = `/tasks/${task.id}/subtasks`;
  assertStatus(await call("POST", "/tasks", ana.token, task), 201);
  for (const subtask of [socks, map, socks]) assertStatus(await call("POST", path, ana.token, subtask), 201);
  assertStatus(await call("PATCH", `${path}/${socks.id}`, ana.token, { done: true }), 204);
  assert.deepEqual(await subtasksOf(ana, task.id), [{ ...socks, done: true }, map]);
  assertStatus(await call("DELETE", `${path}/${map.id}`, ana.token), 204);
  assert.deepEqual(await subtasksOf(ana, task.id), [{ ...socks, done: true }]);

  assertRefused(await call("POST", path, ana.token, { ...map, title: " " }), 400);
  assertRefused(await call("PATCH", `${path}/${socks.id}`, ana.token, { done: "yes" }), 400);
  assertRefused(await call("PATCH", `/tasks/${task.id}`, ana.token, { subtasks: [] }), 400);
  assertRefused(await call("PATCH", `${path}/${map.id}`, ana.token, { done: true }), 404);
  assertRefused(await call("DELETE", `${path}/${map.id}`, ana.token), 404);
  assertRefused(await call("POST", `/tasks/${randomUUID()}/subtasks`, ana.token, map), 404);
  assert.deepEqual(await subtasksOf(ana, task.id), [{ ...socks, done: true }]);
  assertStatus(await call("DELETE", `/tasks/${task.id}`, ana.token), 204);
});

await check("an unknown task is 404 on change and delete", async () => {
  assertRefused(await call("PATCH", `/tasks/${randomUUID()}`, ana.token, { title: "Nobody" }), 404);
  assertRefused(await call("DELETE", `/tasks/${randomUUID()}`, ana.token), 404);
});

await check("the list is ordered by position", async () => {
  assertStatus(await call("POST", "/tasks", ana.token, makeTask(ana.user.id, "Third", 3)), 201);
  assertStatus(await call("POST", "/tasks", ana.token, makeTask(ana.user.id, "First", 1)), 201);
  assert.deepEqual(await titles(ana.token, ana.user.id), ["First", "Oat milk", "Third"]);
  assertStatus(await call("PATCH", `/tasks/${milk.id}`, ana.token, { position: 0.5 }), 200);
  assert.deepEqual(await titles(ana.token, ana.user.id), ["Oat milk", "First", "Third"]);
});

await check("another person's list is closed (403)", async () => {
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`, dan.token), 403);
  assertRefused(await call("POST", "/tasks", dan.token, makeTask(ana.user.id, "Intruder", 9)), 403);
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, dan.token, { title: "Intruder" }), 403);
  assertRefused(await call("DELETE", `/tasks/${milk.id}`, dan.token), 403);
  assertRefused(await call("POST", `/tasks/${milk.id}/subtasks`, dan.token, makeSubtask("Intruder")), 403);
});

await check("sending someone else's task id does not show their task", async () => {
  const reply = await call("POST", "/tasks", dan.token, { ...makeTask(dan.user.id, "Guess", 1), id: milk.id });
  assert.notEqual(reply.body?.title, "Oat milk", `leaked: ${reply.status} ${JSON.stringify(reply.body)}`);
  assert.ok(reply.status >= 400 && reply.status < 500, `expected a 4xx, got ${reply.status}`);
});

await check("a read share can list but not change (403)", async () => {
  const reply = await call("POST", "/shares", ana.token, { email: dan.user.email, permission: "read" });
  assertStatus(reply, 201);
  share = reply.body;
  assert.equal(share.owner.email, ana.user.email);
  assert.equal(share.guest.email, dan.user.email);
  assert.deepEqual(await titles(dan.token, ana.user.id), ["Oat milk", "First", "Third"]);
  assertRefused(await call("POST", "/tasks", dan.token, makeTask(ana.user.id, "Intruder", 9)), 403);
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, dan.token, { title: "Intruder" }), 403);
  assertRefused(await call("DELETE", `/tasks/${milk.id}`, dan.token), 403);
  const straw = makeSubtask("Straw");
  assertStatus(await call("POST", `/tasks/${milk.id}/subtasks`, ana.token, straw), 201);
  assertRefused(await call("POST", `/tasks/${milk.id}/subtasks`, dan.token, makeSubtask("Intruder")), 403);
  assertRefused(await call("PATCH", `/tasks/${milk.id}/subtasks/${straw.id}`, dan.token, { done: true }), 403);
  assertRefused(await call("DELETE", `/tasks/${milk.id}/subtasks/${straw.id}`, dan.token), 403);
  assert.deepEqual(await subtasksOf(ana, milk.id), [straw]);
});

await check("both sides see the share", async () => {
  const granted: Shares = (await call("GET", "/shares", ana.token)).body;
  const received: Shares = (await call("GET", "/shares", dan.token)).body;
  assert.deepEqual(granted, { granted: [share], received: [] });
  assert.deepEqual(received, { granted: [], received: [share] });
});

await check("sharing again changes the permission: an edit share can change", async () => {
  const reply = await call("POST", "/shares", ana.token, { email: dan.user.email, permission: "edit" });
  assertStatus(reply, 201);
  assert.equal(reply.body.id, share.id);
  assert.equal(reply.body.permission, "edit");
  assertStatus(await call("PATCH", `/tasks/${milk.id}`, dan.token, { title: "Soy milk" }), 200);
  assertStatus(await call("POST", "/tasks", dan.token, makeTask(ana.user.id, "From Dan", 9)), 201);
  assert.deepEqual(await titles(ana.token, ana.user.id), ["Soy milk", "First", "Third", "From Dan"]);
});

await check("two people change different subtasks at the same moment, and every change stays", async () => {
  const mine = ["Bread", "Eggs", "Rice"].map(makeSubtask);
  const theirs = ["Salt", "Tea", "Soap"].map(makeSubtask);
  const path = `/tasks/${milk.id}/subtasks`;
  const add = (person: Session) => (subtask: Subtask) => call("POST", path, person.token, subtask);
  const tick = (person: Session) => ({ id }: Subtask) => call("PATCH", `${path}/${id}`, person.token, { done: true });
  for (const reply of await Promise.all([...mine.map(add(ana)), ...theirs.map(add(dan))])) assertStatus(reply, 201);
  for (const reply of await Promise.all([...mine.map(tick(ana)), ...theirs.map(tick(dan))])) assertStatus(reply, 204);
  const done = (await subtasksOf(ana, milk.id)).filter((subtask) => subtask.done).map(({ title }) => title);
  assert.deepEqual(done.toSorted(), ["Bread", "Eggs", "Rice", "Salt", "Soap", "Tea"]);
});

await check("bad shares are refused (yourself, nobody, unknown permission)", async () => {
  const self = await call("POST", "/shares", ana.token, { email: ana.user.email, permission: "read" });
  assert.ok(self.status === 400, `sharing with yourself: expected 400, got ${self.status}`);
  assertRefused(await call("POST", "/shares", ana.token, { email: `nobody-${randomUUID()}@example.com`, permission: "read" }), 404);
  assertRefused(await call("POST", "/shares", ana.token, { email: dan.user.email, permission: "admin" }), 400);
});

await check("only the owner can stop a share, and then the list is closed again", async () => {
  const byGuest = await call("DELETE", `/shares/${share.id}`, dan.token);
  assert.ok(byGuest.status === 403 || byGuest.status === 404, `the guest got ${byGuest.status}`);
  assertStatus(await call("DELETE", `/shares/${share.id}`, ana.token), 204);
  assertRefused(await call("GET", `/tasks?ownerId=${ana.user.id}`, dan.token), 403);
  assertRefused(await call("PATCH", `/tasks/${milk.id}`, dan.token, { title: "Intruder" }), 403);
});

await check("delete a task, then it is gone (404)", async () => {
  assertStatus(await call("DELETE", `/tasks/${milk.id}`, ana.token), 204);
  assertRefused(await call("DELETE", `/tasks/${milk.id}`, ana.token), 404);
  assert.equal((await titles(ana.token, ana.user.id)).includes("Soy milk"), false);
});

await check("Tudor refuses an empty question and a missing token", async () => {
  assertRefused(await call("POST", "/bot", ana.token, { question: "", today: "2026-12-21" }), 400);
  assertRefused(await call("POST", "/bot", ana.token, { question: { $ne: null }, today: "2026-12-21" }), 400);
  assertRefused(await call("POST", "/bot", undefined, { question: "", today: "2026-12-21" }), 401);
});

console.log("\nAPI: all checks pass");
