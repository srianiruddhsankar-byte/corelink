# Done

Finished ideas and problems, with their original IDs.

- **I-008** — Daily opening streak with a freeze or grace day. Built by NEXT-35 (2026-12-16): a flame by the profile circle shows the days in a row you've opened Corelink (from 2 days); one missed day in any 7 is forgiven. Syncs between devices.
- **P-024** — The centre + went see-through on hover (Ani, 2026-12-11). Fixed by FIX-24: its hover colour referred to itself; now a solid darker orange.
- **P-025** — Stray dots on To-do rows (Ani, 2026-12-11). Fixed by FIX-24: the dots before the To-do popup's section titles are removed.
- **P-026** — Week ahead day-by-day highlighting was missing (Ani, 2026-12-11). Ani meant a hover highlight per day, like buttons (2026-12-16). Fixed by FIX-24: each day gets an outline, lighter fill and shadow on hover.
- **P-022** — Google Calendar asked to reconnect again and again (Ani, 2026-12-11). Fixed by FIX-22: a temporary Google error or rate limit no longer counts as lost access. Needs `google-calendar` redeployed.
- **P-019** — On phones, elements overlapped and buttons were cramped (Ani, 2026-12-11). Fixed by FIX-19: header stays on one row at 360px, smaller centre +, Profile switch labels wrap.
- **P-021** — Task reminders arrived about 10 minutes late (Ani, 2026-12-11). Fixed by FIX-21: pushes go out with high urgency so Android doesn't hold them. Needs `send-push` redeployed.
- **P-020** — The To-do card showed only 2 of 4 today tasks on a laptop and left space unused (Ani, 2026-12-11). Fixed by FIX-20: today's tasks come first, "+N more" moved beside the column title, tighter rows on wide screens.
- **P-023** — Saving a task with a blank priority could fail (Ani, 2026-12-11). Fixed by FIX-23: blank saves as Normal.
- **I-073** — Daily check-in: Corelink asks "What's on today?" once a day (Ani, 2026-12-16). A notification at the wake-up time, or the first time you open Corelink after waking, opens a popup listing today's tasks with a box to add more (due today, Normal). Switch "Daily check-in" in Profile, on by default. Built by NEXT-33.
- **P-017** — "Add to Google Calendar" did nothing. Causes: the update asked for a 62 day window but the function allows 33 (PR 103), and failures were silent (PR 102/104: shown in Profile with the function's reason, plus Reconnect and Try again). Fixed by FIX-17; Ani confirmed tasks reach Google Calendar (2026-12-11).
- **I-001** — Reminders as a fifth card. Dropped: Ani decided 2026-12-11 to keep exactly four cards.
- **P-018** — A task saved with priority "normal" in lower case (Jarvis used to do this), or with no priority, showed a blank priority in its popup and could not be saved (Ani, 2026-12-11). Fixed by FIX-18: on load and on sync Corelink changes it to High, Normal or Low (missing becomes Normal) and saves the fix, and the popup shows Normal. Reminders unchanged.
- **I-062** — Mark Google Calendar events done or missed. Tap an event in Today → popup with Done / Missed (and Open in Google Calendar). Done events are struck through with a ✓, missed ones get a red "Missed". Marks sync; the event in Google is untouched. Built by NEXT-24. Missed was removed 2026-12-10 (Ani: no purpose); only Done remains.
- **I-061** — Repeating tasks vs habits defined (docs only): written up in `docs/card-roles.md` (2026-12-09) with reasons to keep them separate vs merge. Recommendation: keep separate. Built by NEXT-23. Ani decided 2026-12-09: keep them separate, change nothing.
- **I-060** — Sparse dashboard look. Ani picked "roomier rows" (2026-12-09) over a faint card icon: a card with 4 rows or fewer gets taller rows and bigger text on laptop and iPad. Built by NEXT-22.
- **I-056** — Habits progress now sits in the Habits card header ("2 of 3" with a small bar; count only on phones), not in Today. Built by NEXT-21.
- **I-057** — Week ahead days rise in one after another when the page opens (only once, off with reduced motion). Built by NEXT-21.
- **I-058** — Week ahead shows its date range ("Dec 9 – 15") next to the title on laptop and iPad; the Focus bar keeps this week's dates. Built by NEXT-21.
- **I-059** — Weeks start on Sunday: Focus bar goals and the Pick a day calendar. Goals made under Monday weeks still show. Built by NEXT-21.
- **P-016** — The AM/PM in the header clock still shifted a little on every tick (Ani, 2026-12-08). The clock font has no fixed-width digits, so `tabular-nums` did nothing. Fixed by FIX-16: each digit sits in an equal-width cell.
- **P-015** — `tests/midnight.test.js` failed on main. Not an app bug: the test predated the "Next up ... Tmrw" peek on a clear day. Fixed by FIX-15: the test allows the peek and checks it turns into a real Today row after midnight.
- **P-013** — Calendar events and tasks looked alike. Fixed by FIX-13: events have no tick box and no coloured edge, just a small calendar mark on a light blue wash; tasks keep tick boxes, now also in the Week ahead popup; everything stays in one time order.
- **P-010** — Clipped text and tiny labels. Fixed by FIX-10: no label under 12px; on phones task titles get two lines and the time chip sits under the title, with a smaller AM/PM.
- **P-012** — Late / Now / Today headings blended into the card. Fixed by FIX-12: they use the card's colour, heavier and slightly larger.
- **P-008**, **P-009** — Analog clock jitter and missing hour marks. Fixed by FIX-09: the clock ticks on the real second, the minute hand steps once a minute, and the face has 12 dashes (no numerals).
- **P-014** — The page scrolled again. Fixed by FIX-14: the page itself is locked (no scroll or overscroll at all), and on short screens such as a phone turned sideways the cards shrink to fit instead of pushing the page past the screen.
- **P-011** — On phones, popups sat at the bottom of the screen. Fixed by FIX-11: they open in the middle of the screen at every size.
- **P-007** — The cards looked flat, with no depth behind the tiles. Fixed by FIX-08: the four cards and the Focus bar sit on a soft, warm paper shadow, and cards lift slightly on hover (laptop).
- **P-002** — Two open tabs overwrote each other's saved data. Fixed by FIX-01: every save reads the newest data in the same storage transaction, and other open tabs refresh on their own.
- **P-003** — No way to untick a habit, delete a habit, or restore a task from History. Fixed by FIX-02: habits can be unticked and deleted (with a confirm), and History has a Restore button.
- **P-004** — Today and To-do didn't refresh at midnight while the page stayed open. Fixed by FIX-03: the cards redraw on their own when the date changes, including after sleep or returning to the tab.
- **P-001** — `js/storage.js` still migrated old localStorage data into IndexedDB. Removed by FIX-05: every live copy of the app has used IndexedDB, so there is no old data to bring over (old localStorage data, if any, is left untouched).
- Analog clock instead of the digital one in the header. Done in NEXT-15: a small analog clock sits beside the date and time.
- **P-005** — Data lived only in one browser, with no reminder to back up. Fixed by FIX-04 (backup reminder), then NEXT-05 (logins and cloud sync, PRs 14-16).
- **P-006** — Habit popup calendar put the start date in the wrong weekday column. Fixed by PR 44: the new Week / Month / Year calendar lines days up with Sunday-first weekday labels.
