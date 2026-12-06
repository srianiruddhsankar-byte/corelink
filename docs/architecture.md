# Corelink — Stage 2: MVP Design

**Status:** Release 1 (local-only) is built. Current work and the plan after it: `roadmap/now.md`, then `roadmap/next.md`. Look: light "soft paper" theme.

## 1. Goal and product shape

Corelink is a personal dashboard that brings today's commitments, tasks, habits and lightweight notes together on one screen. It should make it quick to see what matters and record or complete it without navigating between modules.

The product is a single-screen dashboard with exactly four cards: **Today**, **To-do**, **Habits** and **Notes**. It has no homepage, sidebar, menus or separate module pages. The layout uses a bento grid. Release 1 is a standalone browser app with local persistence and no account or external service requirement.

## 2. Release scope

### Release 1 — MVP

- One dashboard screen and the four cards described below.
- Quick task creation with optional details, completion, editing and deletion.
- Regular tasks leave the active list when completed and become available in History.
- Recurring tasks stay visible when completed, show a strike-through state for that occurrence, and reset at the next scheduled occurrence.
- Recurrence: daily, selected weekdays, or every N days. Fixed schedule is the default; completion-based scheduling is an explicit switchable option.
- Device-local time and local midnight as the day boundary.
- Today shows today's tasks, overdue tasks and incomplete habits. Temporary reminders can appear in Today without creating duplicate To-do records.
- Habits with daily or custom schedules, streaks and completion history.
- Fast notes with optional advanced fields and automatic titles when none is supplied.
- Browser-local persistence, plus user-triggered export and import of backups.
- Plain HTML, CSS and JavaScript, without a framework or build step. Small, clearly named files; MIT license.

Release 1 itself has no logins or cloud storage. The app is hosted on Vercel (free tier).

### After Release 1 — planned (see `roadmap/next.md`)

In order: Supabase logins (Google and email link) with offline-first cloud sync and Row Level Security; install to home screen (PWA) and notifications; Google Calendar in Today; an optional "Connect Jarvis" key. Supabase's official JS client is the one allowed runtime library.

## 3. Dashboard, layout and interaction model

The dashboard opens directly to the single-screen workspace. All four cards remain present; users do not navigate to separate module pages. A bento grid gives the cards differing space while preserving clear visual grouping.

- **Every size (laptop, tablet, phone):** the dashboard fits the screen with no page scrolling (Ani, 2026-12-03). The four cards share the space below the header in a 2×2 grid.
- **Card content:** each card lists its current items, showing as many as fit and a "+N more" button for the rest (`js/cards.js`). Ticking a checkbox in a card completes that task, habit or reminder.
- **Full lists:** clicking a card (or its heading, or "+N more") opens that card's full list in a popup styled like the Add popup. Notes open in their own note popup. A popup may scroll inside itself; the page never does.
- Provide visible focus states, semantic headings and labels, and adequate contrast. Completion, deletion and recurrence state must not be conveyed by color alone.

The interaction model is explicitly **hybrid**: important information and primary actions remain visible on the dashboard cards, while clicking a card or an item reveals details in a popup. These details stay in the dashboard context; there are no separate module pages. No onboarding or account flow is required for Release 1.

## 4. Visual design system

The approved direction is a **soft paper workspace**: warm, calm and personal, with a light ivory background and clean paper-like cards. The dashboard should feel welcoming and colorful without looking corporate, generic or stark white. Keep surfaces opaque, borders subtle, shadows soft and visual noise low.

Use the four quadrant accents consistently: warm terracotta for Today, teal for To-do, soft violet for Habits and coral for Notes. Reserve these colors for small indicators, headings, selected states and relevant controls; keep text readable against light surfaces. Define colors, spacing, radius and shadows as CSS custom properties, and use a clean system font stack. Avoid wallpaper, heavy overlays, strong glass effects and decorative gradients.

## 5. Card specifications

### Today

Today is the concise view of what needs attention on the current local calendar day. It combines:

1. Tasks scheduled for today.
2. Incomplete overdue tasks, clearly marked as overdue.
3. Habits scheduled for today that have not been completed.
4. Temporary reminders created directly in Today for a chosen local date/time or day, without creating a To-do task or duplicate task record.

