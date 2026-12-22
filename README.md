# tudulist

A task list with Tudor, a bot that reads your tasks and tells you what to do first. React, Vite and Tailwind on the client; Express 5 and MongoDB on the server. You can add tasks offline, and they sync when the connection returns.

What the app must do is in [SPEC.md](SPEC.md). How the code is organised is in [CLAUDE.md](CLAUDE.md).

## Run it

You need three free things:

1. **Node** 22.18 or later. Install the LTS version from https://nodejs.org/en/download: the `.pkg` installer on a Mac (macOS 13.5 or later), the `.msi` one on Windows.
2. **A MongoDB database.** Sign up for MongoDB Atlas at https://www.mongodb.com/cloud/atlas/register, then:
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

4. Create the settings file and open it:

   ```bash
   cp server/.env.example server/.env
   ```

   ```bash
   open -e server/.env
   ```

5. Fill it in ([what goes in it](#what-goes-in-serverenv)) and save it with Command+S.
6. Start the app:

   ```bash
   npm run dev
   ```

7. When you see `API on http://localhost:3000`, open http://localhost:5173 and create an account.

To stop the app, press Control+C. Next time you need only steps 2, 6 and 7.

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
| `MONGODB_URI` | The address from Atlas, with your password in place of `<db_password>`. If you run MongoDB on your own computer, keep the address in the file. |
| `JWT_SECRET` | Any long random text, without spaces |
| `GEMINI_API_KEY` | Your Gemini key |
| `PORT` | Leave it at 3000 |

### If it does not start

- `npm` is not found: close the window and open a new one, so that it notices Node.
- `bad auth`: the password in `MONGODB_URI` is wrong.
- `MongoServerSelectionError`: the database cannot be reached. If you use Atlas, your address may have changed: open **IP Access List** under **Network Access**, click **Add IP Address** and add your current one.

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

1. **MongoDB Atlas**: create a free cluster and a database user, then copy the connection string. Render's free plan has no fixed address, so allow access from anywhere (`0.0.0.0/0`) and use a strong password.
2. **Render**: choose New, then Blueprint, and pick this repository. It reads `render.yaml` and asks for `MONGODB_URI` and `GEMINI_API_KEY`. Google's [terms](https://aistudio.google.com/docs/terms) allow the free tier for your own tests, but an app offered to people in the EU, Switzerland or the UK needs a key from a project with billing turned on.
3. **netlify.toml**: replace the address in `to` with the one Render gave your API, and push.
4. **Netlify**: add a new project from this repository. It reads `netlify.toml`. The address it gives you is the link to share.
