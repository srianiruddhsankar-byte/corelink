# Corelink Release 1 — Implementation Task Breakdown

> **Archived 2026-12-01.** Release 1 (CORE-01 to CORE-23) is built. The live plan is now `roadmap/now.md` and `roadmap/next.md`. This file is kept for history only.

**Status:** Approved. Done: CORE-01 to CORE-13. The active task is in `roadmap/now.md`.

## Execution rules

- Implement tasks in ID order unless a listed dependency requires otherwise. Only one task may be active at a time.
- Keep each change focused, aim for approximately 10 minutes and fewer than 300 changed lines, and verify each task before reporting it. If a task grows beyond that, stop and propose a smaller breakdown rather than broadening its scope.
- After each task, report changed files, acceptance results and verification. Wait for the user's authorization before starting the next task.
- After three failures on the same task, stop and re-plan with ChatGPT and the user. Do not make a fourth attempt without an approved revised plan.
- Use only plain HTML, CSS and JavaScript. No framework, build step, dependency, paid service, account, network service, analytics or integration is part of Release 1.
- Verification is browser-based and manual: the user tests each task in the browser. Do not add a test framework or test harness dependency.

## Approval gates and assumptions

The architecture document labels the following implementation details as proposed assumptions. They are collected here so Stage 3 review can approve or revise them; they are not silently promoted to settled requirements. **Before approving this breakdown, confirm these choices. If any choice is not approved, revise the affected task before implementation.**

| ID | Existing architecture proposal carried into this plan |
| --- | --- |
| A1 | Confirmed: use IndexedDB for structured local records; it is built into the browser and requires no dependency. |
| A2 | Confirmed: validate the backup, remind users to export current data, then require explicit confirmation before replace-all. |
| A3 | Every-N-days recurrence anchors to a selected start date, or creation date if no start date is given. Daily completion-based recurrence is due one local calendar day after completion. For completion-based selected weekdays, choose the earliest selected weekday strictly after the completion's local date; completion on a selected weekday schedules the following selected weekday. Switching to completion-based uses the last completion as anchor, or today when there is none. Switching back to fixed uses the next matching fixed occurrence on or after today; if today is a fixed occurrence and that occurrence was completed today, preserve its completed/struck-through state until the next fixed occurrence. Preserve completion history throughout. |
| A4 | Confirmed: date-only tasks become overdue at the end of their local due date; tasks with no due date stay in To-do's No due date section and do not appear in Today. Upcoming sorts by soonest date within priority. |
| A5 | Habit streaks count consecutive scheduled occurrences completed; unscheduled days do not break the streak. |
| A6 | Confirmed: notes use a small set of common text styles and plain interactive checklist checkboxes; the implemented set is bold, italic, strikethrough, inline code and headings. |
| A7 | Confirmed: a date-only reminder expires at the end of its chosen local day. Expired and dismissed reminders leave the active Today list but remain in local data. |
| A8 | Recompute the local day and upcoming occurrences on app load/resume, preserve date-only local dates across timezone changes, and do not fabricate missed completions. |
| A9 | Put compact export/import controls directly in the dashboard header, keeping exactly four cards and adding no menu. |
| A10 | Confirmed: use classic deferred script tags in dependency order with small named browser APIs between the planned JavaScript files. Add the initial references in CORE-03, then add each later module's reference in the same task that creates its file. No module bundler or build step. |

Exact responsive breakpoints, card proportions and visual token values remain visual tuning choices already left open by the architecture; choose values that satisfy its laptop/tablet/mobile behavior and approved visual direction. Do not use this latitude to add product features.

## Task sequence

### CORE-01 — Create the dashboard shell and visual foundation

