# tudulist

A task list with Tudor, a bot that reads your tasks and tells you what to do first. React, Vite and Tailwind on the client; Express 5 and MongoDB on the server. You can add tasks offline, and they sync when the connection returns.

What the app must do is in [SPEC.md](SPEC.md). How the code is organised is in [CLAUDE.md](CLAUDE.md).

## Run it

You need three free things:

1. **Node** 22.18 or later. Install the LTS version from https://nodejs.org/en/download: the `.pkg` installer on a Mac (macOS 13.5 or later), the `.msi` one on Windows.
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
| `JWT_SECRET` | Any long random text, without spaces |
| `GEMINI_API_KEY` | Your Gemini key |
| `PORT` | Leave it at 3000 |

### If it does not start

- `npm` is not found: close the window and open a new one, so that it notices Node.
- `JWT_SECRET is missing`: that line in `server/.env` is empty.
- `ECONNREFUSED 127.0.0.1:27017`: the database on your computer is not running, so start it (step 5 on a Mac). If you use Atlas, its address is not in `server/.env` yet.
- `querySrv ENOTFOUND`: the address in `MONGODB_URI` does not exist. Copy it from Atlas again.
- `bad auth`: the password in `MONGODB_URI` is wrong.
- `MongoServerSelectionError` with Atlas: your own address may have changed. Open **IP Access List** under **Network Access**, click **Add IP Address** and add your current one.

### Delete all accounts and tasks

This empties the database on your own computer, and you cannot undo it. Log out in the app, then run this in the project folder and start the app again:

```bash
node -e 'const { MongoClient } = require("mongodb"); (async () => { const c = await MongoClient.connect("mongodb://localhost:27017/tudulist"); await c.db().dropDatabase(); await c.close(); console.log("all accounts and tasks deleted"); })()'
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

1. **MongoDB Atlas**: create a free cluster and a database user, then copy the connection string. Render's free plan has no fixed address, so allow access from anywhere (`0.0.0.0/0`) and use a strong password.
2. **Render**: choose New, then Blueprint, and pick this repository. It reads `render.yaml` and asks for `MONGODB_URI` and `GEMINI_API_KEY`. Google's [terms](https://aistudio.google.com/docs/terms) allow the free tier for your own tests, but an app offered to people in the EU, Switzerland or the UK needs a key from a project with billing turned on.
3. **netlify.toml**: replace the address in `to` with the one Render gave your API, and push.
4. **Netlify**: add a new project from this repository. It reads `netlify.toml`. The address it gives you is the link to share.
