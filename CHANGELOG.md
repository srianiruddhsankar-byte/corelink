# Changelog

## Unreleased — Release 1 (in progress)

### Added
- Connect Jarvis (NEXT-08, Ani, 2026-12-06): Jarvis is optional and has no button in the app, since most people won't use it (Ani, 2026-12-06). The owner makes a secret key in the Supabase SQL Editor with `select public.jarvis_key_new('email')` (shown once, only its hash is stored). With it Jarvis can read and update this account's tasks, habits and notes through two database functions (`supabase/migrations/005_jarvis.sql`), with the same version checks as sync and only ever on this account's rows. A new key or `jarvis_key_revoke('email')` stops the old key at once. Needs migration 005 run once in Supabase.

### Changed
- Popups and buttons (NEXT-13 part 2, 2026-12-06): popups fade and rise in (on phones the bottom sheet slides up) and fade out when closed; buttons dip slightly when pressed. Off with reduced motion.
- Tick animation (NEXT-13 part 1, 2026-12-06): ticking a task or habit gives the box a quick pop and the row fades softly for about 0.2 s before the list updates. Saving starts right away. Off when the device asks for reduced motion.
- Week ahead days (Ani, 2026-12-06): every day on the card lists all its things and scrolls inside itself (down in the laptop columns, sideways in the phone rows), and tapping a day opens that day's plan alone, with Week / Month to go back.
- Week ahead is a week now (Ani, 2026-12-06): the card shows all seven days, as columns side by side on laptop (first three things per day with times) and as slim day rows on phone and iPad (first thing plus a count). Free days stay light. An empty Today now shows just the one next thing, so it no longer repeats Week ahead.
- Month ahead (Ani, 2026-12-06): the Week ahead popup has a Week / Month switch. Month shows the next 31 days (only days with something on them); the popup always opens on Week, and the card stays the week. Calendar events are fetched for 31 days (the google-calendar function now allows up to 33 days; until it is redeployed the app falls back to 7 days).
- Today and Week ahead finished with Google Calendar (NEXT-07, Ani, 2026-12-06): when nothing is on today, the Today card shows "Next up" with the next 3 things this week; Week ahead groups rows under each day with their times (day labels show on phones too); the Week ahead popup shows when each event ends and lists each day in time order.
- Card depth (FIX-08, P-007, Ani, 2026-12-06): the four cards and the Focus bar sit on a soft, warm paper shadow so they stand off the page; on laptop a card lifts slightly on hover. No gradients.
- Card buttons (Ani, 2026-12-06): each card's + Add and "+N more" buttons are filled a shade darker than the card, like the Focus bar's + button. Today says "Nothing scheduled today." when it has nothing, instead of an empty card above the habits footer.
- Focus bar add button (Ani, 2026-12-06): same rounded square as the cards' + buttons, filled a shade darker than the blue bar, with a drawn plus that sits exactly in the centre.
- Focus bar (Ani, 2026-12-06): "This week" is now a blue serif heading like the card titles, and the add button is a solid blue round "+" (or "+ Add goal" pill when empty).
- Focus bar (Ani, 2026-12-06): back to rounded pills that fill with progress, now on a soft blue bar instead of white paper.
- Focus bar polish (Ani, 2026-12-06): deeper blue, goals as crisp paper chips with a thin progress line along the bottom and a filled ✓ when done, and the heading reads "This week" with the week's dates instead of small capitals.
- Focus bar redesign (Ani, 2026-12-06): a small ring on the left shows the week's progress across all goals, and each goal is a rounded pill that fills left to right as it progresses, with a ✓ when done.
- Today is a timeline (Ani, 2026-12-06): late items on top, then reminders and tasks with a time in time order with a "Now" line that moves each minute. Tasks due today with no time follow under "Any time" (they briefly folded into one line, which left the card looking empty). Habits stay as the footer.
- Phone layout polish (Ani, 2026-12-06): the Corelink wordmark and clock use the Outfit font (self-hosted Latin subset in `fonts/`, SIL OFL), and the clock sits in a rounded pill. A round quick-add "+" sits where the four cards meet on every screen size and opens the Add popup with a Task / Reminder / Habit switch. The Habits progress footer stays at the bottom of the Today card, under a divider.
- History popup (NEXT-10, 2026-12-05): finished tasks show newest first under day headings (Today, Yesterday, Thu, Dec 3), with a search box (title and details), From / To dates, and 50 at a time with "Show older". Each row shows when it was done, its old due date, priority and details, and keeps Restore. New file `js/history.js`. Test: `tests/history.test.js`.
- Today card and Focus bar tidy-up (Ani, 2026-12-05). Today groups items under "Late" and "Today", sorts each by time, lines up reminder and task rows, and shows habits as a footer with a small progress bar; "+N more" shares that footer line. The Focus bar ("This week") now uses the card paper look: goals sit side by side with a percent and a thin bar, "+" follows them, and an empty week says "Up to 3 goals for the week."
- Fixed: the "Loading your saved data…" line and other status messages pushed the Focus bar and cards down, then jumped back. Status messages now float at the bottom like the Undo bar, and the Focus bar stays hidden until its first render.