Items should retain their underlying type and link to their owning data record in the local model. Completing a task from Today updates that same task in To-do/History; it must not create a copy. Completing a habit updates its original habit completion record. A temporary reminder can be completed or dismissed independently and is not a task. A reminder expires at its chosen date/time (or at the end of its chosen local day when no time is supplied) and then leaves the active Today list. **Confirmed:** expired and dismissed reminders remain in local data until removed through ordinary cleanup or backup replacement; they are not shown as active items.

### To-do

To-do is the source of truth for tasks. Quick entry creates a task with a required short title and optional details. The entry flow should not require dates, priority or other metadata. Supported priority options are **High**, **Normal** (the default) and **Low**. Tasks are organized into four sections: **Overdue**, **Today**, **Upcoming** and **No due date**. Within every section, sort by priority in High, Normal, Low order; tasks of the same priority retain a stable, predictable order. A task's details can be opened and edited by clicking the task, using the overlay or expandable-panel interaction model in §3. A task can also be completed or deleted. Regular completed tasks leave the active list and are recorded in History with completion time; History is an in-card view or section, not a separate module page. Deletion is distinct from completion.

Tasks may have a due date/time when useful. No-due-date tasks appear in the No due date section. Overdue means a dated, incomplete task whose due date/time has passed, using device-local time. Today contains tasks due today; Upcoming contains tasks due after today. **Proposed assumption:** tasks with a date but no time become overdue at the end of that local day, and “Upcoming” is ordered by soonest due date first within each priority group.

Recurring task behavior is defined in §6. A recurring task represents a series with an occurrence state, rather than a collection of independently duplicated tasks. On completion, the current occurrence remains visible and struck through until its next scheduled occurrence, when it becomes active again. Regular tasks instead move to History.

### Habits

Habits are ongoing behaviors, not ordinary tasks. A habit has a name and a schedule. Support daily schedules and custom schedules, including selected weekdays and an every-N-days interval where applicable. The dashboard card includes a small calendar grid that shows completion status at a glance. Clicking a habit opens an expanded detail view (overlay or expandable panel) with a full calendar grid, best streak, current streak, completion history and schedule details. The user can mark a scheduled habit complete for the current local day; this updates the same habit record shown on Today. Missed scheduled days break a streak; unscheduled days do not.

**Proposed assumption:** streaks count consecutive scheduled occurrences completed, not consecutive calendar days, so custom schedules behave consistently. Habit history records the local date of each completion and prevents multiple completions from inflating a daily streak. Editing a schedule must not silently rewrite historical completion records.

### Notes

Notes are optimized for effortless quick capture: title, tags and advanced features are never mandatory. Notes autosave as the user works and can be edited or deleted. A title is optional; when omitted, generate a short title from the note's opening text, or use a neutral fallback such as “Untitled note” when no usable text exists. Optional capabilities include tags, pinning, text formatting, checklists and search across note content, titles and tags.

These optional capabilities must remain lightweight and must not obstruct quick capture. **Proposed assumption:** formatting is limited to a small set of common text styles and checklist items are plain, interactive checkboxes; the precise formatting controls remain a visual design detail. Rich attachments and collaboration are not part of the approved Notes scope.

## 6. Recurrence and calendar rules

Each recurring task has a recurrence mode, schedule definition, next due occurrence and completion state for the current occurrence.

- **Fixed schedule (default):** the schedule determines each occurrence independently of when the user finishes the prior one. Support daily, selected weekdays and every N days. On completion, keep the current occurrence visible and struck through. At the next scheduled occurrence, clear its completed state and present that occurrence as active, even if the prior occurrence was missed or completed late; a late completion never shifts the fixed schedule. Missed occurrences do not accumulate as duplicate backlog items. If an occurrence was not completed before the next scheduled occurrence, it is treated as missed when the current occurrence resets.
- **Completion-based (switchable):** the next occurrence is calculated from the completion time/date of the current occurrence, using the configured interval. It remains visible and struck through until completed; after completion, calculate and display its next occurrence. For weekday selection, the next eligible selected weekday after completion is used. For every-N-days, add N local calendar days to the completion date. **Proposed assumption:** “daily” completion-based recurrence is due one local calendar day after completion.
- **Selected weekdays:** an occurrence is due on each selected weekday. If multiple days pass without completion, the task remains one overdue/incomplete occurrence; completing it does not create a backlog of duplicate instances. The next scheduled occurrence then follows the selected schedule.
- **Every N days:** N is a positive whole number. **Proposed assumption:** the initial anchor is the user-selected start date (or creation date if no start date is supplied); fixed occurrences advance from this anchor.
- **Switching modes:** fixed and completion-based are both available and fixed is selected by default. Switching mode changes future due-date calculation without creating another task series or erasing completion history. **Proposed assumption:** when switching to completion-based, calculate the next due date from the most recent completion; if there is no completion, use the current local date as the new anchor. When switching to fixed, resume from the next matching scheduled occurrence on or after today.
- **Local time:** interpret due dates and recurrence in the device's local timezone. A day changes at local midnight. Persist timestamps in an unambiguous representation and preserve local calendar dates for date-only schedules so timezone changes do not shift a date-only habit or task unexpectedly.
- **Clock/timezone changes:** **Proposed assumption:** recompute the current local day and upcoming occurrences on app load and when the page resumes. Do not fabricate missed completions.

