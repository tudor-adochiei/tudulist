# CLAUDE.md

tudulist is a task list (React + Express 5 + MongoDB) with Tudor, a bot that tells you what to do next. `SPEC.md` is the source of truth for what the app must do; read it before adding a feature.

## Commands

Run from the repository root. Needs Node 22.20 or later, or 24.5 or later: it runs the server's TypeScript directly, with no build step, and offers a key exchange made against quantum computers.

- `npm install`: installs both workspaces
- `npm run dev`: API on :3000 and client on :5173
- `npm run typecheck`: checks both workspaces
- `npm run build`: builds the client into `client/dist`
- `npm run e2e`: end-to-end test in `e2e/`, against a running app. Set `CHROMIUM_PATH` to use a Chromium you already have

The API reads `server/.env` (copy `server/.env.example`): `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `PORT`.

## Layout

- `shared/types.ts`: types and constants used by both sides. The API contract lives here.
- `server/src/`: `index.ts` starts, `app.ts` wires routes and the error handler, `db.ts` connects, then one file per resource: `auth.ts`, `tasks.ts`, `subtasks.ts`, `shares.ts`, `bot.ts`. `validation.ts` turns an unknown body into a typed value or throws a 400.
- `client/src/lib/`: no React here. `api.ts` (fetch), `session.ts` (token), `localDb.ts` (IndexedDB), `sync.ts` (outbox), `dates.ts`, `recurrence.ts`, `position.ts`, `tags.ts`, `transfer.ts` (CSV and JSON), `offline.ts` (starts the service worker, `client/public/sw.js`).
- `client/src/hooks/`: `useTasks.ts` is the only way components read or change tasks. `useView.ts` reads the open screen from the address (`#list`, `#calendar`, `#matrix`, `#focus`).
- `client/src/components/`: one component per file. `Workspace.tsx` holds the frame and switches between `ListView`, `CalendarView`, `MatrixView` and `FocusTimer`; the calendar and the matrix only read tasks. `TaskList.tsx` puts tasks in three sections (due today, other pending, completed). It knows which edit forms are open and keeps those tasks in place, because moving or hiding one would lose what is typed. `TaskFields.tsx` is the form for both a new task and an edit.

## API

Everything but `/api/auth/*` needs `Authorization: Bearer <jwt>`. Errors are always `{ "error": string }`.

| Route | Body | Answer |
|---|---|---|
| `POST /api/auth/register` | `{ email, password }` (password at least 8 characters) | 201 `Session`, 409 if the email is taken |
| `POST /api/auth/login` | `{ email, password }` | 200 `Session`, 401 |
| `GET /api/tasks` | | 200 `Task[]` by `position`: your own list, or a shared one with `?ownerId=` |
| `POST /api/tasks` | `Task`; only `title` is required, `NEW_TASK` gives the rest | 201 `Task`; sending the same id again returns the stored task |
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

Components call `useTasks`, which writes to IndexedDB and appends to the outbox, then `sync()` sends the outbox in order and reloads the list from the server. This is the only path, online or offline. The same sync also runs every 30 seconds and when the person comes back to the window. A network failure leaves the outbox alone for the next try. A 4xx drops that entry and shows its error, so one bad change cannot block the rest.

The page itself also opens offline: the service worker keeps a copy of the app's files, never of the tasks. It always asks the network first, so an old copy cannot hide a new version.

Send only what changed, or two people on the same task undo each other. The edit form sends the fields that differ from when it opened. Each subtask is added, ticked and deleted by its own change; only a new task carries the whole list.

## Conventions

- Simple first: no abstraction, option or setting that nothing uses yet.
- One code path. When a precondition fails, throw an error with a clear message; no fallbacks.
- Replace old behaviour instead of keeping both.
- One responsibility per function.
- Let TypeScript catch mistakes. Check at runtime only what comes from outside: request bodies, imported files, environment variables.
- Relative imports carry the `.ts` / `.tsx` extension. Only erasable TypeScript: no `enum`, no parameter properties.
- Cryptography of our own is only bcrypt and HMAC-SHA256 with a 256-bit key, because quantum computers will break RSA and elliptic curves. Everything on the way is protected by HTTPS.
- Dates without a time are `"YYYY-MM-DD"` strings in the user's own time zone, compared as strings.
- Bugs: state a theory, confirm it with a targeted log, then make the smallest change that fixes the cause.

## Look

A white page on a blue frame, set in Geist. Every colour is a token in `client/src/index.css` with a light and a dark value (`light-dark()`), so never use raw colours or a `dark:` class. Blue marks the main action and what is chosen. Red marks only what is overdue, wrong or destructive.

Controls used on more than one screen are classes in the same file: `button-primary`, `button-quiet`, `button-icon`, `field`, `chip`, `tick-box`, `menu-item`. On a phone everything to tap is at least 40 px high. What a task can do is always visible, never only on hover; on a phone, Delete is in the edit form. Motion is CSS only, except Tudor's pictures, and stops when the computer asks for less of it.

## Tudor

`server/src/bot.ts` makes one call to `gemini-3.5-flash-lite` with the pending tasks of the person who asks. Titles, notes, tags and subtasks are user data: they go in the user message, never in the system prompt.

The server sorts the tasks before it sends them, because a small model makes mistakes when it has to sort them itself. The rule about the language of the answer stays next to the question: from the system prompt, the language of the tasks often won.

He looks like Tudor Vladimirescu, as a clay figure rendered in Blender. `Tudor.tsx` shows one of three moving pictures from `client/src/assets/tudor/`, by mood: hello, thinking or happy. Hello and happy play once and end with him standing still. The `-still` files are for people who ask for less motion. `TudorFace.tsx` is his portrait for small places.