### Removed
- Old Notes card code (2026-12-05): the unused note popup, its editor and its styles are gone. Saved notes stay in storage, sync and export/import, and `js/notes.js` remains as their data helper.

### Added
- Google Calendar (NEXT-07, 2026-12-06): Profile → "Connect Google Calendar" asks Google for read-only access once. Today shows all-day events on top and timed events in the timeline with the Now line; Week ahead shows the next 7 days' events (card and popup); the Today popup lists them under "Calendar". Tapping an event opens it in Google Calendar. Events refresh every 15 minutes and stay on the device for offline use; signing out clears them. The Google token is kept only on the server by a new `google-calendar` Edge Function (table `google_calendar_tokens`, migration 004, RLS with no app access). New file `js/calendar.js`. Test: `tests/calendar.test.js`. A short privacy page (`privacy.html`) explains what Corelink keeps and how calendar access works, for Google's consent screen.
- New Corelink logo (Ani's four linked rings, 2026-12-05) for the header, app icon and favicon. Notifications get a white status-bar icon (`icons/badge-96.png`) so Android shows the logo instead of a blank square. An "Install Corelink app" button appears in the Profile popup when the browser can install it (iPad and iPhone get a one-line Share, then Add to Home Screen hint).
- Push notifications (NEXT-06c, 2026-12-05): when signed in, a device that allows notifications registers with Supabase, and a `send-push` Edge Function, run every minute by a cron job, sends due alerts in that device's time zone even when Corelink is closed. Same rules and switches as the in-app alerts; each alert is sent once. New table `push_subscriptions` (RLS, devices register through `push_register`). Push stays off until the VAPID public key is in `js/config.js`. Tests: `tests/send-push.test.js`, `tests/push-sql.test.sh`.
- Notifications (NEXT-06b, 2026-12-05): a Notifications section in the Profile popup with one switch per type: Reminders and Due tasks start on, 8 AM summary and 8 PM habit nudge start off. An "Allow notifications on this device" button asks the browser once. Alerts show while Corelink is open (or open in the background); each shows once, and alerts more than 15 minutes late are skipped. Tapping one opens Corelink. Switches are saved per device. Test: `tests/notifications.test.js`.
- Install to home screen (NEXT-06a, 2026-12-05): Corelink has an app icon and a web app manifest, so it can be added to the home screen on Android, iPad and Mac and opens in its own window. A small service worker (`sw.js`) keeps a copy of the app so it opens offline with your saved data; it always tries the network first, so updates show right away. Test: `tests/pwa.test.js`.
- Profile circle (Ani, 2026-12-05): the Sign in / Account, Export and Import buttons leave the header. A round profile button shows your initial when signed in (a person icon when not) and opens a small Profile popup with sign-in, sync status, sign out, and Export / Import. The 7-day backup reminder now shows as a dot on the circle.
- Streak flame has three layers (deep orange, orange, yellow core) with the count on the core; grey layers at 0 (Ani, 2026-12-05).
- Streak flame (Ani, 2026-12-05): a drawn orange flame with the day count inside replaces the 🔥 emoji on the Habits card, the Habits popup rows and the habit popup; grey when the streak is 0.
- Habit calendar views (Ani, 2026-12-05): streaks show a 🔥 flame. A habit's popup has a Week / Month / Year switch: this week as filled boxes (default), a month calendar you can page back through with ‹ ›, and a year grid of the past 53 weeks. Done days are solid boxes, missed days soft, other days faint. Replaces the five-week calendar. New file `js/habit-calendar.js`.
- Habits popup (NEXT-09, part 4): one compact row per habit with its tick box, schedule and streak, and 7 small dots for the past week, so many habits fit with no scrolling. A habit's popup shows the last five weeks as a small calendar (ticked days filled in) and a one-line history ("Done 6 times in all, 4 in the last 30 days. Last done Dec 4") instead of long lists. Test: `tests/habits.test.js`.
- Focus bar (NEXT-16): a thin bar under the header with up to 3 goals for this week, each with a small progress bar. "+ Weekly goal" or a goal opens a popup to name it and link tasks and habits; progress comes from linked tasks done and habit days ticked this week, or "Mark the whole goal done". Delete asks first. Goals are saved with notes (`kind: "goal"`), so they sync and export with no database change, and stay out of the notes list. Test: `tests/focus.test.js`.
- Week ahead tile (NEXT-12) replaces Notes: the next 7 days from tomorrow, with tasks that have a due date and reminders, each row showing its day (Tmrw, Tue 8). Ticking a task works as in To-do, a task opens its usual popup and a reminder opens Today. The popup lists all 7 days, each with "+ Add" for a task due that day. Old notes are kept in storage, sync and export, with no card. Test: `tests/week.test.js`.
- Notes popup (NEXT-09, part 3): note previews show plain text (no `#`, `**` or `- [ ]` marks) and skip the line already used as the title, both on the card and in the popup. Each note in the popup shows when it was last edited and its tags. The search box and editor are tidier: one-letter format buttons, tags under the text, and the preview folded away, so Pin and Delete fit on a phone without scrolling.
- Deleting a task, habit or note now asks first in Corelink's own popup (in the card's colour, red Delete button), and the note popup is now in the Notes colour, so all four cards' popups match (Ani, 2026-12-04).
- The task, habit and Add popups now take their card's colour (coloured outline and title strip), like the card popups (Ani, 2026-12-04).
- Calmer Today and To-do cards (Ani, 2026-12-04): priority shows only as the row's coloured edge (High bold, Low lighter); one aligned "when" chip on the right (Late, Today, Tmrw, a time or a date); no red boxes or ! badges; small Late / Today / Later labels group one-off tasks on laptop and iPad.
- To-do card: the filter is gone (Ani, 2026-12-04). Tasks due today or tomorrow get a tiny "Today" (green) or "Tmrw" (blue) box before the title; on phones it is a small coloured square.
- Untick tasks (Ani, 2026-12-04): a repeating task done today can be unticked, and finishing a one-off task shows a short "Done · Undo" bar. Priority is easier to see: each task row has a coloured edge (High red and bold, Normal amber, Low grey and muted). On laptop and iPad the To-do card shows one-off and repeating tasks side by side; phones keep them stacked.
- To-do card filter (All, Overdue, Today, Tomorrow, Upcoming, Priority), remembered on the device, and the card split in two: one-off tasks on top, repeating tasks below. Each row shows its due time or date (Ani, 2026-12-04).
- Clearer Today and To-do (Ani, 2026-12-04): tick boxes on the To-do card, overdue tasks in a red box, a red "!" for high priority on the cards, and the Today popup grouped into Overdue and Due today with priority and "Repeats" labels.
- To-do popup (NEXT-09, part 2): tick boxes to finish tasks right in the To-do popup, and History moves from a dropdown into its own popup (History button in To-do, Back returns to To-do).
- Today popup (NEXT-09, part 1): Today now follows the card rules. The card and its popup show today's reminders, tasks that are overdue (in red) or due today, and one "Habits: 2 of 5 done" line that opens the Habits popup; habit rows no longer repeat in Today. The popup adds an Upcoming reminders list. Test: `tests/today.test.js`.
- A stronger look (NEXT-15): Corelink heading in a serif font with a small four-colour mark, an analog clock next to a cleaner date and time, each card and its popup filled with its own soft colour (Today amber, To-do mint, Habits lavender, Notes pink), with tick boxes and Add buttons in that colour; each popup has a matching coloured outline and title strip; all on warm notebook paper like Ani's Obsidian (beige page, flat panels, coloured serif titles with a thin underline). The four equal cards stay (Ani, 2026-12-04).

