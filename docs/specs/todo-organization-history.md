# Spec 3/5 — To-do organization and History

**Roadmap:** NEXT-10 · **Depends on:** NEXT-09 (the To-do detail view) · **Status:** not started

> **Notes for the builder:**
> - Today's app already sorts tasks into Overdue / Today / Upcoming / No due date with High/Normal/Low priority, and History is an in-card section. This spec keeps the sections and moves History out of the card into its own view.
> - FIX-02 adds "restore a task from History". Keep that working in the new History view.
> - The no-scroll rule wins on the dashboard card: show as many tasks as fit, then "+N more".
> - "Collapsible sections" must not bring back page scrolling.

Improve the To-do quadrant and its detailed page, particularly task organization and historical task management.

## 1. Dashboard To-do card
Maintain a compact task overview. Organize active tasks into:
- Overdue
- Today
- Upcoming
- No due date

Requirements:
- Use subtle, cohesive color indicators for these sections.
- Overdue tasks should be easy to identify.
- Due dates should be compact.
- Completed tasks should not clutter the active task list.
- Keep empty sections compact or hidden where appropriate.
- Sections should be collapsible where useful.
- Maintain the existing quick-add functionality and + button.

## 2. History
History must **not** be an expandable section containing an unlimited list of completed tasks inside the dashboard or To-do card. Instead:
- History should be accessed through a separate dedicated page or view within the To-do detailed page.
- The dashboard should not display a long list of completed tasks.
- The active To-do view should remain focused on tasks that still need attention.

## 3. Dedicated History page
Create a clean, lightweight historical task view.
- Display completed tasks in a manageable, organized format.
- Organize tasks chronologically, with the newest completed tasks accessible first.
- Group tasks by date or another sensible chronological grouping.
- Provide search so the user can find an old task without endless scrolling.
- Provide useful filters, such as date range, where practical.
- Use pagination, incremental loading or another efficient approach so a large history does not render as one endless list.
- Make it easy to navigate through older history.
- Allow users to inspect historical tasks.
- Preserve relevant completion dates and task details.
- Provide a sensible way to return to active tasks.

## 4. Task management
Preserve existing functionality for: creating tasks, editing tasks, completing tasks, due dates, recurrence (already supported: fixed and completion-based daily / weekdays / every N days), task organization, and existing task data.

## 5. Visual design
- Use Corelink's paper theme.
- Use subtle accent colors.
- Make active tasks visually distinct from historical tasks.
- Avoid overly large task rows.
- Avoid excessive badges, borders and unnecessary decoration.

## Constraints
- Do not make History an endless collapsible section.
- Do not load all historical tasks into one giant list.
- Do not delete or discard completed task data.
- Do not change the underlying data model unnecessarily.
- Preserve existing functionality and data.

## Done when (Claude's summary for the roadmap)
- The To-do card shows only active tasks in the four colored sections, with compact due dates, empty sections hidden, and "+" quick add unchanged.
- History opens from the To-do detail view, newest first, grouped by day, with search and a date-range filter, and loads in pages (for example 50 at a time) instead of all at once.
- A task can be opened and restored from History; no completed-task data is lost.
- Unit tests cover section sorting and History search/paging.
- Suggested split: (1) card sections and colors, (2) History view with search, filter and paging.
