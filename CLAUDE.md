# CLAUDE.md

tudulist is a task list (React + Express 5 + MongoDB) with Tudor, a bot that tells you what to do next. `SPEC.md` is the source of truth for what the app must do; read it before adding a feature.

## Commands

Run from the repository root. Needs Node 22.18 or later (it runs the server's TypeScript directly, with no build step).

- `npm install`: installs both workspaces
- `npm run dev`: API on :3000 and client on :5173
- `npm run typecheck`: checks both workspaces
- `npm run build`: builds the client into `client/dist`
- `npm run e2e`: end-to-end test in `e2e/`, against a running app. Set `CHROMIUM_PATH` to use a Chromium you already have

The API reads `server/.env` (copy `server/.env.example`): `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `PORT`.

## Layout

- `shared/types.ts`: types and constants used by both sides. The API contract lives here.
- `server/src/`: `index.ts` starts, `app.ts` wires routes and the error handler, `db.ts` connects, then one file per resource: `auth.ts`, `tasks.ts`, `subtasks.ts`, `shares.ts`, `bot.ts`. `validation.ts` turns an unknown body into a typed value or throws a 400.
- `client/src/lib/`: no React here. `api.ts` (fetch), `session.ts` (token), `localDb.ts` (IndexedDB), `sync.ts` (outbox), `dates.ts`, `recurrence.ts`, `position.ts`, `tags.ts`, `transfer.ts` (CSV and JSON).
- `client/src/hooks/useTasks.ts`: the only way components read or change tasks.
- `client/src/components/`: one component per file. `Workspace.tsx` switches between the list, `CalendarView` and `MatrixView`; the last two only read tasks. `TaskList.tsx` knows which edit forms are open and keeps those tasks in place, because moving or hiding one would lose what is typed.

## API

Everything but `/api/auth/*` needs `Authorization: Bearer <jwt>`. Errors are always `{ "error": string }`.

| Route | Body | Answer |
|---|---|---|
| `POST /api/auth/register` | `{ email, password }` (password at least 8 characters) | 201 `Session`, 409 if the email is taken |
| `POST /api/auth/login` | `{ email, password }` | 200 `Session`, 401 |
| `GET /api/tasks?ownerId=` | | 200 `Task[]` by `position`; `ownerId` is required |
| `POST /api/tasks` | `Task` | 201 `Task`; sending the same id again returns the stored task |
| `PATCH /api/tasks/:id` | `TaskPatch` | 200 `Task` |
| `DELETE /api/tasks/:id` | | 204, 404 |
| `POST /api/tasks/:id/subtasks` | `Subtask` | 201 `Subtask`; sending the same id again adds nothing |
| `PATCH /api/tasks/:id/subtasks/:subtaskId` | `SubtaskPatch` | 204, 404 |
| `DELETE /api/tasks/:id/subtasks/:subtaskId` | | 204, 404 |
| `GET /api/shares` | | 200 `Shares` |
| `POST /api/shares` | `{ email, permission }` | 201 `Share`; the same email again changes the permission |
| `DELETE /api/shares/:id` | | 204, owner only |
| `POST /api/bot` | `BotQuestion` | 200 `BotAnswer` |

400 for a bad body, 403 without permission on that list, 404 for an unknown id. A list belongs to its owner (`Task.ownerId`): the owner can do anything, a guest with `edit` can change tasks, a guest with `read` can only read.

## How changes travel

Components call `useTasks`, which writes to IndexedDB and appends to the outbox, then `sync()` sends the outbox in order and reloads the list from the server. This is the only path, online or offline. A network failure leaves the outbox alone for the next try. A 4xx drops that entry and shows its error, so one bad change cannot block the rest.

Send only what changed, or two people on the same task undo each other. The edit form sends the fields that differ from when it opened. Each subtask is added, ticked and deleted by its own change; only a new task carries the whole list.

## Conventions

- Simple first: no abstraction, option or setting that nothing uses yet.
- One code path. When a precondition fails, throw an error with a clear message; no fallbacks.
- Replace old behaviour instead of keeping both.
- One responsibility per function.
- Let TypeScript catch mistakes. Check at runtime only what comes from outside: request bodies, imported files, environment variables.
- Relative imports carry the `.ts` / `.tsx` extension. Only erasable TypeScript: no `enum`, no parameter properties.
- Dates without a time are `"YYYY-MM-DD"` strings in the user's own time zone, compared as strings.
- Bugs: state a theory, confirm it with a targeted log, then make the smallest change that fixes the cause.

## Look

A Romanian maths notebook ("caiet de matematică"): squared paper, blue ballpoint ink, a red margin line. Red is the teacher's pen, so it marks only what is overdue or destructive. Use the theme tokens in `client/src/index.css`, not raw colours. `font-hand` is for the app name, section headings and Tudor's words; everything else is `font-sans`.

## Tudor

`server/src/bot.ts` makes one call to `gemini-3.5-flash-lite` with the pending tasks of the person who asks. Titles, notes, tags and subtasks are user data: they go in the user message, never in the system prompt.

The server sorts the tasks before it sends them, because a small model makes mistakes when it has to sort them itself. The rule about the language of the answer stays next to the question: from the system prompt, the language of the tasks often won.