- **Objective:** Establish the single-screen entry point, four card containers and approved visual foundation.
- **Dependencies:** None.
- **Files involved:** Create `index.html`, `css/styles.css`.
- **Implementation instructions:** Add document language, encoding, viewport metadata, Corelink title, semantic header/main regions and labeled Today, To-do, Habits and Notes card containers. Add dark background, card surfaces, text/control styles, visible focus, and small CSS custom-property sets for color, spacing, radius and typography. Use system fonts and restrained colorful accents. Link the stylesheet, but add no script references yet. Add no navigation, sidebar, menu, extra card, imagery or external font.
- **Acceptance criteria:** Opening the page shows exactly four labeled cards in one dashboard with readable playful-minimal dark styling and visible keyboard focus; no separate module navigation is present.
- **Verification:** Open `index.html`; inspect the accessibility tree for one main region and four labeled card regions, then tab through the page and check focus visibility and contrast.

### CORE-02 — Implement laptop, tablet and mobile layouts

- **Objective:** Make the four-card dashboard fit laptop viewports and reflow on narrower screens.
- **Dependencies:** CORE-01.
- **Files involved:** Modify `css/styles.css`.
- **Implementation instructions:** Use CSS grid for four equal boxes in a 2×2 laptop arrangement for now, per the user’s direction; keep proportions easy to tune later. Fit the full dashboard to the viewport without overall page scrolling; allow internal card scrolling when needed. Reduce columns as width shrinks and stack cards at mobile widths, where normal page scrolling is allowed. Keep controls reachable and prevent horizontal overflow.
- **Acceptance criteria:** Laptop shows all four cards without document-level scrolling; tablet/mobile reflow and page scrolling work without clipped controls or horizontal overflow.
- **Verification:** Check representative laptop, tablet and phone widths in browser responsive mode; inspect page and card scrolling and reach controls by keyboard/touch emulation.

### CORE-03 — Add local storage, shared state and app startup

- **Objective:** Load and save the versioned browser-local data envelope and initialize the app.
- **Dependencies:** CORE-01, CORE-02; A1 and A10 confirmed.
- **Files involved:** Create `js/storage.js`, `js/state.js`, `js/app.js`; modify `index.html`.
- **Implementation instructions:** Implement the approved browser-local storage adapter with load, save and replace operations, initial empty state, version/migration handling and recoverable errors. Keep in-memory source records in `state.js`; provide stable ID generation, local-date helpers and update/save coordination. In `app.js`, load state and initialize rendering after DOM readiness. Add deferred script references for `storage.js`, `state.js`, then `app.js` in dependency order. Add no build step or dependency.
- **Acceptance criteria:** App starts from empty or saved data, persists a state update across reload, and reports corrupt/unavailable storage without silently erasing data.
- **Verification:** In a browser, load with empty storage, save a sample envelope, reload and inspect it; simulate corrupt data and unavailable storage and confirm the error is surfaced without replacement.

### CORE-04 — Create reusable detail overlay/panel behavior

- **Objective:** Support the approved hybrid interaction model for secondary details.
- **Dependencies:** CORE-01, CORE-02, CORE-03.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`.
- **Implementation instructions:** Add one reusable overlay or expandable panel for clicked item details. Keep important information visible on dashboard cards and open details without changing pages. Support close button, Escape, focus entry/return and a labeled dialog when using an overlay. Do not create a menu or module page.
- **Acceptance criteria:** A detail surface opens and closes in dashboard context by pointer and keyboard, with focus managed accessibly.
- **Verification:** Open/close a sample detail using keyboard and pointer; confirm Escape and close work and focus returns to the originating item.

### CORE-05 — Implement task records, priorities and date classification

- **Objective:** Provide task data operations and classify active tasks into the four approved To-do sections.
- **Dependencies:** CORE-03; A4 confirmed.
- **Files involved:** Create `js/tasks.js`; modify `js/state.js`, `index.html`.
- **Implementation instructions:** Support stable IDs, required title, optional details, High/Normal/Low priority (Normal default), optional local due date/time, regular completion/history state and recurrence fields. Provide create/edit/delete operations. Classify active tasks as Overdue, Today, Upcoming or No due date under A4. Group each section by High, Normal, Low. Within Upcoming, sort each priority group by soonest due date first, preserving stable order for equal dates; in other sections, preserve stable order within each priority group. Add the deferred `tasks.js` reference in `index.html` in this same task.
- **Acceptance criteria:** Title-only tasks default to Normal and no due date; classification and priority grouping match the four sections; Upcoming sorts soonest-first within priority.
- **Verification:** Exercise create/edit/delete and classification with tasks in all sections and mixed priorities; check Upcoming date ordering, stable ties and local day boundaries.

### CORE-06 — Build To-do quick entry and section lists

- **Objective:** Let users add tasks quickly and see the four ordered sections.
- **Dependencies:** CORE-04, CORE-05.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/tasks.js`.
- **Implementation instructions:** Add title-only quick entry; keep details, due date and priority optional. Render Overdue, Today, Upcoming and No due date sections with High/Normal/Low groups. Include concise empty states for sections without tasks.
- **Acceptance criteria:** A task can be added with only a title; optional information is not mandatory; four sections and correct priority/date ordering are visible.
- **Verification:** Create title-only and dated tasks of all priorities; check placement, sorting, persistence after reload and empty-state removal when an item is added.

