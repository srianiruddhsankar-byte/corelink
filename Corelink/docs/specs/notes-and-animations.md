# Spec 5/5 — Notes, micro-interactions and animations

**Roadmap:** NEXT-12 (sections 1–4, Notes) and NEXT-13 (sections 5–9, animations and hover states) · **Depends on:** NEXT-09 · **Status:** not started

> **Notes for the builder:**
> - This spec is two tasks: the Notes workspace, then app-wide animations. Build them as separate PRs.
> - Notes already support optional title with an auto-generated one, tags, pinning, autosave, light formatting and checklists. Keep all of it.
> - Never insert note text as HTML (`innerHTML` with user content is banned in AGENTS.md).
> - Animations must respect `prefers-reduced-motion` and must never delay saving.

Refine the Notes quadrant and workspace while adding subtle, polished micro-interactions and animations throughout Corelink.

## 1. Notes dashboard quadrant
Keep the dashboard Notes card compact.
- Provide a clean, compact search bar.
- Display a small, useful preview of saved notes where appropriate.
- Make note titles and previews easy to scan.
- Display tags as subtle badges where appropriate.
- Include a + button for creating a new note.
- Avoid permanently displaying a full note editor inside the dashboard card.
- Keep the quadrant uncluttered.

## 2. Dedicated Notes workspace
On the dedicated Notes page, create a lightweight workspace containing: search bar, saved notes list, note editor, optional tags, optional title, simple formatting tools. The layout should make it easy to browse existing notes and create or edit notes.

## 3. Note editing
- Provide a comfortable writing area.
- Keep the title optional.
- If a note has no user-provided title, automatically generate a sensible title based on its content, consistent with existing intended behavior.
- Preserve automatic saving.
- Avoid requiring unnecessary fields.
- Keep the formatting toolbar compact.
- Support existing formatting functionality.
- Allow editing without unnecessary navigation or interactions.

## 4. Notes search and organization
- Search across note titles, content and tags.
- Make search fast and easy to use.
- Display search results clearly.
- Keep saved notes easy to browse.
- Avoid complicated folder systems or excessive organizational features.

## 5. Task completion animations
When a task is completed:
- Add a subtle, satisfying completion animation.
- Use a brief checkmark animation, transition or similar visual feedback.
- Transition the task into its completed state smoothly.
- Avoid overly dramatic animations.
- Ensure the animation does not delay task completion or saving.

## 6. Habit completion animations
When a habit is marked complete:
- Provide subtle visual feedback.
- Use a small animation such as a checkmark transition, gentle scale effect or brief highlight.
- Make the interaction feel satisfying but fast.
- Avoid excessive confetti, large animations or distracting effects.

## 7. Hover states
Add subtle hover states to: dashboard cards where appropriate, buttons, + buttons, task rows, habit rows, notes, interactive navigation elements, clickable quadrants.
- Make interactive elements clearly feel interactive.
- Use subtle changes in background, border, shadow or movement.
- Avoid excessive movement or large transformations.
- Maintain consistency throughout Corelink.

## 8. Click and interaction feedback
- Add subtle transitions when opening and closing modals.
- Make navigation between dashboard and detailed views feel smooth.
- Provide appropriate feedback when interactive elements are clicked.
- Avoid unnecessary loading animations when actions are instantaneous.

## 9. Performance and accessibility
- Animations should be brief and lightweight.
- Do not compromise performance.
- Avoid animations that interfere with interaction.
- Respect the user's reduced-motion system preference.
- Ensure animations work appropriately on mobile, touch devices and desktop.
- Do not make functionality dependent on animations.

## Visual design
- Maintain Corelink's paper theme.
- Use subtle note cards, separators and accent colors.
- Make the editor feel like a comfortable writing space.
- Keep the interface minimal and clean.
- Ensure the workspace adapts appropriately to desktop and mobile.

## Constraints
- Preserve existing functionality, data, saving mechanisms and architecture.
- Do not add a complicated document-management system.
- Do not introduce unnecessary features.
- Do not make animations excessive or distracting.
- Prioritize responsiveness, usability and performance.

## Done when (Claude's summary for the roadmap)
- **NEXT-12 (Notes):** the card shows a search box, a few note previews with tag badges, and "+"; no editor on the card. The Notes workspace has search (title, text, tags), the list and the editor side by side on laptop and stacked on phone; autosave, auto-title, tags, pins and formatting all still work.
- **NEXT-13 (Animations):** task and habit ticks animate briefly (under about 300 ms) and save immediately; consistent hover and press states on every interactive element; popups/views fade or slide in; with reduced motion turned on, all of it is off and everything still works.
