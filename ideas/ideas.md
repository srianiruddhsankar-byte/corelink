# Ideas

Every idea Ani has given, from the start, each with an ID (I-001 style; IDs are never reused). Status: **open**, **roadmap** (NEXT-id) or **built** (PR). Every PR that finishes an idea moves it to Built in the same PR. Ranked work lives in `roadmap/next.md`; full specs in `docs/specs/`.

## Open
(none: every open idea is ranked under On the roadmap)

## On the roadmap
- **I-066** — Weekly focus holds at least 10 goals (not 3); daily focus stays at 3 (Ani, 2026-12-11). → NEXT-28
- **I-067** — Remove yearly goals for now; keep daily, weekly and monthly. Revisit yearly later (Ani, 2026-12-11; undoes part of NEXT-27). → NEXT-28
- **I-068** — Polish pass 2: buttons with more depth, smoother animations, a more professional, cohesive look (Ani, 2026-12-11). → NEXT-29
- **I-069** — Task reminders one hour before the due time, with a Mark as done button in the notification (Ani, 2026-12-11). → NEXT-30
- **I-070** — When a change affects calendar events or notifications, update them automatically and tell the user what changed (Ani, 2026-12-11). → NEXT-31
- **I-071** — Show or hide repeating tasks in To-do (Ani, 2026-12-11). → NEXT-28
- **I-073** — Daily check-in: Corelink asks what tasks you have today, so the list stays up to date (Ani, 2026-12-16). → NEXT-33
- **I-074** — Corelink home screen widget (Ani, 2026-12-16). → NEXT-34
- **I-063** — Two-way calendar sync: a timed task sent to Google Calendar is linked and shows once, with its tick box; sources stay distinct, no duplicates or conflicting edits. Needs calendar write access (Ani, 2026-12-07). Built in NEXT-25a/b (per-task opt-in); later ideas are repeating tasks and Google deletes. → NEXT-25
- **I-008** — Daily opening streak with a freeze or grace day. → later list in next.md

