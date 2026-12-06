# Ideas

Every idea Ani has given, from the start, each with an ID (I-001 style; IDs are never reused). Status: **open**, **roadmap** (NEXT-id) or **built** (PR). Every PR that finishes an idea moves it to Built in the same PR. Ranked work lives in `roadmap/next.md`; full specs in `docs/specs/`.

## Open
- **I-001** — Reminders as a fifth card (Today on the left; To-do, Habits, Week ahead and Reminders on the right). Revisit at NEXT-07.
- **I-002** — Background with subtle interest (faint paper texture or abstract shapes), still flat, no gradients.
- **I-003** — Click the date to open a calendar (compact popover or bigger popup). Ties in with NEXT-07.
- **I-004** — Monthly and yearly goals beyond the weekly Focus bar, linked to Today, To-do and Habits.
- **I-005** — Daily focus widget showing only today's priorities.
- **I-008** — Daily opening streak with a freeze or grace day.
- **I-009** — "Delete my account and data" in the profile popup (export, confirm, remove cloud rows, sign out).
- **I-010** — Connect Jarvis key stays out of the profile popup by default.

## On the roadmap
- **I-015** — Connect Jarvis: per-account key to read today, add/tick tasks, track habits, use notes as memory. → NEXT-08

## Built
- **I-013** — Micro-interactions: tick animations, hover/press states, smooth popups, off with reduced motion. Built: tick pop and row fade (PR 77), popups fade and rise in, buttons dip when pressed (PR 78). → NEXT-13 (spec 5/5)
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
- **I-012** — Repeating tasks polish. Dropped: Ani is happy with repeating tasks as they are (2026-12-06). NEXT-02 closed.
- **I-011** — Capture card (quick inbox and daily note). Dropped: Week ahead took the Notes slot (PR 40) and will show Google Calendar.