### CORE-07 — Complete task details, editing, completion and History

- **Objective:** Finish task interactions, including click-to-edit details and regular-task History behavior.
- **Dependencies:** CORE-04, CORE-05, CORE-06.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/tasks.js`, `js/state.js`.
- **Implementation instructions:** Clicking a task opens its detail surface with editable title, optional details, priority, due date/time and recurrence settings. Save to the original record. Completing a regular task removes it from active sections and records completion time in an in-card History view; deletion remains distinct from completion.
- **Acceptance criteria:** Task details edit the original item; completed regular tasks appear in History and leave active lists; deleted tasks are not recorded as completed.
- **Verification:** Edit each task field, complete one task, delete another, reload, and confirm edits persist, History contains only the completed task, and no duplicate tasks appear.

### CORE-08 — Implement fixed recurrence calculations

- **Objective:** Support fixed recurrence as the default for recurring tasks.
- **Dependencies:** CORE-05; A3 and A8 must be confirmed.
- **Files involved:** Modify `js/tasks.js`, `js/state.js`.
- **Implementation instructions:** Implement daily, selected-weekday and every-N-days schedules in device-local time. Keep one current occurrence; missed occurrences do not accumulate. A completed occurrence stays visible/struck through until the next scheduled occurrence resets it. Late completion does not move fixed dates. Use the approved start-date anchor and recalculate on load/resume per A3/A8.
- **Acceptance criteria:** Fixed recurrence dates follow the selected schedule; missed dates create no duplicate backlog; the next scheduled date resets the current occurrence.
- **Verification:** Exercise daily, weekday and N-day schedules for on-time/late completion, missed occurrence, reload across a date boundary and timezone change; confirm no completion is fabricated.

### CORE-09 — Implement completion-based recurrence and mode switching

- **Objective:** Support the switchable completion-based recurrence option and switching back to fixed.
- **Dependencies:** CORE-08; A3 and A8 are confirmed.
- **Files involved:** Modify `js/tasks.js`, `js/state.js`.
- **Implementation instructions:** Calculate the next occurrence from completion using daily, selected-weekday and every-N schedules. For weekdays, choose the earliest selected weekday strictly after the completion's local date. Use A3's daily and switching anchors. When switching back to fixed, preserve today's completed state if today is a fixed occurrence completed today; otherwise use the next matching fixed occurrence on or after today. Preserve history and the single task series.
- **Acceptance criteria:** Fixed remains default; completion-based dates follow completion; switching preserves history and today's completion when applicable without creating duplicates.
- **Verification:** Test completion on a selected weekday, daily and N-day dates, and both mode-switch directions with today complete/incomplete and with/without prior completion history.

### CORE-10 — Add recurrence controls and occurrence display

- **Objective:** Expose recurrence schedules and completion state in task details.
- **Dependencies:** CORE-07, CORE-08, CORE-09.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/tasks.js`.
- **Implementation instructions:** Add controls for non-recurring, daily, selected weekdays and every N days; provide fixed (default) and completion-based modes. Validate N as a positive whole number. Show completed recurring occurrences with strike-through until reset; keep ordinary quick entry simple.
- **Acceptance criteria:** Users can configure each schedule/mode; completed recurring tasks remain visible and reset only at the scheduled occurrence.
- **Verification:** Configure each schedule in task details, save/reopen, mark complete and advance a controlled test date to the next occurrence; check fields and visual state.