### Planned
- Google Calendar shows in Today and Week ahead. Existing notes are kept (Ani, 2026-12-05). See `docs/card-roles.md`.
- What each card is for (NEXT-14, approved): `docs/card-roles.md` sets what Today, To-do, Habits, Notes and reminders each hold, what shows in Today, and recommends keeping reminders inside Today.
- Roadmap: added NEXT-14 (define the quadrants and Today rules) and NEXT-15 (visual identity); quadrant redesigns go one at a time; backup buttons move into a small menu.

### Fixed
- A task due today at a set time now moves to Overdue as soon as that time passes, without a reload. Every task shows its priority (red "!" High, amber dot Normal, grey ring Low), the To-do popup colours each priority group, and the Overdue section is red (Ani, 2026-12-04).
- Reminders no longer vanish at their time: they stay until you tick Done, turn amber in the hour before and red ("Missed") after. One Done button replaces Done/Dismiss. Closing the Add popup no longer asks "Discard your unsaved changes?"; what you typed stays for next time (Ani, 2026-12-04).
- A gentle backup reminder: if you haven't exported a backup in 7 days, the Export backup button is highlighted with a small dot until you export again. Stopgap until cloud sync (FIX-04).
- Today, To-do and Habits now refresh on their own when the date changes: at midnight with the page open, and when you come back to the tab or wake the device on a later day (FIX-03, P-004).
- Common mistakes can now be undone: untick today's habit (on the cards or with "Undo today" in its popup), delete a habit after a confirm, and restore a finished task from History with its "Restore" button (FIX-02, P-003).
- Two open tabs no longer erase each other's changes. Each save now reads the newest saved data and applies its change in one storage transaction, and other open tabs refresh on their own (FIX-01, P-002).
- The dashboard fits the screen with no scrolling on laptop, tablet and phone. Each card now lists its items (as many as fit, then "+N more"); clicking a card opens its full list in a popup, and adding or opening a note opens a note popup instead of a section further down the page (FIX-07).

