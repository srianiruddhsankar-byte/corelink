# Spec 2/5 — Quadrant detail views (as popups)

**Roadmap:** NEXT-09 · **Depends on:** FIX-07 (done, PR #5) · **Status:** not started

> **Decided by Ani (2026-12-03): popups, not separate pages.**
> Wherever this spec says "page" or "dedicated page", build it as a roomy popup opened from the card, like the ones FIX-07 (PR #5) added. There are no separate pages or routes, which matches `docs/architecture.md`. Specs 3/5, 4/5 and 5/5 follow the same rule (for example, To-do History is a view inside the To-do popup).

Implement the ability to click into each of the four dashboard quadrants: Today, To-do, Habits and Notes.

## 1. Navigation
- Each quadrant should be clickable to open its own dedicated detailed view/page.
- The dashboard cards should remain compact overview panels.
- The detailed pages should provide more space and better organization for managing the respective content.
- Make it obvious that the quadrants can be opened.
- Add a clear and consistent way to return to the main dashboard.
- Navigation should feel seamless and consistent.
- Do not make individual item interactions, such as checkboxes, accidentally open the entire quadrant.

## 2. Today detail page
- Provide a more complete view of today's activities and reminders.
- Organize items clearly.
- Provide enough room to view and manage today's items comfortably.
- Keep completion and editing interactions accessible.
- Avoid unnecessary clutter.

## 3. To-do detail page
The To-do quadrant should open a dedicated task-management view.
- Provide more room to manage tasks.
- Organize tasks into their relevant sections.
- Make it easier to browse, edit, complete and manage tasks.
- Preserve existing task functionality.

## 4. Habits detail page
The Habits quadrant should open a dedicated habit-management view.
- Provide a more detailed view of habits.
- Allow users to comfortably view and manage habits.
- Display habit completion history and relevant streak information clearly.
- Avoid overwhelming the user with excessive visual elements.

## 5. Notes detail page
The Notes quadrant should open a dedicated note-taking workspace.
- Provide more room for searching, browsing, writing and editing notes.
- Organize saved notes clearly.
- Preserve existing note functionality.
- Make the workspace lightweight and intuitive.

## 6. Shared design
- Use a consistent navigation pattern across all four detailed views.
- Maintain Corelink's paper theme, color palette, typography and design language.
- Detailed views should feel like extensions of the dashboard.
- Ensure navigation works on desktop and mobile.
- Avoid unnecessarily complex navigation or menus.

## Constraints
- Preserve existing functionality, data and saving mechanisms.
- Do not duplicate data or create separate data systems for the detail pages.
- Do not change the underlying architecture unnecessarily.
- Do not add unrelated features.
- Ensure returning to the dashboard does not lose data or state unnecessarily.

## Done when (Claude's summary for the roadmap)
- Every quadrant opens its detail popup by clicking the card (not by clicking a checkbox or item control), and there is one obvious, consistent way back.
- Each detail view meets its section above, using the same storage layer as the cards (no copied data).
- Works with keyboard, touch and mouse at laptop and phone widths; closing the popup (close button, Escape, or tapping outside) returns to the dashboard without losing anything.
- Suggested split: (1) shared roomy popup shell and close behavior, (2) Today + To-do views, (3) Habits + Notes views.