### CORE-11 — Implement habit data, schedules, history and streak calculations

- **Objective:** Add habit records and schedule-aware completion, calendar and streak data.
- **Dependencies:** CORE-03; A5 and A8 must be confirmed.
- **Files involved:** Create `js/habits.js`; modify `js/state.js`, `index.html`.
- **Implementation instructions:** Support name, daily/custom schedules including selected weekdays and every-N intervals as applicable, schedule edits and completion by local date. Store completion history, prevent duplicate daily completion and preserve history when schedules change. Calculate calendar-day status, current streak and best streak from scheduled occurrences per A5. Add the deferred `habits.js` reference in this same task.
- **Acceptance criteria:** Habit schedule and completion records persist; schedule edits do not rewrite history; streaks break on missed scheduled days but not unscheduled days.
- **Verification:** Exercise daily/custom schedules, duplicate completion, schedule edits, consecutive and missed occurrences; compare current/best streak and calendar data against hand-checked examples.

### CORE-12 — Build the Habits card with current streak and small calendar

- **Objective:** Show key habit information and completion directly on the dashboard.
- **Dependencies:** CORE-04, CORE-11.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/habits.js`.
- **Implementation instructions:** Render each habit's name, today's completion checkbox, current streak and small calendar/progress indicator. Provide an empty state and non-color-only completion indicator. Completion updates the original habit record.
- **Acceptance criteria:** Each habit shows its name, current streak, completion checkbox and small calendar/progress indicator; completion does not duplicate the habit.
- **Verification:** Add daily/custom habits with different streaks, complete one from the card, reload and confirm checkbox, streak, indicator and same record update.

### CORE-13 — Add expanded habit details

- **Objective:** Show the full habit history and schedule in the reusable detail surface.
- **Dependencies:** CORE-12.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/habits.js`.
- **Implementation instructions:** Clicking a habit opens the detail surface with full calendar grid, best streak, current streak, completion history and schedule details. Keep the dashboard context and support keyboard close behavior.
- **Acceptance criteria:** All required habit details are available; completion updates both detail and card views.
- **Verification:** Open daily and custom habits, compare schedule/calendar/streak/history against records, complete a habit and confirm both views update.

### CORE-14 — Implement effortless Notes capture and basic lifecycle

- **Objective:** Add note records and quick capture with autosave, automatic titles, editing and deletion.
- **Dependencies:** CORE-03, CORE-04.
- **Files involved:** Create `js/notes.js`; modify `index.html`, `css/styles.css`, `js/app.js`, `js/state.js`.
- **Implementation instructions:** Add a deferred `notes.js` reference in this same task. Support stable IDs, content, optional title/tags and timestamps. Provide effortless quick capture with no required title or tags; autosave edits locally, allow reopening/editing/deletion, and generate a short title from opening text or “Untitled note” when no usable text exists. Insert user content as text/data, never executable markup.
- **Acceptance criteria:** Notes can be created/edited/deleted without title or tags; content autosaves/persists; automatic titles appear when needed.
- **Verification:** Capture without title/tags, edit content, reload and verify generated title/content; test empty/whitespace content, safe rendering and deletion.

### CORE-15 — Add optional note tags and pinning

