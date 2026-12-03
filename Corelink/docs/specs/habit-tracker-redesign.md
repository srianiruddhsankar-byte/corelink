# Spec 4/5 — Habit tracker redesign

**Roadmap:** NEXT-11 · **Depends on:** NEXT-09 (the Habits detail view) · **Status:** not started

> **Notes for the builder:**
> - FIX-02 adds untick and delete for habits. Keep both in the redesigned rows and detail view.
> - Habit schedules today: daily, selected weekdays, every N days. Streaks: current and best. Don't change the data model.

Redesign the Habits quadrant and its detailed view to make habit tracking more compact, efficient and visually clear. The current habit UI takes up too much vertical space, which becomes a problem when multiple habits are added.

## 1. Compact habit list
- Display habits in compact rows.
- Reduce unnecessary vertical spacing between habits.
- Make completion controls easy to use.
- Keep habit names clearly visible.
- Display streaks and other secondary information subtly.
- Avoid displaying excessive information in each row.
- Ensure the dashboard can accommodate multiple habits without excessive scrolling.

## 2. Weekly tracker redesign
Replace the current clunky seven-day display with a compact weekly tracker.
- Display seven days in a clean, compact row.
- Use small rounded squares, circles or another minimal indicator for completion.
- Clearly distinguish completed, incomplete and current-day states.
- Include day initials or short day labels.
- Make the tracker readable without consuming excessive space.
- Use subtle colors that match Corelink's paper theme and habit accent.
- Avoid oversized boxes and unnecessary labels.

## 3. Habit completion
- Make completing a habit quick and intuitive.
- Preserve streak tracking and existing completion data.
- Avoid unnecessary interactions to mark a habit complete.
- Keep completed habits visually distinguishable but subdued.

## 4. Habits detailed page
- Allow users to view and manage their habits comfortably.
- Provide a more detailed weekly or historical view where appropriate.
- Keep habit management simple and efficient.
- Avoid unnecessarily complex charts or statistics.
- Do not force the user to view large amounts of historical data to complete today's habits.

## 5. Scalability
The layout must remain compact and usable when the user has several habits.
- Avoid unnecessarily tall habit cards.
- Avoid excessive scrolling on the main dashboard.
- Optimize for quick daily completion.

## Constraints
- Preserve existing habit creation, schedules, tracking and streak functionality.
- Do not change the underlying data model unnecessarily.
- Do not add unrelated habit features.
- Maintain Corelink's visual identity.

## Done when (Claude's summary for the roadmap)
- Each habit on the card is one compact row: tick, name, subtle streak, and a 7-day dot row with day initials and a clear "today" state.
- At least 5 habits fit on the laptop card without page scrolling; extras show "+N more".
- One tap/click ticks (and unticks) today; streaks and history are unchanged.
- The Habits detail view shows a longer history (for example the month) without charts.
- Existing streak unit tests still pass.