## 7. Data, persistence and backup

Release 1 stores data in browser-local storage, with no server. Data should be structured and versioned so it can be validated, migrated and exported. Core records include tasks (including recurrence definition and current occurrence state), task history, habits and schedules, habit completion dates, notes, and temporary reminders. Keep relationships by stable IDs; Today is a derived view and should not store duplicate task or habit records.

**Proposed persistence assumption:** use IndexedDB for structured local records if it can be used without adding a dependency; otherwise use a small, versioned localStorage-backed store if the MVP's expected data size remains modest. The implementation choice must preserve browser-local behavior and export/import portability.
**Several open tabs:** every save is a read-change-write inside one IndexedDB transaction (`CorelinkStorage.update`), so a tab never saves a stale copy over another tab's changes. After a save, the tab posts a "changed" note on a `BroadcastChannel`; other tabs reload from storage and re-render (they also reload when they become visible). Import is the one deliberate replace-all.
Small interface preferences such as the dashboard clock style may use a separate localStorage key; keep them out of the domain data envelope and its backups.

Provide explicit export and import actions for a complete backup. Export a documented, versioned JSON file. Import validates the file before changing current data and reports invalid/incompatible input without partially overwriting the user's data. **Confirmed A2:** import validates a backup, reminds users to export current data, and requires explicit confirmation before replace-all; merge behavior is outside MVP.

**Cloud sync (NEXT-05):** signing in (Google or email link, `js/auth.js`) turns on background sync (`js/sync.js`, rules in `js/sync-merge.js`). Local IndexedDB stays the source the app reads, so it works offline. Each record is one row in Supabase `records` (`supabase/migrations/001_records.sql`, Row Level Security per user). Pushes carry the version the device last saw, and the server refuses stale ones. When both sides changed, the newer edit keeps the record and the older becomes a "(conflict copy)"; habits merge their ticks. Deletes are tombstones. Another account signing in on the same device must confirm replacing the local data first.