- **Objective:** Add tags and pin/unpin as optional note capabilities.
- **Dependencies:** CORE-14.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/notes.js`.
- **Implementation instructions:** Add optional tags and pin/unpin controls. Preserve quick capture without either capability and persist tag/pin state with the original note.
- **Acceptance criteria:** Tags and pinning work and persist; a plain note remains possible without them.
- **Verification:** Create a plain note and a tagged/pinned note, edit and reload; confirm state persists and fields are not required.

### CORE-16 — Add optional note formatting and checklists

- **Objective:** Add lightweight formatting and interactive checklist items.
- **Dependencies:** CORE-14; A6 must be confirmed.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/notes.js`.
- **Implementation instructions:** Add the small set of common text styles approved under A6 and plain interactive checklist items. Keep quick capture usable without formatting or a checklist; save content safely with the note.
- **Acceptance criteria:** Formatting and checklist items work and persist; plain notes remain possible without either capability.
- **Verification:** Create plain and formatted/checklist notes, toggle checklist items, reload and confirm content/state persist without markup execution.

### CORE-17 — Add Notes search

- **Objective:** Search notes across content, title and tags.
- **Dependencies:** CORE-14, CORE-15.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/notes.js`.
- **Implementation instructions:** Add a search control matching note content, title and tags; update results as the query changes; include a no-results state. Search does not gate note creation.
- **Acceptance criteria:** Queries find matches in each of content, title and tags; clearing search restores all notes.
- **Verification:** Search terms present only in each field; test case-insensitive matches, no results and clearing; confirm result notes remain editable/pinnable.

### CORE-18 — Build the Today card and linked task/habit actions

- **Objective:** Derive and display today's tasks, overdue tasks and incomplete scheduled habits.
- **Dependencies:** CORE-07, CORE-10, CORE-11, CORE-12, CORE-13; A4 and A8 must be confirmed.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/state.js`, `js/tasks.js`, `js/habits.js`.
- **Implementation instructions:** Derive Today from source records, not copied records. Show today's tasks, overdue incomplete tasks and today's incomplete scheduled habits with type/status labels. Exclude no-due-date tasks per A4. Completing a task updates its original To-do/History state (including recurring strike-through/reset behavior); completing a habit updates its original completion history. Clicking items opens existing details.
- **Acceptance criteria:** Today shows only the approved items; actions update their source records and remain consistent with To-do and Habits after reload.
- **Verification:** Use sample records across every category; complete regular/recurring tasks and habits from Today; compare source cards and persisted state for duplicates or mismatches.

### CORE-19 — Add temporary reminders to Today

- **Objective:** Provide reminder creation, display, completion, dismissal and expiry without creating tasks.
- **Dependencies:** CORE-03, CORE-18; A7 and A8 must be confirmed.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/state.js`.
- **Implementation instructions:** Store independent reminder records with stable IDs and chosen local date/time or date-only expiry. Add compact capture controls in Today. Render active reminders distinctly from tasks, with independent complete/dismiss actions. Expire at the chosen time or end of the chosen local day; remove expired/dismissed reminders from active Today and retain records per A7. Never create or alter a To-do task.
- **Acceptance criteria:** Reminders can be created/completed/dismissed/expired from Today and never appear as To-do tasks or task history.
- **Verification:** Create timed and date-only reminders, complete/dismiss some, advance controlled local time through expiry, reload and confirm active display and task counts/history.

### CORE-20 — Implement versioned JSON backup export

- **Objective:** Export all user data in a portable, versioned JSON backup.
- **Dependencies:** CORE-03, CORE-05, CORE-11, CORE-14, CORE-19.
- **Files involved:** Create `js/backup.js`; modify `index.html` to load it.
- **Implementation instructions:** Serialize the complete data envelope, including tasks/recurrence/History, habits/schedules/completion dates, notes and reminders. Include a format version and download a clearly named JSON file. Do not transmit data. Add the deferred script reference in this same task in dependency order.
- **Acceptance criteria:** Export produces valid versioned JSON containing every source record category without network calls.
- **Verification:** Export populated sample data, parse the downloaded JSON in browser developer tools and confirm version and each category are present.

### CORE-21 — Validate and restore JSON backups safely

- **Objective:** Reject invalid backups and restore valid backups without partial replacement.
- **Dependencies:** CORE-20; A2 must be confirmed.
- **Files involved:** Modify `js/backup.js`, `js/storage.js`, `js/state.js`.
- **Implementation instructions:** Validate file type, version, envelope and record fields before changing data. For valid files, show a confirmation that reminds the user to export a backup of existing data, then require explicit confirmation before atomically applying A2 replace-all. For invalid/incompatible files, report the error and preserve current data untouched.
- **Acceptance criteria:** Valid backup restores all records only after the reminder and confirmation; invalid backup never partially changes current data.
- **Verification:** Import a valid export; confirm reminder precedes confirmation, cancel and verify current data remains, then confirm replacement. Try malformed JSON, missing fields and unsupported version and confirm data remains unchanged.

### CORE-22 — Add visible backup controls and recovery feedback

- **Objective:** Make export/import available without a menu or module page.
- **Dependencies:** CORE-20, CORE-21; A9 must be confirmed.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/backup.js`.
- **Implementation instructions:** Add compact export/import controls directly in the dashboard header, not a menu or fifth card. Show the import backup reminder and confirmation, readable validation/storage errors, accessible labels and a JSON file picker.
- **Acceptance criteria:** Users can export/import from the dashboard; replacement warns users to export first and requires confirmation; errors are understandable without navigation.
- **Verification:** Use visible controls for successful export/import, confirm reminder order, cancel replacement, invalid file and storage failure; verify focus and feedback.

