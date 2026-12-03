# Workflow (v2: Claude)

**Roles**
- **Ani:** decides scope and priorities, tests in the browser. Claude merges its own PRs except ideas-only ones (Ani, 2026-12-03).
- **Claude:** plans tasks, builds, writes and runs tests, reviews its own diff, keeps docs current.
- **GitHub:** code, docs and history. **Vercel:** deploys `main` automatically on merge. **Supabase:** data and logins.

**Core rule:** anything a future session needs is in the repo or the project instructions, not only in chat.

## Project files
```
AGENTS.md             Rules, commands, definition of done
CHANGELOG.md          Finished changes, by version
docs/architecture.md  Approved design
ideas/ideas.md        New ideas (I-001…)
ideas/problems.md     Bugs and issues (P-001…)
ideas/done.md         Finished ideas/problems (keep IDs)
roadmap/now.md        Active task and progress
roadmap/next.md       Upcoming tasks
```
IDs are never reused. Update files in place; don't create duplicates.

## Planning a feature
1. Claude writes the design change in `docs/architecture.md` and splits it into tasks in `roadmap/next.md`.
2. Ani approves the design and the task list.

Task format:
```
CORE-NN: <title>
Goal:
Depends on:
Done when:
Tests: automated + browser check
```
Task size: reviewable in about 10 minutes (under about 300 changed lines). Split anything bigger.

## Build loop (one task at a time)
1. Claude moves the next task into `roadmap/now.md`.
2. Claude builds it on its own branch, adds or updates tests, runs them and a real-browser check, and reviews its own diff.
3. Claude opens a PR with what changed, the tests run, and steps for Ani to test.
4. Claude merges once checks pass (ideas-only PRs wait for Ani). Vercel deploys. Ani tests and asks for changes if needed.
5. Claude updates `roadmap/now.md`, `CHANGELOG.md` and `ideas/`.

**Stuck rule:** after 3 failed attempts, stop, then re-plan with Ani or log a P- item.

## Needs Ani's approval
Scope or design changes, new features, new dependencies, deleting data or files, database schema changes, merging, deploying, and anything touching production or real user data.

## Secrets
`.env` is git-ignored. Commit `.env.example` with names only. Put production keys in the Vercel/Supabase dashboards. If a key leaks, revoke and replace it immediately.