## Built
- **I-072** — Task reminders as phone notifications, never email: tasks with no due date twice a day, tasks due with no time 3 times across working hours, tasks with a time at the due time; working hours follow a wake-up time in Settings (default 8 AM, so 9 AM to 9 PM); none for done tasks; several tasks share one notification and tapping opens the task (Ani, 2026-12-12). Built 2026-12-12. → NEXT-32
- **I-005** — Daily focus widget showing only today's priorities. Built 2026-12-10 as a "Today" view in the Focus bar (after Week, Month, Year): up to 3 priorities for today, linked to tasks and habits, gone the next day. A phone home-screen widget is not possible for a web app. → NEXT-28
- **I-004** — Monthly and yearly goals beyond the weekly Focus bar, linked to Today, To-do and Habits. Built 2026-12-10: tap the Focus bar ring to switch Week → Month → Year; each has up to 3 goals linked to tasks and habits. → NEXT-27
- **I-064** — Proactive task nudges (Duolingo-style), follow-up after a deadline ("done, or still open?"), and help rescheduling unfinished tasks (Ani, 2026-12-07). Built: follow-up and "Tomorrow" button (NEXT-26a), 9 PM "tasks still open" nudge with "Move to tomorrow" (NEXT-26c). → NEXT-26
- **I-065** — Actionable notifications: about 30 minutes after a timed task or eligible calendar item, ask if it was done and allow ticking it from the notification (Ani, 2026-12-07). Built: tasks in NEXT-26a (Done / Tomorrow), calendar events in NEXT-26b (Done marks the event, while Corelink is open). → NEXT-26
- **I-047** — Consistent colour palette (Ani, 2026-12-06). Built: every colour now comes from named palette values (one blue family for the Focus bar and calendar, one soft red for late items). → NEXT-18
- **I-048** — Kinder empty states (Ani, 2026-12-06). Built: "All caught up. Tap + to plan ahead.", "A clear day.", "Free day.", "Start a habit with +." and more. → NEXT-18
- **I-049** — More padding inside cards (Ani, 2026-12-06). Built. → NEXT-18
- **I-050** — Matching corner radii (Ani, 2026-12-06). Built: the last odd corners use one small radius. → NEXT-18
- **I-054** — Bolder card headings (Ani, 2026-12-06). Built: larger, heavier serif headings. → NEXT-18
- **I-002** — Background with subtle interest (Ani). Built: a faint paper grain on the page, still flat. → NEXT-18
- **I-003** — Tap the date to open a calendar and pick a past or near-future day (Ani, 2026-12-06). Built: "Pick a day" month popup; past days show what was done and habits ticked, today and later show what's planned. → NEXT-19
- **I-055** — On a future day, treat tasks due before it as done and show what's left to do by then (Ani, 2026-12-06). Built: the day shows only its own plan, plus "From today to then: N tasks due". → NEXT-19
- **I-051** — Calmer, less cluttered header (Ani, 2026-12-06). Already done: header buttons moved into the profile circle (PR 47) and the date sits in one clock pill (PR 59).
- **I-009** — "Delete my account and data" in the profile popup (export, confirm, remove cloud rows, sign out). Built with a Profile tidy-up (colour, tiles, switches, small animations). → NEXT-17
- **I-015** — Connect Jarvis: per-account key to read today, add/tick tasks, track habits, use notes as memory. → NEXT-08 (built 2026-12-06)
- **I-010** — Connect Jarvis key stays out of the profile popup by default. → NEXT-08 (no Jarvis button in the app)
- **I-013** — Micro-interactions: tick animations, hover/press states, smooth popups, off with reduced motion. Built: tick pop and row fade (PR 77), popups fade and rise in, buttons dip when pressed (PR 79). → NEXT-13 (spec 5/5)
- **I-014** — Google Calendar events in Today and Week ahead. → NEXT-07 (PR 71, live 2026-12-06)
- **I-043** — Finish Today and Week ahead now that the calendar is connected: an empty Today shows "Next up", Week ahead groups by day with times, event end times in the popup (Ani, 2026-12-06). → NEXT-07 finish (PR 73)
- **I-044** — Week ahead can switch to Month ahead (next 31 days); it always opens on Week (Ani, 2026-12-06). → NEXT-07 finish (PR 74)
- **I-045** — Week ahead felt like a second Today: make it a week layout (Ani, 2026-12-06). Built: seven day columns on laptop, seven day rows on phone and iPad; Today's empty state shows only the one next thing. → NEXT-07 finish (PR 75)
- **I-046** — Week ahead days scroll inside themselves, and tapping a day opens that day's plan alone (Ani, 2026-12-06). → NEXT-07 finish (PR 76)
- **I-018** — Two tabs must not erase each other's changes. → FIX-01
- **I-019** — No page scrolling; items show on the cards. → FIX-07 (PR 5)
- **I-020** — Undo: untick/delete habits, restore tasks. → FIX-02 (PR 8)
- **I-021** — Refresh at midnight. → FIX-03 (PR 9)
- **I-022** — Backup reminder. → FIX-04 (PR 12)
- **I-023** — Logins (Google and email link) with cloud sync so data survives a lost phone. → NEXT-05 (PRs 14-16)
- **I-024** — Define what each card is for. → NEXT-14 (PR 18)
- **I-025** — Visual identity: serif heading, mark, one colour per card. → NEXT-15 (PR 20)
- **I-026** — Analog clock with seconds. → NEXT-15 (PRs 20-21)
- **I-027** — Keep four equal cards, no gradients. → PR 21
- **I-028** — Click a card to open a detail popup (popups, not pages). → NEXT-09 (spec 2/5)
- **I-029** — Adding anything opens a popup, never jumps down the page. → NEXT-09
- **I-030** — Popups take their card's colour. → PR 36
- **I-031** — To-do sections (Late/Today/Later, One-off/Repeating). → NEXT-10
- **I-032** — History popup with search, date range and paging. → NEXT-10 (PR 57)
- **I-033** — Compact habit rows with 7-day dots. → NEXT-11 (PR 43)
- **I-034** — Habit calendar with Week / Month / Year views. → PR 44
- **I-035** — Streak flame with the day count inside, then layered. → PRs 44-46
- **I-036** — Week ahead tile replaces Notes. → NEXT-12 (PR 41)
- **I-037** — Focus bar with this week's top goals. → NEXT-16 (PR 42)
- **I-038** — Profile circle with Import/Export. → PR 47
- **I-039** — Notification switches in the profile popup. → NEXT-06b (PR 51)
- **I-040** — Install to home screen. → NEXT-06a (PRs 50, 55)
- **I-041** — Tidy Today card (Late/Today, habits footer) and fix Focus bar glitches. → PR 56
- **I-042** — Notes quadrant with search and tags (spec 5/5). → replaced by Week ahead; notes kept in storage/export
- **I-006** — Clock redesign in Corelink's style. → PR 59 (Outfit font, clock pill)
- **I-007** — Day, date and time layout. → PR 59
- **I-016** — Push alerts when the app is closed. → NEXT-06c (PRs 52-53, tested 2026-12-05)
- **I-017** — Your own logo as inspiration for the mark. → PR 55 (four linked rings)

## Dropped
- **I-052** — Analog clock in the centre of the laptop dashboard. Dropped: the centre holds the quick-add + button (Ani, 2026-12-06).
- **I-053** — Progress ring around that centre clock. Dropped with I-052 (Ani, 2026-12-06).
- **I-012** — Repeating tasks polish. Dropped: Ani is happy with repeating tasks as they are (2026-12-06). NEXT-02 closed.
- **I-011** — Capture card (quick inbox and daily note). Dropped: Week ahead took the Notes slot (PR 40) and will show Google Calendar.
