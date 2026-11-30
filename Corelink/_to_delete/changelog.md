# Corelink Changelog

Entries record changes that are visible in the project or verified in the project history available to this workflow. No release version has been assigned.

## 2026-11-29 — Unreleased

### Completed

- Implemented CORE-07 task detail editing for title, details, priority, due date/time and recurrence settings. Regular completion moves the original record to in-card History with its completion timestamp; deletion removes the task without adding it to History. Recurring completion keeps the current occurrence on the active record.
- CORE-07 checks passed: JavaScript syntax, static HTML card/ID structure, and task API mock checks for edit-in-place, regular completion, recurring occurrence completion, deletion/history separation and duplicate prevention. Browser dialog, keyboard focus and reload interaction checks remain pending because local-file browser access is blocked in this session.

- Prepared and corrected the Stage 2 MVP architecture document, including the approved dashboard behavior and acceptance criteria.
- Prepared the local project foundation: root Codex instructions, minimal `.gitignore`, `css/` and `js/` directories, and an empty local Git repository on `main`.
- Added the project roadmap, idea register, this changelog, the project workflow copy, a concise README and the MIT license; created the `tasks/` and `assets/` directories. No application code was created.
- Prepared `tasks/next.md` with a dependency-ordered Release 1 implementation plan; Stage 3 is awaiting user review and approval. No implementation began.
- Revised the Stage 3 plan after review: clarified task sorting, habit-card streak display, import backup reminder, recurrence edge cases and script loading; split optional Notes capabilities and updated numbering/dependencies.
- Consolidated closely related implementation tasks, reducing the plan from 33 to 25 tasks while preserving scope, acceptance criteria, task verification and approval status. Stage 3 remains awaiting approval.
- Implemented revised tasks through CORE-05: the four-card dashboard and equal-box responsive layout, IndexedDB/state/startup, reusable detail dialog, and task CRUD/classification.
- Built CORE-06 To-do quick entry and four ordered sections with High/Normal/Low groups and concise empty states. The title-only form uses the existing task API.
- CORE-06 checks passed: app/task JavaScript syntax and static HTML structure confirm one main region, four cards, one required title input, four task sections and dependency-ordered scripts. Browser interaction/reload checks remain pending because local-file browser access is blocked in this session.
- Confirmed A1 (IndexedDB), A4 (local-date task classification) and A10 (classic deferred scripts). Startup migrates a valid legacy localStorage envelope to IndexedDB while retaining the original.
- JavaScript syntax, HTML structure/script order, and Node mock checks passed for storage initialization, persistence/reload, legacy migration, corrupt/unsupported-data preservation, task CRUD, date sections, priority grouping and stable upcoming ties. Browser layout/dialog checks remain pending because local-file browser access is blocked in this session.

### Planned

- Complete and approve Stage 3 separately by preparing `tasks/next.md`.
- Continue with CORE-08 only when the user directs it, and verify each task before proceeding.
- Complete browser-based layout and dialog checks when local-file browser access is available; deployment requires separate user approval and is outside Release 1 setup.
