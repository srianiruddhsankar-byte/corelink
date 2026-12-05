# What each card is for (NEXT-14)

Proposed by Claude and approved by Ani, 2026-12-04. NEXT-09 to NEXT-12 build on these rules.

## One question per card
| Card | Answers | Holds |
|---|---|---|
| **Today** | "What needs me today, and when?" | Nothing of its own except reminders. It is a view over the other cards, plus Google Calendar later. |
| **To-do** | "What do I have to get done?" | One-off and repeating tasks, with an optional due date and time. Finished tasks go to History. |
| **Habits** | "Am I keeping my routines?" | Things you repeat to build a streak (daily or on set weekdays). Never "done for good". |
| **Capture** (was Notes) | "What's on my mind right now?" | Anything typed fast: it stays as a note, or one tap turns it into a task or reminder. Holds the daily note. Later, Jarvis's memory. |
| **Reminders** (inside Today) | "Tell me at this moment." | A short line with a date and time. It stays until you tick Done, turning amber in the hour before its time and red once missed (Ani, 2026-12-04). |

How to tell them apart: if it has to be **finished**, it is a task. If it **repeats to build a streak**, it is a habit. If it only needs a **nudge at a time**, it is a reminder. If it is just **information**, it stays a note in Capture.

## What shows in Today, and why
Today shows only what is due or happening today, in time order:
1. **Reminders** for today (with their time).
2. **Calendar events** for today (NEXT-07).
3. **Tasks** that are overdue or due today. Overdue ones are marked in red and stay until done or moved.
4. **Habits**: one compact line, for example "Habits 2 of 5", that opens the Habits popup. Habit rows are not repeated in Today.

Not in Today: tasks with no due date or a later date, habits not scheduled today, Capture notes.

Why this fixes the confusion: today, adding a habit makes it appear twice (Habits and Today), and a task due today also appears twice. With these rules a habit row lives only in Habits, and a task appears in Today only because its date is today, which is the reason it is there. New tasks start with **no due date**, so adding a task does not put it in Today unless you pick today.

## How the cards connect
- Ticking a task in Today ticks it in To-do, and the other way round. Same for undo.
- Clicking a task in Today opens that task's popup (the To-do one), not a copy.
- The habits line in Today opens the Habits popup.
- A Capture note (or one line of it) can become a task or reminder with one tap, but notes never show in Today.
- The Focus bar's goals link to tasks and habits; progress comes from those.
- Each card's colour (NEXT-15) carries into Today, so a task row in Today has the To-do colour.

## Open question: Reminders as a fifth card?
**Recommendation: keep reminders inside Today, and keep four cards.**
- Reminders are always about a time today or soon, which is exactly what Today is for. A separate card would show the same items twice again.
- Most of the time there are zero to two reminders, so their own card would sit mostly empty.
- A fifth card makes the phone layout tighter, and the no-scroll rule is hardest to keep there.
- Future reminders (not today) are seen and edited in the Today popup (NEXT-09), in a small "Upcoming reminders" list.

The "Today fills the left side" layout is still worth trying on laptop and iPad (landscape), with To-do, Habits and Capture stacked on the right. On phone the four cards stay in a 2x2 grid. That belongs to NEXT-15 (visual identity), not here.

**Revisit at NEXT-07 (Ani, 2026-12-04):** once Google Calendar is connected there will be many more reminders (birthdays, events, plans), so decide again then whether Reminders and events need their own card.

## 2026-12-05 update (Ani): Capture and the Focus bar
Ani chose four tiles plus a Focus bar, after asking what Notes offers over a normal notes app.
- **Capture replaces Notes.** A quick inbox and daily note in one: type anything fast, keep it as a note or turn it into a task or reminder with one tap. "Today's note" opens one note per day. Existing notes are kept and become Capture notes. Long-term notes belong in a real notes app.
- **Focus bar.** A thin bar under the header with this week's top 3 goals and small progress bars, each goal linked to tasks and habits. It is a bar, not a tile, so the phone keeps four tiles and no scrolling.
- **Schedule stays inside Today.** Reminders and, with NEXT-07, Google Calendar events show in Today's timeline; the Today popup shows the full day and the coming days. No separate Schedule tile.