### CORE-23 — Complete empty, loading and error states

- **Objective:** Ensure cards and shared storage/import flows explain empty and failure states.
- **Dependencies:** CORE-06, CORE-07, CORE-10, CORE-12, CORE-13, CORE-17, CORE-18, CORE-19, CORE-22.
- **Files involved:** Modify `index.html`, `css/styles.css`, `js/app.js`, `js/state.js`, `js/storage.js`, `js/backup.js`.
- **Implementation instructions:** Review empty states for cards/sections, storage load/save errors, invalid import and reminder/task/habit absence. Keep feedback concise and actionable; do not add features or duplicate data.
- **Acceptance criteria:** Empty/failure states explain what happened and the available next action; storage/import failures do not silently lose data.
- **Verification:** Test a fresh store, empty card sections, simulated storage failure and invalid import; confirm feedback is visible and current data remains unchanged where appropriate.

### CORE-24 — Audit accessibility and safe user-content rendering

- **Objective:** Verify keyboard access, labels, focus, contrast and safe handling of user/imported content.
- **Dependencies:** CORE-23.
- **Files involved:** Modify only as needed: `index.html`, `css/styles.css`, `js/app.js`, `js/tasks.js`, `js/habits.js`, `js/notes.js`, `js/backup.js`.
- **Implementation instructions:** Check semantic headings/labels, visible focus, keyboard operation, dialog focus return, adequate contrast and non-color-only state indicators. Ensure imported and user-entered text is inserted as text, never executable markup. Limit fixes to these criteria.
- **Acceptance criteria:** Primary flows are keyboard usable, controls are labeled, state is not conveyed by color alone and arbitrary user text cannot execute.
- **Verification:** Complete keyboard-only navigation through cards/details; inspect focus/labels/contrast; enter HTML-like content in tasks/notes and imported data and confirm it displays inertly.

### CORE-25 — Run Release 1 integration and acceptance verification

- **Objective:** Verify the complete MVP against the architecture before release consideration.
- **Dependencies:** CORE-01 through CORE-24.
- **Files involved:** None for verification; fix any defect only in the relevant approved files and re-verify that task before closing it.
- **Implementation instructions:** Run the final checklist below in browser at laptop, tablet and mobile sizes. Confirm persistence after reload, no network/integration requirement, no console errors, and consistency among Today, To-do, Habits, Notes and backups. Do not deploy or publish.
- **Acceptance criteria:** Every checklist item passes; results and known limitations are reported to the user. Deployment/release remains separately approval-gated.
- **Verification:** Record pass/fail evidence for each checklist item and report browser/viewport used.

