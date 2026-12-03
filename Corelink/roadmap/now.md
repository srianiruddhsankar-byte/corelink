# Now

Fix known bugs and mistakes before any new feature. Work top to bottom, one small PR per item.
The ranked feature list that follows is in `roadmap/next.md`.

- **Done before this list:** PR #1 (Claude workflow docs) and PR #2 (paper look) are merged.
- **Done:** FIX-01 (two tabs no longer erase each other)
- **Done:** FIX-07 (cards show their items, popups instead of scrolling)
- **Active:** FIX-02

## Fix first

### FIX-01 — Two open tabs erase each other's changes ✅ Done
- **Problem:** each tab keeps its own copy of all data and saves the whole copy. With Corelink open in two tabs, saving in one silently wipes what was added in the other. (Reproduced: added a task in tab A, then one in tab B; after reload only B's task was left.)
- **Done when:** changes made in one tab show up in the other, and nothing is lost when both tabs save.

### FIX-07 — Cards hide their items, so you have to scroll ✅ Done
- **Problem:** the cards showed only a count ("1 active task"). The real items sat on a long page below, and "add note" opened an editor further down, so you had to scroll. The whole point of Corelink is one screen with no scrolling.
- **Done when:** each card lists its items inside the card (as many as fit, then "+N more"); clicking a card opens its full list in a popup like the Add popup; adding or opening a note opens a note popup; the page never scrolls at laptop, tablet or phone sizes.

### FIX-02 — No undo for common mistakes
- **Problem:** a habit ticked by mistake can't be unticked, a habit can't be deleted at all, and a finished task can't be brought back from History.
- **Done when:** you can untick today's habit, delete a habit (with a confirm), and restore a task from History.

### FIX-03 — Today goes stale at midnight
- **Problem:** if the page stays open past midnight, the clock shows the new day but Today, To-do sections and recurring tasks still show yesterday until you switch tabs.
- **Done when:** the cards refresh on their own when the date changes.

### FIX-04 — Backup nudge until cloud sync exists
- **Problem:** data lives only in this browser. Losing the phone or clearing the browser loses everything; the only protection is pressing Export by hand.
- **Done when:** the header gently reminds you to export if you haven't in 7 days. Removed once cloud sync (NEXT-05) ships.

### FIX-05 — Repo and docs tidy-up
- **Problem:** the app sits in a `Corelink/` subfolder; `_to_delete/` was committed; there is no `.gitignore` even though the rules rely on one to keep secrets out; `js/storage.js` still carries old localStorage migration code (P-001); `docs/architecture.md` rules out logins, Supabase and Vercel, and docs disagree on which tasks are done.
- **Done when:** app files live at the repo root, `_to_delete/` is gone, `.gitignore` exists, P-001 is decided, and the docs match the current plan (Supabase allowed, paper look, Claude workflow).

### FIX-06 — Finish the checks and add tests
- **Problem:** the keyboard, phone-size and reload checks from the old plan (CORE-24/25) were never finished, and there are no automated tests, so recurrence and streak logic was only checked by hand.
- **Done when:** a small dev-only test set (Node unit tests for recurrence and streaks, a Playwright smoke test at laptop and phone widths) runs and passes, and the CORE-24/25 checklist is ticked.
