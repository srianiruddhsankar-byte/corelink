# Now

Fixes and chores come first: make the app as efficient and reliable as possible before any new feature (Ani, 2026-12-03). Work top to bottom, one small PR per item.
New features wait in `roadmap/next.md` until this whole list is done. Their full specs are in `docs/specs/`.

- **Done before this list:** PR #1 (Claude workflow docs) and PR #2 (paper look) are merged.
- **Done:** FIX-01 (two tabs no longer erase each other, PR #4)
- **Done:** FIX-07 (cards show their items, popups instead of scrolling, PR #5)
- **Done:** FIX-02 (undo: untick and delete habits, restore tasks)
- **Done:** FIX-03 (Today refreshes at midnight)
- **Done:** FIX-05 (repo and docs tidy-up)
- **Done:** FIX-06 (keyboard and phone checks, small tests)
- **Done:** cleanup of the old Notes card and note popup code (2026-12-05); notes stay in storage, sync and export
- **Done:** FIX-04 (backup reminder)
- **Done:** SETUP-01 to 03 (Supabase project, Google sign-in, Vercel), 2026-12-03
- **Done:** profile circle with Import/Export in its popup (NEXT-09 last part, 2026-12-05)
- **Done:** phone layout polish: new wordmark font, clock pill, centre quick-add button, Today progress bar (2026-12-06)
- **Active:** Today timeline (in progress, 2026-12-06).
- **Done:** FIX-08 card depth (P-007), 2026-12-06
- **Done:** NEXT-13 small animations (PRs 77, 79) and NEXT-17 Profile tidy-up + Delete account (2026-12-06). NEXT-19 Pick a day also done. NEXT-18 visual polish done too. Next: the later list in `roadmap/next.md` (I-004, I-005, I-008, I-001), when Ani picks one (NEXT-02 not needed, NEXT-07 finished 2026-12-06).

## Open fixes (Ani, 2026-12-07), highest first
10b. ✅ **FIX-14 — Page scrolls again (P-014).** Done 2026-12-07. Top priority: the one-screen rule. Done when: no page scroll at laptop, iPad and phone sizes (smoke test checks it).
11. ✅ **FIX-11 — Centre popups on phones (P-011).** Done 2026-12-07. Done when: popups open centred on phone widths, still fit without page scroll.
12. ✅ **FIX-10 — Clipped text and tiny labels (P-010).** Done 2026-12-07. Done when: no clipped labels at laptop, iPad and phone widths, and the smallest labels are readable.
13. ✅ **FIX-13 — Calendar events vs tasks (P-013).** Done 2026-12-07. Done when: events show no tick box and a light calendar marker, tasks keep tick boxes, all in one time order.
14. ✅ **FIX-12 — Stronger Now / Today / Later headings (P-012).** Done 2026-12-07. Done when: section headings clearly stand out from the card tint.
15. ✅ **FIX-09 — Analog clock polish (P-008, P-009).** Done 2026-12-07. Done when: no jitter on the second tick, and 12 dashes with no numerals.

16. ✅ **FIX-15 — Midnight test fails (P-015).** Done 2026-12-08 (outdated test, app was fine). Done when: `tests/midnight.test.js` passes again (fix the app if it is a real bug, the test if it is date-dependent).

17. ✅ **FIX-16 — AM/PM still jitters (P-016).** Done 2026-12-08. Done when: AM/PM stays at the same spot over many ticks at laptop, iPad and phone widths.

18. ✅ **FIX-17 — Add to Google Calendar did nothing (P-017).** Done 2026-12-11: window size bug fixed, failures are visible, Reconnect and Try again in Profile; Ani saw the task reach Google Calendar.

19. ✅ **FIX-18 — Lowercase task priority (P-018).** Done 2026-12-11. Done when: a task with priority "normal" or none opens with Normal, saves and syncs without an error, and the fix is saved (test in `tests/sync.test.js`).

## Open fixes (Ani, 2026-12-11), highest first
20. ✅ **FIX-20 — To-do card shows today's tasks (P-020).** Done 2026-12-16: today's tasks come first in the card (then Late, then Later), "+N more" sits beside the column title on laptop and iPad, and rows are a little tighter there, so four today tasks show at 1280×800.
21. ✅ **FIX-19 — Phone overlaps and cramped buttons (P-019).** Done 2026-12-16: on narrow phones the profile button stays on the header row (smaller wordmark, no clock face under 380px), the centre + is smaller so it covers less of the cards, and Profile notification labels wrap instead of being cut off.
22. ✅ **FIX-21 — Late reminders (P-021).** Done 2026-12-16: pushes are sent with high urgency, so Android delivers them at once instead of holding them while saving battery. Takes effect once `send-push` is redeployed.
23. ✅ **FIX-22 — Stop repeated reconnecting (P-022).** Done 2026-12-16: the `google-calendar` function only asks you to reconnect when Google has really dropped access (invalid_grant, 401, or a 403 for missing permission). A busy Google or a rate limit is now a temporary error that keeps you connected. Takes effect once `google-calendar` is redeployed.
24. ✅ **FIX-23 — Blank priority saves as Normal (P-023).** Done 2026-12-16: a blank priority (for example from Jarvis) now saves as Normal instead of failing.
25. ✅ **FIX-24 — Small polish (P-024, P-025, P-026).** Done 2026-12-16: the centre + stays solid on hover (its hover colour pointed at itself), the dots before the To-do popup's section titles are gone, and in Week ahead each day lights up on its own when you hover over it, like a button (Ani's meaning, 2026-12-16; the first try's tomorrow outline and weekend tint were removed).

FIX-12 and FIX-09 were grouped with FIX-10 in one PR; FIX-15 and FIX-16 in one PR.

## Order at a glance
1. ✅ FIX-07 — No-scroll cards with popups (done, PR #5)
2. ✅ FIX-02 — Undo: untick habit, delete habit, restore finished task (done)
3. ✅ FIX-03 — Today refreshes at midnight (done)
4. ✅ FIX-05 — Repo and docs tidy-up (done)
5. ✅ FIX-06 — Keyboard and phone checks, small automated tests (done)
6. ✅ FIX-04 — Backup reminder until cloud sync exists (done)
7. ✅ SETUP-01 — Create the Supabase project (Ani)
8. ✅ SETUP-02 — Set up Google sign-in (Ani)
9. ✅ SETUP-03 — Finish Vercel setup (Ani)
10. ✅ FIX-08 — Give the cards depth (P-007) (done)

## Fix first

### FIX-01 — Two open tabs erase each other's changes ✅ Done
- **Problem:** each tab keeps its own copy of all data and saves the whole copy. With Corelink open in two tabs, saving in one silently wipes what was added in the other. (Reproduced: added a task in tab A, then one in tab B; after reload only B's task was left.)
- **Done when:** changes made in one tab show up in the other, and nothing is lost when both tabs save.

### FIX-07 — Cards hide their items, so you have to scroll ✅ Done (PR #5)
- **Problem:** the cards showed only a count ("1 active task"). The real items sat on a long page below, and "add note" opened an editor further down, so you had to scroll. The whole point of Corelink is one screen with no scrolling.
- **Done when:** each card lists its items inside the card (as many as fit, then "+N more"); clicking a card opens its full list in a popup like the Add popup; adding or opening a note opens a note popup; the page never scrolls at laptop, tablet or phone sizes.
- **Note:** Ani confirmed on 2026-12-03 that detail views stay popups, not separate pages; the feature specs follow that.

### FIX-02 — No undo for common mistakes ✅ Done
- **Problem:** a habit ticked by mistake can't be unticked, a habit can't be deleted at all, and a finished task can't be brought back from History.
- **Done when:** you can untick today's habit, delete a habit (with a confirm), and restore a task from History.

### FIX-03 — Today goes stale at midnight ✅ Done
- **Problem:** if the page stays open past midnight, the clock shows the new day but Today, To-do sections and recurring tasks still show yesterday until you switch tabs.
- **Done when:** the cards refresh on their own when the date changes.

### FIX-05 — Repo and docs tidy-up ✅ Done
- **Problem:** the app sits in a `Corelink/` subfolder; `_to_delete/` was committed; there is no `.gitignore` even though the rules rely on one to keep secrets out; `js/storage.js` still carries old localStorage migration code (P-001); `docs/architecture.md` rules out logins, Supabase and Vercel, and docs disagree on which tasks are done.
- **Done when:** app files live at the repo root, `_to_delete/` is gone, `.gitignore` exists, P-001 is decided, and the docs match the current plan (Supabase allowed, paper look, Claude workflow).

### FIX-06 — Finish the checks and add tests ✅ Done
- **Problem:** the keyboard, phone-size and reload checks from the old plan (CORE-24/25) were never finished, and there are no automated tests, so recurrence and streak logic was only checked by hand.
- **Done when:** a small dev-only test set (Node unit tests for recurrence and streaks, a Playwright smoke test at laptop and phone widths) runs and passes, and the CORE-24/25 checklist is ticked.
- **Checklist (all pass, checked by the tests at 1280×800, 820×1180 and 390×844):**
  - [x] Exactly four cards, and the page never scrolls
  - [x] Tab reaches the Add buttons and card headings, with a visible focus ring
  - [x] Enter opens popups, Escape closes them, and focus goes back to the button that opened them
  - [x] The Add popup puts the cursor in the title field
  - [x] Typed HTML in tasks and notes shows as text and never runs
  - [x] Tasks, habits and notes survive a reload
  - [x] Recurrence (daily, weekdays, every N days, after-completion, missed days) and streaks are right in a non-UTC time zone
  - [x] No console errors
- **Run:** `node tests/logic.test.js` and `node tests/smoke.test.js` from the repo root (needs Playwright).

### FIX-04 — Backup nudge until cloud sync exists ✅ Done
- **Problem:** data lives only in this browser. Losing the phone or clearing the browser loses everything; the only protection is pressing Export by hand.
- **Done when:** the header gently reminds you to export if you haven't in 7 days. Since NEXT-05c it only shows while signed out; signed in, sync is the backup.
- **How it works:** after 7 days without an export, the Export button turns the Today colour with a small dot (hover title and screen-reader text say why). Exporting clears it. A new browser starts its 7 days on first visit. Test: `node tests/backup-reminder.test.js`.
- **Why last among fixes:** it is a stopgap; the tidy-up and tests protect the app more. Still worth doing because logins (NEXT-05) need Ani's setup chores first.

### FIX-08 — The cards look flat (P-007) ✅ Done
- **Problem:** the four tiles sit flat on the page with no depth behind them, so they don't stand out (Ani, 2026-12-06).
- **Done when:** each card has a soft shadow or raised edge that fits the paper look (no gradients, no heavy shadows), on laptop, iPad and phone.

## Setup chores (Ani does these; Claude helps in chat, one step at a time)

None of these change the app. They are accounts and settings only Ani can create. Claude never sees or stores the secret values: only names go in `.env.example`, and only Supabase's public anon key may appear in app code.

### SETUP-01 — Create the Supabase project ✅ Done
- **Result:** project `corelink` in a separate Supabase account (org Arc Reactor Labs, Free plan). Email sign-in on. Site URL is the production address; redirect URLs cover production, PR previews and `http://localhost:8044`. Data API on, and RLS turns on automatically for new tables.
- **Why:** logins and cloud sync (NEXT-05) need it. Nothing is connected yet.
- **Steps (outline):** sign up for Supabase (free tier), create a project, note the project URL and public anon key, turn on email sign-in (magic link), and set the Site URL and redirect URLs to the Vercel address and `http://localhost` for testing.
- **Done when:** Ani has a Supabase project with email sign-in on, and the URL and anon key are saved somewhere safe (not in chat).

### SETUP-02 — Set up Google sign-in ✅ Done
- **Result:** Google Cloud project `Corelink` with a published consent screen and web client `Corelink web`. Google is enabled in Supabase, and a test sign-in landed back on the live site.
- **Why:** NEXT-05 offers "Sign in with Google" next to email link.
- **Steps (outline):** in Google Cloud Console create a project, set up the OAuth consent screen, create an OAuth client (web app) with Supabase's callback URL as the redirect, then paste the client ID and secret into Supabase → Authentication → Providers → Google.
- **Done when:** Google is enabled in Supabase and a test sign-in from the Supabase dashboard works. NEXT-07 (Google Calendar) will later add a calendar scope to the same client.

### SETUP-03 — Finish Vercel setup ✅ Done
- **Result:** PR previews and production deploys already work. No Vercel environment variables: the app has no build step, so they can't reach the browser. NEXT-05 will put the public project URL and publishable key in a small `js/config.js` instead.
- **Why:** Vercel deploys `main` on merge, but there are no PR previews, so every unmerged PR has to be tested by copying files to Ani's Mac. Logins will also need the Supabase settings on Vercel.
- **Steps (outline):** check the Vercel project is linked to the GitHub repo through the Vercel GitHub app so each PR gets a preview link; after FIX-05 moves the app to the repo root, set the Vercel root directory to blank (done with FIX-05); add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables (or a small public config file, decided in NEXT-05); add the Vercel preview and production URLs to Supabase's redirect list.
- **Done when:** a PR shows a Vercel preview link, production still deploys from `main`, and the Supabase values are in Vercel.