**Jarvis link (NEXT-08):** No button in the app (most users won't have Jarvis). The owner makes one secret key per account in the SQL Editor (`jarvis_key_new('email')`, `jarvis_key_revoke('email')`); only its SHA-256 hash is stored (`jarvis_keys`, migration 005). Jarvis calls `jarvis_read` and `jarvis_push` with the key; they act only on that account's `records` rows and use the same version checks as `sync_push`, so the app picks Jarvis's changes up on its next pull like another device's.

## 8. Proposed technical architecture and file structure

Use plain HTML, CSS and JavaScript with no framework, build step or unnecessary dependency. Keep rendering, domain rules and persistence separated enough to make recurrence and backup behavior understandable and testable. All data stays in the browser in Release 1.

Proposed small-file structure:

```text
(repo root)
├── index.html             # Single dashboard document and four card containers
├── css/
│   └── styles.css         # Design tokens, bento layout, responsive and state styles
├── js/
│   ├── app.js             # Startup, event wiring and dashboard coordination
│   ├── cards.js           # Item lists inside the four cards, fitted to the space
│   ├── state.js           # In-memory state and derived Today view
│   ├── tasks.js           # Task and recurrence rules
│   ├── habits.js          # Habit schedules, streaks and completion history
│   ├── notes.js           # Note creation, title fallback and editing
│   ├── storage.js         # Versioned local persistence (IndexedDB)
│   └── backup.js          # Export, validation and import
├── docs/
│   ├── architecture.md    # Design specification
│   └── specs/             # Ani's feature specs
├── roadmap/               # now.md (fixes), next.md (features)
├── ideas/                 # ideas, problems (P-IDs), done
├── tests/                 # Dev-only tests, never shipped
└── LICENSE                # MIT license
```

This is a proposed organization, not a requirement to create every file now. The MVP should avoid abstractions that add complexity without supporting an identified need. For Supabase, keep UI-facing domain operations distinct from the local storage adapter so a Supabase adapter can be introduced without coupling cards to a vendor API.

## 9. Future compatibility

- **Supabase/private accounts:** Release 1 has no identity or remote sync. Planned next: private accounts and cloud sync on Supabase (NEXT-05). The data model should use stable IDs and explicit ownership boundaries so records can later be associated with an account. Sync must never silently overwrite data; every table uses Row Level Security.
- **Google Calendar:** no calendar reads or writes in Release 1. Keep task/reminder dates explicit and avoid treating a browser-local record as a calendar event. Later integration requires user-controlled authorization, event mapping and duplicate/conflict behavior to be designed.
- **Optional Jarvis:** no AI in Release 1. Future integration must be optional, clearly scoped and separately approved; no personal data should be sent to an AI service by default. Define consent and data handling before implementation.
- Do not add paid services or unnecessary dependencies to enable hypothetical future scope.

## 10. Security, privacy and constraints

Release 1 requires no account, server, analytics, telemetry or third-party integration. Personal data remains in the browser profile and is not encrypted by the app; anyone with access to that browser profile may be able to access it. The UI should not imply cloud backup or cross-device sync. Users control backups through explicit export/import.

Render user-entered text as text, not executable markup. Validate imported data and constrain accepted structure and size sufficiently to avoid malformed data breaking the app. Avoid collecting secrets or requesting permissions the MVP does not need. No paid services, framework, build step, external integration or AI is part of Release 1. The project is open-source under MIT.

## 11. Acceptance criteria

Release 1 (the local-only MVP) satisfies these observable outcomes:

1. Opening the app lands on one dashboard containing exactly Today, To-do, Habits and Notes, with no homepage, sidebar, menu or separate module page.
2. At laptop size, the full dashboard fits the viewport without page scrolling; overflow can be handled inside a card. At tablet and phone sizes the page also never scrolls; long lists open in popups.
3. To-do presents Overdue, Today, Upcoming and No due date sections; each section orders tasks High, Normal and Low. Priority options are High, Normal and Low, and clicking a task opens its details for editing.
4. A task can be added quickly with only a title, with details optional; it can be edited and deleted.
5. Completing a regular task removes it from the active list and preserves it in History. Completing it from Today updates the same record.
6. Recurring tasks support daily, selected weekdays and every-N-days schedules, default to fixed scheduling, allow switching to completion-based scheduling, and reset at the next scheduled occurrence without queuing duplicate missed occurrences. Completion remains visible with strike-through until reset.
7. Today derives today's tasks, overdue incomplete tasks and today's incomplete habits. Temporary reminders can be created, completed or dismissed there, expire at their due time or end of chosen day, and never create duplicate To-do tasks. Completing Today tasks and habits updates their original records.
8. Habits support daily and custom schedules, show a small calendar grid on the dashboard card, and expose a full calendar grid, best and current streaks, completion history and schedule details in the expanded detail view.
9. Notes can be captured effortlessly without a required title, tags or advanced features; autosave, editing, deletion, automatic title generation, tags, pinning, formatting, checklists and search across content/title/tags are available.
10. Clicking dashboard items reveals secondary details in an overlay or expandable panel while important information remains visible on the dashboard; no separate module pages are introduced.
11. Data persists across app reloads in the same browser profile. Export produces a usable backup; import validates before applying and does not partially overwrite data on invalid input.
12. The MVP needs no login, network service, external integration, AI, paid service, framework or build step to operate.
13. User-entered content is rendered safely as text, and the app clearly communicates that data is browser-local.

## 12. Explicit exclusions

Never in scope: homepage, sidebar, menus, separate module pages, additional dashboard cards, team/shared features, paid services, framework/build tooling, note attachments and collaboration. Logins, cloud sync, notifications, Google Calendar and Jarvis are planned later (see `roadmap/next.md`), not part of Release 1.

## 13. Assumptions and open decisions

Open details, decided in the task that needs them: exact responsive breakpoints and visual tokens; task behavior when no due date is set and date-only tasks' overdue time; habit streak counting on custom schedules; precise formatting controls; storage API choice; recurrence start-date anchoring, daily completion-based calculation, mode-switch anchoring and timezone-change handling. These are implementation details and do not make the explicitly approved features optional.