## Final Release 1 completion checklist

- [ ] One screen contains exactly Today, To-do, Habits and Notes; no homepage, sidebar, menu or module page.
- [ ] Laptop layout fits viewport without overall page scrolling; cards may scroll internally. Tablet/mobile reflow and page scrolling work.
- [ ] Dark playful-minimal visual direction, responsive controls, visible keyboard focus and adequate contrast are present.
- [ ] To-do quick entry needs only a title; details are optional. High/Normal/Low priority, four date sections, per-section priority order, Upcoming date order within priority, click-to-edit details, regular-task History and distinct deletion work.
- [ ] Fixed recurrence is default; daily, selected weekdays and every-N-days schedules work. Completion-based mode is switchable. Completed occurrences stay visible/struck through until reset; missed fixed occurrences do not create duplicate backlog. Local time and midnight boundaries are respected.
- [ ] Habits support daily/custom schedules, small card calendar, current streak on card, full detail calendar, best/current streak, completion history, schedule details and Today completion linked to the original habit.
- [ ] Notes support effortless capture, autosave, edit/delete, automatic titles, optional tags, pinning, formatting, checklists and search across content/title/tags.
- [ ] Today derives today's and overdue tasks plus incomplete scheduled habits; task/habit actions update source records. Reminders can be created/completed/dismissed/expired without becoming To-do tasks.
- [ ] Local data persists after reload. Export includes every data category; import validates before replacement, reminds the user to export first, requires confirmation and leaves existing data intact on failure/cancel.
- [ ] App runs with plain HTML/CSS/JavaScript and browser-local storage, without framework, build step, dependencies, login, external service, AI, analytics or network integration.
- [ ] Project remains open-source under the existing MIT `LICENSE`.
- [ ] User content renders safely, errors are understandable, and no Release 2 capability is present.

## Architecture coverage map

| Architecture requirement | Planned tasks |
| --- | --- |
| Single screen, four cards, bento design and visual direction | CORE-01–02 |
| Laptop viewport fit, internal card overflow, responsive tablet/mobile reflow | CORE-02, CORE-24–25 |
| Hybrid details with overlays/expandable panels and no module pages | CORE-04, CORE-07, CORE-13, CORE-22 |
| To-do entry, priorities, four sections and sorting | CORE-05–07 |
| Regular completion, History, editing and deletion | CORE-07 |
| Fixed/completion-based recurrence, schedules, missed occurrences, reset and local time | CORE-08–10 |
| Habit schedules, history, small/full calendars and streaks | CORE-11–13 |
| Notes autosave, automatic titles, edit/delete, tags, pinning, formatting, checklists and search | CORE-14–17 |
| Today tasks, overdue tasks, incomplete habits and original-record completion | CORE-18 |
| Temporary reminder creation, completion, dismissal, expiry and task separation | CORE-19 |
| Browser-local storage, source records and safe recovery states | CORE-03, CORE-05, CORE-11, CORE-18–19, CORE-23 |
| Full JSON backup export and validated, atomic import | CORE-20–22 |
| Keyboard access, focus, contrast, safe text, empty/error states | CORE-01, CORE-04, CORE-22–25 |
| Plain HTML/CSS/JavaScript, MIT, no dependencies/build/auth/integrations/AI | CORE-01–03, CORE-24–25; existing `LICENSE` |
| Release 2 features excluded from Release 1 implementation | All tasks constrained by the execution rules; none scheduled |

## Assumptions and blockers for Stage 3 review

- A1–A10 are confirmed, including A9 for compact header controls, exactly four cards and no menu.
- Import replacement behavior is confirmed and implemented in CORE-21; reminder retention and Notes formatting decisions are confirmed and implemented in CORE-19 and CORE-16.
- Responsive breakpoints and exact CSS token values remain implementation-time visual tuning within the approved behavior and direction.
- No other product feature or Release 2 work is included. `docs/architecture.md` remains unchanged.
