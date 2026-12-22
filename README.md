# tudulist

A task list with Tudor, a bot that reads your tasks and tells you what to do first. React, Vite and Tailwind on the client; Express 5 and MongoDB on the server. You can add tasks offline, and they sync when the connection returns.

What the app must do is in [SPEC.md](SPEC.md). How the code is organised is in [CLAUDE.md](CLAUDE.md).

## Run it

You need Node 22.18 or later and a MongoDB database, either local or a free MongoDB Atlas cluster.

```bash
npm install
```

```bash
cp server/.env.example server/.env
```

Fill in `server/.env`. `GEMINI_API_KEY` is for Tudor: create a free key at https://aistudio.google.com/apikey. The rest of the app works without it.

```bash
npm run dev
```

Open http://localhost:5173.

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
