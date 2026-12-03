# Next

Ranked high to low priority. Start only after every fix in `roadmap/now.md` is done, and only one at a time.
Full specs for NEXT-09 to NEXT-13 are in `docs/specs/` (Ani's specs 2/5 to 5/5; spec 1/5 was never given, so ask Ani before planning it). Split each spec into PR-sized tasks and get Ani's OK on the split before building.

1. **NEXT-09 — Quadrant detail views** ([spec 2/5](../docs/specs/quadrant-detail-views.md)). Click any card to open a roomier view of Today, To-do, Habits or Notes, with one clear way back. **Open question:** dedicated pages (spec) or popups (what PR #5 built and Ani asked for on 2026-12-03). Ani decides first.
2. **NEXT-10 — To-do organization and History** ([spec 3/5](../docs/specs/todo-organization-history.md)). Colored Overdue / Today / Upcoming / No due date sections on the card; History moves to its own view with search, date filter and paging. Replaces NEXT-01.
3. **NEXT-02 — Repeating tasks: polish.** Make repeat settings simple to set and easy to read on the card.
4. **NEXT-11 — Habit tracker redesign** ([spec 4/5](../docs/specs/habit-tracker-redesign.md)). Compact one-line habit rows with a small 7-day dot tracker; more history in the detail view. Replaces NEXT-03.
5. **NEXT-12 — Notes workspace** ([spec 5/5, sections 1–4](../docs/specs/notes-and-animations.md)). Search and previews on the card; list, editor, tags and formatting in the Notes view. Replaces NEXT-04.
6. **NEXT-13 — Micro-interactions and animations** ([spec 5/5, sections 5–9](../docs/specs/notes-and-animations.md)). Brief tick animations, hover and press states, smooth popup/view transitions; off with reduced motion.
7. **NEXT-05 — Online data and logins (Supabase).** Google and email-link sign-in, private data per person (Row Level Security), offline-first sync that never silently overwrites. Data survives a lost phone. Needs SETUP-01 to 03 done by Ani.
8. **NEXT-06 — Install to home screen and notifications.** Installable app; per-type switches (reminder at its time and due-task alerts on; 8 AM summary and evening habit nudge off).
9. **NEXT-07 — Google Calendar.** Show today's events in the Today card.
10. **NEXT-08 — Connect Jarvis (optional).** Per-account secret key so Jarvis can read today, add and tick tasks, track habits and use notes as memory.

## Replaced (IDs kept, not reused)
- **NEXT-01 — To-do: content first** → covered by FIX-07 and NEXT-10.
- **NEXT-03 — Habits: polish** → covered by NEXT-11.
- **NEXT-04 — Notes: polish** → covered by NEXT-12.

New ideas go in `ideas/ideas.md` until they're ranked here.
