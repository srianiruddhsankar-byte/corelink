# Corelink: agent instructions

Corelink is a one-screen personal dashboard with exactly four cards (Today, To-do, Habits and Week ahead, which replaces Notes) and a thin Focus bar for weekly goals. It should be extremely simple, fast and reliable on phone, tablet and laptop. Claude plans, builds, tests, reviews and merges. Ani decides. Process: `WORKFLOW.md`.

## Each task
- Read this file and `roadmap/now.md`. In `docs/architecture.md`, read only the sections the task touches.
- Build only the active task, on its own branch, as one PR.
- Report: files changed, tests run, and steps for Ani to test in the browser.

## Build order
Full order and details: `roadmap/now.md` (fixes and setup chores), then `roadmap/next.md` (features, with specs in `docs/specs/`).
1. Fixes and cleanup (no-scroll cards, undo, midnight refresh, app to repo root, `.gitignore`, browser and accessibility checks, small tests, backup reminder)
2. Ani's setup chores: Supabase project, Google sign-in, Vercel previews and settings (Claude helps in chat, one step at a time; no setup guides in the repo)
3. Dashboard features from Ani's specs: detail views, To-do and History, habit tracker, Week ahead tile, Focus bar, animations
4. Supabase logins (Google and email link) with offline-first cloud sync
5. Install to home screen (PWA) and notifications
6. Google Calendar in Today
7. Optional Jarvis link

Don't start later steps unless Ani asks.

## Stack rules
- Plain HTML, CSS and JavaScript. No framework, no build step.
- Only one runtime library is allowed: Supabase's official JS client. Ask before adding any other.
- Dev-only tools (Playwright, Node test scripts) are allowed but must never ship in the app.
- Cards talk to the storage layer, never to Supabase directly.
- Small, clearly named files.

## Safety rules
- Never put secrets in code or chat. `.env` stays git-ignored. Commit `.env.example` with names only. Only the Supabase public anon key may appear in client code.
- Row Level Security on every table: a user sees only their own rows.
- Never lose data: no silent overwrites in sync, safe migrations, and export/import stays available.
- Never insert user text as HTML (no `innerHTML` with user content).
- Claude merges its own PRs once checks pass, without asking (Ani, 2026-12-03). Exception: PRs that only log ideas (`ideas/`) stay open until Ani says to merge. Other production changes (Supabase, Vercel settings) still need Ani's OK.
- After 3 failed attempts at the same thing: stop and report.
- New ideas go in `ideas/ideas.md` (next free I- ID). Unfixed bugs and design issues go in `ideas/problems.md` (next free P- ID). Log them when Ani gives them, and rank each in `roadmap/now.md` (fixes) or `roadmap/next.md` (features) in the same PR, so nothing gets lost.
- Every build PR also updates the tracking files in the same PR: the ideas or problems it finishes move to Built or `ideas/done.md`, and `roadmap/now.md` / `next.md` show the new state. No separate status-only PRs.

## Run and check
- Run: serve the folder (for example `npx serve .`) and open it in a browser.
- Check: `node --check js/*.js`, the automated tests once they exist, and a real-browser check at laptop and phone widths with no console errors.

## Definition of done
- The task's "Done when" items are met
- Tests and browser checks pass
- No changes outside the task, and no secrets committed
- `roadmap/now.md` and `CHANGELOG.md` updated, and finished ideas/problems moved to `ideas/done.md` (keep their IDs)
