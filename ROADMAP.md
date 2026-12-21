# Roadmap

What is left, in order. Details are in [SPEC.md](SPEC.md).

1. **Run the full tests on the newest features.** The base app passed 41 of 42 checks before subtasks, priorities, tags, notes, search, calendar, matrix and focus timer were added; `npm run e2e` has not run since. Also try CSV and JSON import and export with the new fields.
2. **Try Tudor with a real API key.** Only a fake Claude API has been used. Check that answers are short, in the right language and about real tasks, then send priority, notes, tags and subtasks to Tudor too (`describeTask` in `server/src/bot.ts`).
3. **Commit, push and deploy.** Steps are in README.md: MongoDB Atlas, Render, Netlify.
4. **Fix the known problems** in SPEC.md section 9. Start with recurring tasks added twice and drops between equal positions.
5. **More TickTick features** (SPEC.md section 8), most useful first:
   1. Times on tasks, reminders and notifications
   2. Your own lists, folders and sections
   3. More repeat rules, typing dates in words
   4. Board and timeline views
   5. Undo and bin, habits, statistics
   6. Comments, attachments, assigning; phone app and widgets