### Changed
- Logins and cloud sync (NEXT-05) moved to the top of the roadmap so data is backed up automatically. First step: the Supabase database table with Row Level Security (`supabase/migrations/001_records.sql`), plus a dev-only check `tests/records-sql.test.sh`. No app changes yet.
- Setup chores done (SETUP-01 to 03): Supabase project with email and Google sign-in, ready for logins and sync (NEXT-05). No app changes.
- Repo tidy-up (FIX-05): the app now lives at the repo root instead of `Corelink/`, `_to_delete/` is gone, a `.gitignore` keeps `.env` and local test folders out, the unused localStorage migration was removed (P-001), and `docs/architecture.md` matches the current plan (Supabase, Vercel, paper look).
- Roadmap reordered again: all fixes first, then Ani's setup chores (Supabase, Google sign-in, Vercel), then features. Ani's feature specs 2/5 to 5/5 saved in `docs/specs/` and ranked as NEXT-09 to NEXT-13 (replacing NEXT-01, 03 and 04).
- Roadmap reordered: known bugs and mistakes first (`roadmap/now.md`), then features from high to low priority (`roadmap/next.md`). The Release 1 task plan moved to `roadmap/archive/`.

### Added
- Cloud sync (NEXT-05c): when you're signed in, your tasks, habits, notes and reminders back up and sync between devices automatically. It works offline and catches up when you're back online. If the same item changed on two devices, both versions are kept (the older one as a "(conflict copy)"). The export reminder no longer shows while you're signed in. Tests: `node tests/sync-merge.test.js` and `node tests/sync.test.js`.
- Sign in (NEXT-05b): a Sign in button in the header opens a popup with "Continue with Google" and "Email me a sign-in link". Corelink still works signed out and offline. Uses Supabase's official JS client, saved in `js/vendor/` so nothing loads from a CDN. Public settings live in `js/config.js`. Test: `node tests/account.test.js`. Data sync comes next (NEXT-05c).
- Small dev-only test set (FIX-06): `tests/logic.test.js` checks task recurrence and habit streaks with a fixed date, and `tests/smoke.test.js` checks keyboard use, focus return, safe text, reload and no page scroll at laptop, tablet and phone sizes. Shared helpers live in `tests/helpers.js`.
- Dashboard shell with four cards and the dark bento visual style (CORE-01)
- Laptop, tablet and mobile layouts (CORE-02)
- Browser-local storage (IndexedDB), shared state and app startup (CORE-03)
- Reusable detail dialog (CORE-04)
- Task records, High/Normal/Low priority and date sections (CORE-05)
- To-do quick entry and section lists grouped by priority (CORE-06)
- Task detail editing, regular completion History and distinct deletion (CORE-07)
- Fixed daily, selected-weekday and every-N-days recurrence (CORE-08). Missed occurrences collapse to the current scheduled date; completed occurrences reset at the next scheduled date while their completion timestamps remain in the recurring record. Refresh runs on startup and when the page resumes.
- Completion-based daily, selected-weekday and every-N-days recurrence, with fixed/completion mode switching that preserves the task series and completion history (CORE-09).
- Confirmed task-detail recurrence controls for all schedules/modes, positive whole-number interval validation, and completed-occurrence display with strike-through (CORE-10).

