# Corelink — Codex instructions

Personal single-screen dashboard (Today, To-do, Habits, Notes). Release 1 = plain HTML/CSS/JS, data stored in the browser. Process: WORKFLOW.md.

## Each task
- Read this file and `roadmap/now.md`. Read only the sections of `docs/architecture.md` the task touches.
- Don't read `roadmap/next.md` or `WORKFLOW.md` in full unless the task needs it.
- Build only the task in `roadmap/now.md`. Then report: files changed, checks run, and steps for the user to test it in the browser.
- Wait for the user before starting the next task.

## Rules
- Plain HTML, CSS and JavaScript only. No framework, build step, dependency or external service.
- Don't change scope or architecture without approval. New ideas go in `ideas/ideas.md`.
- Bugs not fixed in this task go in `ideas/problems.md` (next free P- ID).
- Stuck after 3 failed attempts: stop and report.
- No git commit, push, GitHub or deploy unless the user asks.
- Never insert user text as raw HTML (no `innerHTML` with user content).
- Never commit secrets. `.env` stays in `.gitignore`.

## Run and check
- Run: open `index.html` in a browser.
- Check: `node --check js/*.js`. The user tests in the browser.

## Definition of done
- The task's acceptance criteria are met
- Checks pass and the user's browser test passes
- No changes outside the task
- No secrets committed
- Docs updated

## Docs
- Keep docs short, in bullet points. Don't restate these rules in other files.
- After each task: update `roadmap/now.md`, add features/fixes to `CHANGELOG.md`, and move finished ideas/problems to `ideas/done.md` (keep their IDs).
