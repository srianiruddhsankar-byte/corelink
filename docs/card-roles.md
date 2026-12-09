# What each card is for (NEXT-14)

Proposed by Claude and approved by Ani, 2026-12-04. NEXT-09 to NEXT-12 build on these rules.

## One question per card
| Card | Answers | Holds |
|---|---|---|
| **Today** | "What needs me today, and when?" | Nothing of its own except reminders. It is a view over the other cards, plus Google Calendar later. |
| **To-do** | "What do I have to get done?" | One-off and repeating tasks, with an optional due date and time. Finished tasks go to History. |
| **Habits** | "Am I keeping my routines?" | Things you repeat to build a streak (daily or on set weekdays). Never "done for good". |
| **Week ahead** (replaces Notes) | "What's coming in the next days?" | Nothing of its own. A view over the next 7 days (from tomorrow): tasks with due dates, reminders, and Google Calendar events later, grouped by day. |
| **Reminders** (inside Today) | "Tell me at this moment." | A short line with a date and time. It stays until you tick Done, turning amber in the hour before its time and red once missed (Ani, 2026-12-04). |

How to tell them apart: if it has to be **finished**, it is a task. If it **repeats to build a streak**, it is a habit. If it only needs a **nudge at a time**, it is a reminder. Plain information (old notes) is kept in storage and backups, but has no card.

## What shows in Today, and why
Today shows only what is due or happening today, in time order:
1. **Reminders** for today (with their time).
2. **Calendar events** for today (NEXT-07).
3. **Tasks** that are overdue or due today. Overdue ones are marked in red and stay until done or moved.
4. **Habits**: one compact line, for example "Habits 2 of 5", that opens the Habits popup. Habit rows are not repeated in Today.

Not in Today: tasks with no due date or a later date, habits not scheduled today. Later days go to Week ahead.

Why this fixes the confusion: today, adding a habit makes it appear twice (Habits and Today), and a task due today also appears twice. With these rules a habit row lives only in Habits, and a task appears in Today only because its date is today, which is the reason it is there. New tasks start with **no due date**, so adding a task does not put it in Today unless you pick today.

## How the cards connect
- Ticking a task in Today ticks it in To-do, and the other way round. Same for undo.
- Clicking a task in Today opens that task's popup (the To-do one), not a copy.
- The habits line in Today opens the Habits popup.
- Clicking a task or reminder in Week ahead opens the same popup as in To-do or Today. When its day arrives it moves to Today.
- The Focus bar's goals link to tasks and habits; progress comes from those.
- Each card's colour (NEXT-15) carries into Today, so a task row in Today has the To-do colour.

## Open question: Reminders as a fifth card?
**Recommendation: keep reminders inside Today, and keep four cards.**
- Reminders are always about a time today or soon, which is exactly what Today is for. A separate card would show the same items twice again.
- Most of the time there are zero to two reminders, so their own card would sit mostly empty.
- A fifth card makes the phone layout tighter, and the no-scroll rule is hardest to keep there.
- Future reminders (not today) are seen and edited in the Today popup (NEXT-09), in a small "Upcoming reminders" list.

The "Today fills the left side" layout is still worth trying on laptop and iPad (landscape), with To-do, Habits and Week ahead stacked on the right. On phone the four cards stay in a 2x2 grid. That belongs to NEXT-15 (visual identity), not here.

**Revisit at NEXT-07 (Ani, 2026-12-04):** once Google Calendar is connected there will be many more reminders (birthdays, events, plans), so decide again then whether Reminders and events need their own card.

## 2026-12-05 update (Ani): Week ahead and the Focus bar
Ani asked what Notes offers over a normal notes app, compared similar apps (TickTick, Sunsama, Structured, Akiflow, Notion dashboards: nearly all put a calendar or week view next to tasks), and chose four tiles plus a Focus bar. A "Capture" inbox tile was considered and dropped.
- **Week ahead replaces Notes.** The next 7 days from tomorrow, grouped by day: tasks with a due date, reminders, and Google Calendar events (NEXT-07). Today stays about today only.
- **Focus bar.** A thin bar under the header with this week's top 3 goals and small progress bars, each goal linked to tasks and habits. It is a bar, not a tile, so the phone keeps four tiles and no scrolling.
- **Google Calendar:** today's events in Today, the next days' events in Week ahead.
- **Existing notes** are never deleted: they stay in storage, sync and export, and Jarvis can still use them as memory later.

## 2026-12-09: Repeating tasks vs habits (I-061, NEXT-23)
Docs only. Nothing in the app changes until Ani decides.

### How they work today
| | Repeating task (in To-do) | Habit (in Habits) |
|---|---|---|
| Purpose | A chore that comes back and has to be done. | A routine you want to build into a streak. |
| Schedule | Daily, set weekdays, or every N days. Fixed dates, or counted from when you finish it ("completion" mode). | Daily or set weekdays. |
| Has a time | Yes (optional due time, shows in Today and Week ahead). | No. |
| When done | That occurrence goes to History, the next one appears. | Ticked for the day; the tick can be undone. |
| Missing a day | The task goes overdue (red) and waits for you. | Nothing is overdue; the streak simply breaks. |
| Progress | Overdue count, History. | Streak (flame), week strip, month calendar. |
| Today card | Shows it when due, in time order. | Only a count ("Habits 2 of 3"), no rows. |
| Focus bar goals | Can link to it. | Can link to it. |

### Why keep them separate
- **Different promises.** A task says "this must get done, and it is late if not". A habit says "try to do this often", and being late would feel like nagging. Overdue red on a missed meditation is the wrong tone.
- **Different views.** Tasks live on a timeline (due time, Late, Next up). Habits are a daily checklist plus a streak. One list cannot be both without compromises.
- **Different success measures.** Tasks are judged by "done or not" and History. Habits are judged by consistency over weeks, which needs a streak and a calendar.
- **Fewer surprises for existing data.** Merging means a migration of synced records on every device, which is the riskiest kind of change for "never lose data".
- **Today stays calm.** Habit rows stay out of Today by design (one count line); merging would put them back.

### Why merge them
- **One idea to learn.** "Repeats" is one concept; two places to set it up is a small tax, and people already ask "should this be a task or a habit?"
- **Less code.** Recurrence rules exist twice (js/tasks.js and js/habits.js).
- **Habits with a time.** "Take pills at 9" fits both today; a merged item could have a time and a streak.
- **Streaks for chores.** Some tasks (water plants every 3 days) would like a streak too.

### Recommendation
**Keep them separate, and share the ideas where it is cheap:**
1. Keep two card types, with the one-line rule from above: *"Has to be finished → task. Repeats to build a streak → habit."* The Add popup could show that line under the Task/Habit switch (tiny change).
2. If Ani wants a time on a habit, add an optional "remind me at" to habits (it creates a nudge, not an overdue task) instead of merging.
3. If Ani wants streaks on chores, add a streak count to repeating tasks later, computed from their History. No data change.
4. Revisit a real merge only if people keep picking the wrong one.

**Decision for Ani:** keep separate (recommended), or ask for a merge plan (which would need its own migration design first).