- Added habit records with daily, selected-weekday and every-N-day schedules, local-date completion history, duplicate prevention, schedule-safe history edits, calendar-day status and current/best streak calculations (CORE-11).

- Built the Habits card with daily/weekday/every-N quick creation, a same-record completion checkbox, current streak and an accessible seven-day status grid (CORE-12).

- Added expanded habit details with the full local-date calendar, schedule, best/current streaks, completion history and same-record completion action (CORE-13).
- Added quick note capture with autosave, generated titles, reopening, editing and deletion (CORE-14).
- Added optional note tags and pinning, with pinned notes sorted first (CORE-15).
- Added safe formatted note previews, lightweight text styles and autosaving interactive checklist items (CORE-16).
- Added live Notes search across titles, content and tags with case-insensitive matching and a no-results state (CORE-17).
- Added a derived Today view for due-today tasks, incomplete overdue tasks and incomplete scheduled habits, with linked completion actions (CORE-18).
- Added independent local reminders to Today with timed/date-only expiry, completion and dismissal (CORE-19).
- Added versioned JSON export of the complete local data envelope with a clearly named download (CORE-20).
- Added full backup validation and two-step, atomic replace-all restore with cancellation safety (CORE-21).
- Added compact dashboard-header backup export/import controls with confirmation flow, status feedback and focus restoration (CORE-22).
- Improved loading, empty and storage-failure feedback; preserve loaded dashboard data when recurring-task refresh fails and keep unsaved note edits in place after autosave errors (CORE-23).
- Refined the four-card dashboard surfaces, typography, spacing and soft quadrant accents; cards now grow with content and support a subtle glass treatment (UI Polish 1/3).
- Moved reminder, task, habit and note creation into a shared responsive dialog opened by consistent card-level + Add buttons; guarded unsaved form input and preserved Notes autosave (UI Polish 2/3).
- Organized Today activity and reminder rows, made To-do sections collapsible with empty groups hidden, tightened Habits and Notes density, and applied restrained quadrant accents and completed states (UI Polish 3/3).
- Replaced the dark space-inspired styling with a warm paper palette, light cards and consistent terracotta, teal, violet and coral accents (Soft Paper visual redesign).
- Refined card heading hierarchy and Today row density; added a local live date/time header with persistent digital and analog clock styles (Dashboard Hierarchy, Today & Clock 1/5).
