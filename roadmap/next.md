# Next

Ranked high to low priority. Start only after every fix in `roadmap/now.md` is done, and only one at a time.
Full specs for NEXT-09 to NEXT-13 are in `docs/specs/` (Ani's specs 2/5 to 5/5; spec 1/5 was never given, so ask Ani before planning it). Split each spec into PR-sized tasks and get Ani's OK on the split before building.

1. **NEXT-05 — Online data and logins (Supabase)** ✅ Done (PRs 14-16). Moved first (Ani, 2026-12-03): Ani wants automatic backup instead of the manual reminder. Google and email-link sign-in, private data per person (Row Level Security), offline-first sync that never silently overwrites. Data survives a lost phone. Three PRs:
   - ✅ **05a — Database** (PR #14): `supabase/migrations/001_records.sql` (one `records` table, RLS, tombstones, versioned `sync_push`). Ani runs it in the Supabase SQL editor.
   - ✅ **05b — Sign-in:** Supabase JS client, `js/config.js` with the public URL and publishable key, Google and email-link sign-in in a popup. The app still works signed out.
   - ✅ **05c — Sync:** offline-first sync through the storage layer, conflict copies instead of overwrites, then remove the backup reminder. Test with two accounts.
2. **NEXT-14 — Define the four quadrants (do first, no code).** ✅ Done: [docs/card-roles.md](../docs/card-roles.md), approved by Ani 2026-12-04. Write down what Today, To-do, Habits and Notes (and reminders) are each for, what shows in Today and why (today adding a habit or to-do also puts it in Today, which is confusing), and how the quadrants link. Decide whether Reminders stay inside Today or become their own card (open question, see `ideas/ideas.md`). Get Ani's OK before NEXT-09 to NEXT-12 build on it (Ani, 2026-12-04).
3. **NEXT-15 — Visual identity.** ✅ Done: serif Corelink heading with a four-colour mark, small analog clock beside the date, one colour per card carried into its popup, flat paper cards. Ani kept the four equal cards (no Today-left layout) and will supply a logo idea later. Backup buttons move in NEXT-09 as planned. Stronger Corelink heading (better font and treatment), cleaner date and time (try an analog clock), and one meaningful colour per quadrant that carries into its popup. Stays light "soft paper". Each colour lands with its quadrant's redesign below.
4. **NEXT-09 — Quadrant detail views** ([spec 2/5](../docs/specs/quadrant-detail-views.md)). Click any card to open a roomier popup for Today, To-do, Habits or Notes, with one clear way to close it. Redesign one quadrant at a time, one PR each, Today first (Ani, 2026-12-04). ✅ Today, To-do, Notes (replaced by Week ahead in NEXT-12) and Habits done (History has its own popup). ✅ Import/Export moved into the profile popup: a round profile circle replaces the header buttons (Ani, 2026-12-05). NEXT-09 is done. Popups, not separate pages (Ani, 2026-12-03).
5. **Now (Ani, 2026-12-05): tidy the Today tile (clearer order and hierarchy) and fix the Focus bar (looks off, glitches).** Then:
5. **NEXT-10 — To-do organization and History** ✅ Done. Card sections came from Ani's later To-do card choices (One-off / Repeating, Late / Today / Later chips, 2026-12-04); the popup keeps Overdue / Today / Upcoming / No due date. History popup with search, date range and pages of 50 (`js/history.js`, 2026-12-05). ([spec 3/5](../docs/specs/todo-organization-history.md)). Colored Overdue / Today / Upcoming / No due date sections on the card; History moves from the dropdown to its own popup with search, date filter and paging. Replaces NEXT-01.
6. **NEXT-02 — Repeating tasks: polish.** Make repeat settings simple to set and easy to read on the card.
7. **NEXT-11 — Habit tracker redesign** ✅ Mostly done (PRs 43-46: popup, streak flame, week/month/year calendar). ([spec 4/5](../docs/specs/habit-tracker-redesign.md)). Compact one-line habit rows with a small 7-day dot tracker; more history in the detail view. Replaces NEXT-03.
8. **NEXT-12 — Week ahead tile (replaces Notes, Ani 2026-12-05).** ✅ Done. The old note editor code (js/app.js, note popup) is now unused and can be removed in a later cleanup; notes stay in `js/notes.js`, storage, sync and export. See the 2026-12-05 update in [card-roles](../docs/card-roles.md). Card: next 7 days from tomorrow, grouped by day (tasks with due dates, reminders), items open their usual popup. Popup: the full week with "+ Add" for a day. Existing notes are kept in storage and export, with no card.
8b. **NEXT-16 — Focus bar.** ✅ Done. Goals are stored in the notes collection as `kind: "goal"` (one per week, Monday start), so no database change was needed. Thin bar under the header with this week's top 3 goals and small progress bars, each linked to tasks and habits.
9. **NEXT-13 — Micro-interactions and animations** ([spec 5/5, sections 5–9](../docs/specs/notes-and-animations.md)). Brief tick animations, hover and press states, smooth popup/view transitions; off with reduced motion.
10. **NEXT-06 — Install to home screen and notifications.** ✅ Done (PRs 50-53, 55; push tested 2026-12-05). Installable app; per-type switches (reminder at its time and due-task alerts on; 8 AM summary and evening habit nudge off).
   - ✅ **06a — Install to home screen:** manifest, icons, offline service worker (`sw.js`, `js/pwa.js`).
   - ✅ **06b — Notification switches** in the profile popup, with alerts while the app is open (`js/notifications.js`).
   - ✅ **06c — Push when the app is closed:** code merged (`js/push.js`, `supabase/functions/send-push`, migrations 002 and 003). Waiting on Ani's setup: VAPID keys, run 002, deploy send-push, run 003, then the public key goes in `js/config.js`.
11. **NEXT-07 — Google Calendar.** Show today's events in Today and the next days' events in Week ahead (Ani 2026-12-05), following the Today rules from NEXT-14. Revisit Reminders as their own card here, since calendar adds many more (Ani, 2026-12-04).
12. **NEXT-08 — Connect Jarvis (optional).** Per-account secret key so Jarvis can read today, add and tick tasks, track habits and use notes as memory.

## Replaced (IDs kept, not reused)
- **NEXT-01 — To-do: content first** → covered by FIX-07 and NEXT-10.
- **NEXT-03 — Habits: polish** → covered by NEXT-11.
- **NEXT-04 — Notes: polish** → covered by NEXT-12.

New ideas go in `ideas/ideas.md` until they're ranked here.
