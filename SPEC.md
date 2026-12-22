# tudulist: project spec

Source: "Project 4. List of tasks" (course handout), plus one addition of our own: **Tudor**, a bot that tells you what you have to do.

A React app that shows a list of tasks. Tasks are kept in a permanent store, so they survive a restart.

## 1. Core behaviour

- Ask the user for a task and store it permanently.
- Allow as many tasks as wanted, but never an empty one.
- Show all tasks in a user-friendly interface.
- Let the user remove a task.

## 2. The application must include

- [x] A form for adding a task: title, optional deadline, category
- [x] The list of tasks with status `pending` / `completed`, filters by status, sorting by creation date or deadline
- [x] Marking a task as completed, editing it, deleting it
- [x] A counter of pending and completed tasks

## 3. Technical specifications

- [x] React (Vite) client
- [x] Our own Express 5 API: `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`
- [x] Data stored in MongoDB (the handout also accepts a JSON file, Redis, Parse Server or Firebase)
- [x] Drag-and-drop with `@dnd-kit`; the order is saved on the server in the field `position`

## 4. Constraints

- [x] The data source is reached only through the Express API
- [x] Input validation: no empty title, no title over 100 characters, checked in the form **and** on the server (`400 Bad Request`)
- [x] Task state (`pending` / `completed`) is stored in the database
- [x] Tailwind CSS, responsive
- [x] Completed tasks look completed: strike-through text, faded colours
- [x] Sorting by creation date and by deadline
- [x] Not `react-beautiful-dnd`: it is deprecated and not guaranteed to work with React 19
- [ ] Deploy: client on Netlify, API on Render (or Railway), with a shareable link

## 5. Challenges

- [x] Categories `Work`, `Personal`, `Shopping`, with a dropdown and colour-coded labels
- [x] Accounts with bcrypt and JWT; people see only their own tasks
- [x] Offline task creation with IndexedDB, synced when the connection returns
- [x] Overdue tasks are highlighted, and a "Due today" section sits on top of the list

## 6. Bonus challenges

- [x] Recurring tasks: `Daily`, `Weekly`
- [x] Export as CSV or JSON, and import from either
- [x] Share a list with another user, read-only or with edit permission

## 7. Tudor bot (our addition)

Tudor reads your pending tasks and tells you what to do, using a small LLM.

- [x] A chat panel, open from anywhere in the app, with a one-tap "What do I have to do?"
- [x] Free questions too, such as "what can wait until tomorrow?"
- [x] The answer is short: what comes first and why (overdue, then due today, then the rest; within each, a higher priority first)
- [x] Tudor answers in the language of the question (Romanian or English)
- [x] Tudor talks only about tasks that exist and never invents one
- [x] Tudor sees each task's priority, notes, tags and unfinished subtasks
- [x] When Google is busy, the server asks again, up to two more times
- [x] A long answer opens at its start
- [x] The model is called from the Express API, so the key never reaches the browser
- [x] Model: Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`), a small Google model with a free tier

## 8. TickTick-style features

- [x] Subtasks, each with its own checkbox
- [x] Priorities (low, medium, high) and sorting by priority
- [x] Tags and notes on a task
- [x] Search in titles, notes, tags and subtasks
- [x] Calendar view by month
- [x] Eisenhower matrix view
- [x] Focus timer (pomodoro)
- [ ] Reminders and notifications
- [ ] Times and durations, not only dates
- [ ] Typing a date in words ("tomorrow at 5")
- [ ] Your own lists, folders and sections
- [ ] Board (kanban) and timeline views
- [ ] More repeat rules: monthly, weekdays, every N days
- [ ] Habit tracker
- [ ] Statistics
- [ ] Comments, attachments and assigning tasks in shared lists
- [ ] Undo, bin and templates
- [ ] Phone apps and widgets

## 9. Known problems

Seen happening:

- A new subtask that is typed but not added yet is lost when its task moves to another section or the filter hides it (`Subtasks.tsx`). Edit forms do not have this problem, because `TaskList.tsx` keeps their task in place.
- A task cannot be dropped between two tasks with the same `position`, which happens when two devices add tasks before syncing (`position.ts`).
- Tudor is a small model and can slip. In about 40 test answers he once put an overdue task after the tasks due today, although the server sends them in the right order (`bot.ts`). Clashing priorities and a list of 12 tasks did not bring it back. He also once used the English word "overdue" in a Romanian answer.
- On a phone the add form fills most of the first screen, so the tasks start below it (`TaskForm.tsx`).

Found by reading the code; confirm them before changing anything:

- Ticking, unticking and ticking a recurring task again adds the next occurrence twice (`useTasks.ts`).
- With two tabs open, logging in as someone else in one tab affects the other (`App.tsx`).
- A newly shared list appears only after a reload, and a list that is no longer shared stays visible until then (`Workspace.tsx`).
- Export leaves out the creation date (`transfer.ts`).
- Reloading the page while offline does not work, because there is no service worker.
- Excel with Romanian settings saves CSV with semicolons, which the import refuses.

## 10. Decisions

| Question | Choice | Why |
|---|---|---|
| Storage | MongoDB | Render and Railway wipe local files on redeploy, so a JSON file would lose tasks |
| Online and offline | One path: every change goes to IndexedDB and an outbox, then syncs | No second set of code for offline |
| Task ids | UUIDs made in the browser | A task made offline keeps its id, and sending it twice cannot duplicate it |
| Order | `position` is a number; a moved task gets the midpoint of its neighbours | One `PATCH` per move |
| Changes to a task | Only what was changed is sent: the edited fields, or one subtask | Two people can work on the same task without undoing each other |
| Open edit forms | The task keeps its place in the list until its form closes | Moving or hiding it would lose what is typed |
| Recurring tasks | Completing one adds the next occurrence | Works offline through the same path |
| Client to API | Always `/api`, proxied by Vite in development and by Netlify in production | No CORS and no API address in the client |
