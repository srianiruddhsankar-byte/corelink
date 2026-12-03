# Feature specs

Ani's feature specs, saved word for word (lightly formatted) so a future task can build each one without asking again.
They are **ranked features, not fixes**: build them only after everything in `roadmap/now.md` is done, in the order given in `roadmap/next.md`.

| Spec | File | Roadmap |
|---|---|---|
| 1/5 | not provided yet | ask Ani before planning |
| 2/5 Quadrant detail views | [quadrant-detail-views.md](quadrant-detail-views.md) | NEXT-09 |
| 3/5 To-do organization and History | [todo-organization-history.md](todo-organization-history.md) | NEXT-10 (replaces NEXT-01) |
| 4/5 Habit tracker redesign | [habit-tracker-redesign.md](habit-tracker-redesign.md) | NEXT-11 (replaces NEXT-03) |
| 5/5 Notes, micro-interactions and animations | [notes-and-animations.md](notes-and-animations.md) | NEXT-12 notes (replaces NEXT-04), NEXT-13 animations |

## How to use a spec
- Each spec ended with "Implement directly". The repo rules still apply: one small PR per task (about 300 changed lines), so split a spec into several tasks in `roadmap/next.md` first and get Ani's OK on the split.
- **Detail views are popups, not separate pages** (Ani, 2026-12-03). Read every "page" in the specs as "popup".
- Read the notes box at the top of each spec before building. It lists what to keep from fixes already shipped.
- The no-scroll rule wins where a spec is unclear: the dashboard is one screen with no page scrolling (Ani, 2026-12-03).
