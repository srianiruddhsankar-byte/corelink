# Spec 2/5 — Quadrant detail views

**Roadmap:** NEXT-09 · **Depends on:** FIX-07 (PR #5) merged · **Status:** not started

> **Open question for Ani (decide before building):**
> This spec asks for a *dedicated page* per quadrant. PR #5 (FIX-07) opens each quadrant's full list in a *popup* instead, which matches what Ani asked for on 2026-12-03 ("clicking a card opens a detail popup, like the Add popup"). `docs/architecture.md` also still says "no separate module pages".
> Options: (a) keep popups and make them roomy enough to meet this spec, (b) switch to full-screen detail pages, (c) popups on laptop, full-screen views on phone.
> Don't change `docs/architecture.md` or the PR #5 behavior until Ani picks one. Specs 3/5, 4/5 and 5/5 build on whichever is chosen.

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
- Every quadrant opens its detail view by clicking the card (not by clicking a checkbox or item control), and there is one obvious, consistent way back.
- Each detail view meets its section above, using the same storage layer as the cards (no copied data).
- Works with keyboard, touch and mouse at laptop and phone widths; the back action (and the browser Back button, if pages are chosen) returns to the dashboard without losing anything.
- Suggested split: (1) shared detail-view shell and navigation, (2) Today + To-do views, (3) Habits + Notes views.
