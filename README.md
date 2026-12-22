# tudulist

A task list with Tudor, a bot that reads your tasks and tells you what to do first. React, Vite and Tailwind on the client; Express 5 and MongoDB on the server. You can add tasks offline, and they sync when the connection returns.

What the app must do is in [SPEC.md](SPEC.md). How the code is organised is in [CLAUDE.md](CLAUDE.md).

## What the handout asks

Every point of "Project 4. List of tasks", and where to find it:

| The handout asks for | Try it in the app | In the code |
| --- | --- | --- |
| **General** | | |
| Enter a task, and keep it when the program restarts | **Add a task**, at the top of the list | [`tasks.ts`](server/src/tasks.ts) |
| As many tasks as you want, but never an empty one | Press **Add task** with nothing typed | [`TaskFields.tsx`](client/src/components/TaskFields.tsx), [`validation.ts`](server/src/validation.ts) |
| Show all tasks in a user-friendly interface | **List**, **Calendar** and **Matrix** | [`TaskList.tsx`](client/src/components/TaskList.tsx), [`CalendarView.tsx`](client/src/components/CalendarView.tsx), [`MatrixView.tsx`](client/src/components/MatrixView.tsx) |
| Remove a task that is completed | The tick box completes a task, the bin deletes it | [`TaskItem.tsx`](client/src/components/TaskItem.tsx) |
| **The application must include** | | |
| A form: title, optional deadline, category | **Add a task** | [`TaskForm.tsx`](client/src/components/TaskForm.tsx) |
| Status `pending` / `completed`, filters by status, sorting by creation date or deadline | **All**, **Pending**, **Completed** and the **My order** menu above the list | [`Toolbar.tsx`](client/src/components/Toolbar.tsx), [`TaskList.tsx`](client/src/components/TaskList.tsx) |
| Complete, edit and delete a task | The tick box, the pencil and the bin. On a phone the bin is inside the edit form | [`TaskItem.tsx`](client/src/components/TaskItem.tsx) |
| A counter of pending and completed tasks | At the top right of the list | [`ListView.tsx`](client/src/components/ListView.tsx) |
| **Technical specifications** | | |
| React (Vite), and our own Express 5 API: `GET`, `POST`, `PATCH` and `DELETE` on `/api/tasks` | [Try the API](#try-the-api) | [`api.ts`](client/src/lib/api.ts), [`tasks.ts`](server/src/tasks.ts) |
| Data stored in MongoDB |  | [`db.ts`](server/src/db.ts) |
| Drag-and-drop with `@dnd-kit`, the order saved on the server as `position` | Drag a task by the dots on its right | [`TaskList.tsx`](client/src/components/TaskList.tsx), [`position.ts`](client/src/lib/position.ts) |
| **Constraints** | | |
| Data reached only through the Express API |  | [`api.ts`](client/src/lib/api.ts) |
| No empty task and none over 100 characters, checked in the form and on the server (`400 Bad Request`) | Type more than 100 characters and press **Add task** | [`TaskFields.tsx`](client/src/components/TaskFields.tsx), [`validation.ts`](server/src/validation.ts) |
| The status is stored in the database |  | [`types.ts`](shared/types.ts) |
| Tailwind CSS, responsive | Make the window narrow, or open the app on a phone | [`index.css`](client/src/index.css) |
| Completed tasks look completed: struck through, faded | **Completed tasks**, at the end of the list | [`TaskItem.tsx`](client/src/components/TaskItem.tsx) |
| `react-beautiful-dnd` is not used, because it is deprecated |  | [`package.json`](client/package.json) |
| Deployed on Netlify and Render, with a link to share | **Not done yet.** The steps are in [Deploy it](#deploy-it) | [`netlify.toml`](netlify.toml), [`render.yaml`](render.yaml) |
| **Challenges** | | |
| Categories, with a dropdown and colour-coded labels | The category menu in the form, and the label on each task | [`categories.ts`](client/src/lib/categories.ts) |
| Log-in with bcrypt and JWT; people see only their own tasks | The log-in page | [`auth.ts`](server/src/auth.ts) |
| Tasks created offline with IndexedDB, sent when the connection returns | Stop the app with Control+C, reload the page, add a task, start the app again and go back to the page | [`localDb.ts`](client/src/lib/localDb.ts), [`sync.ts`](client/src/lib/sync.ts), [`sw.js`](client/public/sw.js) |
| Overdue tasks highlighted, and "Due today" on top of the list | Add a task for yesterday and one for today | [`TaskItem.tsx`](client/src/components/TaskItem.tsx), [`TaskList.tsx`](client/src/components/TaskList.tsx) |
| **Bonus challenges** | | |
| Recurring tasks: daily, weekly | The **No repeat** menu in the form. Completing the task adds the next one | [`recurrence.ts`](client/src/lib/recurrence.ts) |
| Export as CSV or JSON, and import | **Import tasks**, **Export CSV** and **Export JSON**, in the menu. A file to import needs only the titles, in a column called `title` | [`transfer.ts`](client/src/lib/transfer.ts) |
| Share a list with another user, read-only or with edit permission | **Share**, in the menu | [`ShareDialog.tsx`](client/src/components/ShareDialog.tsx), [`shares.ts`](server/src/shares.ts) |

We also added Tudor, subtasks, priorities, tags, notes, search, a calendar, a matrix, a focus timer, undo after a delete and dark mode, and made it [ready for quantum computers](#ready-for-quantum-computers).

## Run it

You need three free things:

1. **Node** 24.5 or later. Install the LTS version from https://nodejs.org/en/download: the `.pkg` installer on a Mac (macOS 13.5 or later), the `.msi` one on Windows.
2. **A MongoDB database.** On a Mac, the steps below put one on your computer, with no sign-up. On Windows, sign up for MongoDB Atlas at https://www.mongodb.com/cloud/atlas/register, then:
   1. Click **Create**, choose **M0** (the free one) and click **Create** again.
   2. Copy the password it suggests, then click **Create Database User**.
   3. Click **Add My Current IP Address**, unless your address is already there.
   4. On the cluster, click **Connect**, then **Drivers**, and copy the address that starts with `mongodb+srv://`.
3. **A Gemini key**, for Tudor. Create one at https://aistudio.google.com/apikey. The rest of the app works without it.

Then get the project: on its GitHub page, click **Code**, then **Download ZIP**.

### On a Mac

1. Open your Downloads folder. If you see `tudulist-main.zip`, double-click it.
2. Open Terminal (press Command+Space, type `Terminal`, press Return) and go to the project. If your Mac asks whether Terminal may access your Downloads folder, allow it:

   ```bash
   cd ~/Downloads/tudulist-main
   ```

3. Install it. You do this only once. Lines that start with `npm warn` are fine:

   ```bash
   npm install
   ```

4. Put MongoDB in a `mongodb` folder in your home folder. You do this only once, and it needs about 1 GB:

   ```bash
   mkdir -p ~/mongodb/data && curl -fL "https://fastdl.mongodb.org/osx/mongodb-macos-$(uname -m)-9.0.9.tgz" | tar -xz -C ~/mongodb --strip-components 1
   ```

5. Start the database:

   ```bash
   nohup ~/mongodb/bin/mongod --dbpath ~/mongodb/data --logpath ~/mongodb/log.txt > /dev/null 2>&1 &
   ```

   Wait 5 seconds, then check that it answers. You should see `database is running`:

   ```bash
   nc -z 127.0.0.1 27017 && echo "database is running" || tail -3 ~/mongodb/log.txt
   ```

6. Create the settings file and open it:

   ```bash
   cp server/.env.example server/.env
   ```

   ```bash
   open -e server/.env
   ```

7. Fill it in ([what goes in it](#what-goes-in-serverenv)) and save it with Command+S.
8. Start the app:

   ```bash
   npm run dev
   ```

9. When you see `API on http://localhost:3000`, open http://localhost:5173 and create an account.

To stop the app, press Control+C. Next time you need only steps 2, 8 and 9. After you restart your Mac, start the database again too (step 5).

### On Windows

1. In your Downloads folder, right-click `tudulist-main.zip` and choose **Extract All**.
2. Open the new folder, and the one inside it, until you see `package.json`. Click the address bar, type `cmd` and press Enter. A Command Prompt opens in the project.
3. Install it. You do this only once. Lines that start with `npm warn` are fine:

   ```bat
   npm install
   ```

4. Create the settings file and open it:

   ```bat
   copy server\.env.example server\.env
   ```

   ```bat
   notepad server\.env
   ```

5. Fill it in ([what goes in it](#what-goes-in-serverenv)) and save it with Ctrl+S.
6. Start the app. If Windows asks about network access for Node, you can choose Cancel:

   ```bat
   npm run dev
   ```

7. When you see `API on http://localhost:3000`, open http://localhost:5173 and create an account.

To stop the app, press Ctrl+C. Next time you need only steps 2, 6 and 7.

### What goes in `server/.env`

| Line | Value |
| --- | --- |
| `MONGODB_URI` | If MongoDB runs on your own computer, keep the address in the file. With Atlas, the address you copied, with your password in place of `<db_password>`. |
| `JWT_SECRET` | The secret key that signs log-ins. Make one with the command below |
| `GEMINI_API_KEY` | Your Gemini key |
| `PORT` | Leave it at 3000 |

This makes a key for `JWT_SECRET`, on a Mac and on Windows:

```bash
node -p "require('crypto').randomBytes(32).toString('hex')"
```

### If it does not start

- `npm` is not found: close the window and open a new one, so that it notices Node.
- `JWT_SECRET is missing` or `JWT_SECRET is too short`: make a key with the command above and put it in that line of `server/.env`.
- `ECONNREFUSED 127.0.0.1:27017`: the database on your computer is not running, so start it (step 5 on a Mac). If you use Atlas, its address is not in `server/.env` yet.
- `querySrv ENOTFOUND`: the address in `MONGODB_URI` does not exist. Copy it from Atlas again.
- `bad auth`: the password in `MONGODB_URI` is wrong.
- `MongoServerSelectionError` with Atlas: your own address may have changed. Open **IP Access List** under **Network Access**, click **Add IP Address** and add your current one.

### Delete all accounts and tasks

This empties the database on your own computer, and you cannot undo it. Log out in the app, then run this in the project folder and start the app again:

```bash
node -e 'const { MongoClient } = require("mongodb"); (async () => { const c = await MongoClient.connect("mongodb://localhost:27017/tudulist"); await c.db().dropDatabase(); await c.close(); console.log("all accounts and tasks deleted"); })()'
```

## Try the API

The page reaches the tasks only through these requests, and you can send them too, for example with Postman:

| Request | What you send, as JSON | What you get |
| --- | --- | --- |
| `GET /api/tasks` |  | Your tasks, in their order |
| `POST /api/tasks` | `{ "title": "Buy milk", "category": "Shopping", "deadline": "2026-12-24" }`. Only the title is needed | `201` and the new task |
| `PATCH /api/tasks/:id` | Only what changes, such as `{ "status": "completed" }` | The changed task |
| `DELETE /api/tasks/:id` |  | `204` |

An empty title, or one over 100 characters, gets `400 Bad Request`. A request without a log-in gets `401`.

On a Mac, with the app running, this makes an account for the test and keeps its log-in token until you close the Terminal window:

```bash
TOKEN=$(curl -s http://localhost:3000/api/auth/register -H "Content-Type: application/json" -d '{"email":"api@example.com","password":"parola-buna-1"}' | node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).token')
```

Add a task:

```bash
curl -s http://localhost:3000/api/tasks -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"title":"Buy milk","category":"Shopping","deadline":"2026-12-24"}'
```

See your tasks:

```bash
curl -s http://localhost:3000/api/tasks -H "Authorization: Bearer $TOKEN"
```

## Test it

The browser test needs Chromium, once:

```bash
npx playwright install chromium
```

Then, with the app running:

```bash
npm run e2e
```

## Deploy it

You need three free accounts: MongoDB Atlas for the data, Render for the API and Netlify for the page. Sign up to Render and Netlify with your GitHub account, so that they can see this repository.

1. **Atlas**, for the data:
   1. [Sign up](https://www.mongodb.com/cloud/atlas/register), click **Create**, choose **M0** (the free one), **AWS** and **Frankfurt**, and click **Create** again. `render.yaml` puts the API in Frankfurt too.
   2. Copy the password it suggests into a private note, then click **Create Database User**, **Add My Current IP Address** and **Finish and Close**.
   3. In the left menu, under **Security**, open **Database & Network Access**, then **IP Access List**. Click **Add IP Address**, type `0.0.0.0/0` and click **Confirm**. Render's free server has no address of its own, so the database has to answer every address. The long password protects it.
   4. On the cluster, click **Connect**, then **Drivers**. Copy the address that starts with `mongodb+srv://` into the note, and put the password in place of `<db_password>`.
2. **Render**, for the API: open [the form for this project](https://dashboard.render.com/blueprint/new?repo=https%3A%2F%2Fgithub.com%2Ftudor-adochiei%2Ftudulist). It reads `render.yaml` and asks for two values: `MONGODB_URI` is the address from your note, and `GEMINI_API_KEY` is your Gemini key. When it is done, copy the address of `tudulist-api`.
3. **netlify.toml**: if that address is not `https://tudulist-api.onrender.com`, open this file on GitHub, click the pencil, replace the address in `to` and commit.
4. **Netlify**, for the page: click **Add new project**, then **Import an existing project**, and choose GitHub and this repository. It reads `netlify.toml`. The address it gives you is the link to share.

Render's free server [falls asleep](https://render.com/docs/faq) after 15 minutes without visitors and needs about a minute to wake up. Open the link a minute before you show it to someone.

Google's [terms](https://aistudio.google.com/docs/terms) allow the free tier for your own tests, but an app offered to people in the EU, Switzerland or the UK needs a key from a project with billing turned on.

## Ready for quantum computers

A quantum computer could one day break RSA and elliptic curves, and then read HTTPS traffic that somebody recorded years before. It does not break hashes, or secret keys that are long enough. So this is what the app relies on:

| What | Protected by |
| --- | --- |
| Passwords in the database | bcrypt, in [`auth.ts`](server/src/auth.ts) |
| Log-in tokens | HMAC-SHA256 with a key of 256 random bits. The server does not start with a shorter one: [`index.ts`](server/src/index.ts) |
| The browser's connection to Netlify | HTTPS with X25519MLKEM768, a key exchange made for this. [Netlify uses it on every site](https://www.netlify.com/blog/netlify-post-quantum-posture/), and current versions of Chrome, Edge, Firefox and Safari ask for it |
| Netlify's connection to Render | The same key exchange, going by their documents: Netlify offers it, and Render is [behind Cloudflare](https://render.com/docs/ddos-protection), which [accepts it](https://developers.cloudflare.com/ssl/post-quantum-cryptography/) |
| Our server's connections to MongoDB Atlas and Gemini | Our side asks for the same key exchange first. Node does that since 22.20 and 24.5, which is why [`package.json`](package.json) requires those |

To see it on the deployed app, open it in Chrome, press F12 (Option+Command+I on a Mac), open the **Security** tab and reload the page. Under **Connection** it says `X25519MLKEM768`. If you do not see the tab, it is in the **⋮** menu, under **More tools**, and may be called **Privacy and security**.

To check any other address, put it at the end of this command. It says `yes` only if that server accepts the new key exchange:

```bash
node -e "const host = process.argv[1]; require('tls').connect({ host, port: 443, servername: host, ecdhCurve: 'X25519MLKEM768' }, () => { console.log('yes'); process.exit(); }).on('error', (error) => console.log('no:', error.message));" tudulist-api.onrender.com
```

Two things are not in our hands. MongoDB does not say whether Atlas accepts this key exchange; if it does not, that one connection uses the older kind. And the certificates of all websites are still signed the older way. That cannot be used on recorded traffic, only by somebody who already has such a computer.
