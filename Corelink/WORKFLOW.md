# AI PROJECT WORKFLOW (v1.1)

Takes an MVP from idea to a deployed, tested product.

**Roles**
- USER: decides and approves.
- CHATGPT: plans, designs the MVP, breaks it into tasks, reviews code.
- CODEX: sets up, codes, tests, debugs, commits when allowed.
- GITHUB: stores code, docs and history.

**Core rule:** anything Codex needs must be in the repo, not only in chat.

---

## PROJECT FILES

```
AGENTS.md             Rules, commands, definition of done for Codex
CHANGELOG.md          Finished changes, by version
docs/architecture.md  Approved MVP design
ideas/ideas.md        New ideas (I-001, I-002…)
ideas/problems.md     Bugs and issues (P-001, P-002…)
ideas/done.md         Finished ideas/problems (keep original IDs)
roadmap/now.md        Current version, active task spec, progress
roadmap/next.md       Upcoming versions and their tasks
```

- IDs are unique and never reused.
- Update existing files; never create duplicates.
- New ideas found mid-task go in ideas.md. They are not built now.

---

## STAGE 1 — GOAL (User + ChatGPT)

Define: what we build, why, for whom, MVP features, what is out of scope, and how we know it succeeded.

**Gate:** user approves.

## STAGE 2 — MVP DESIGN (ChatGPT + User)

- Pick the stack, with a one-line reason per choice.
- Define components, data flow and external services.
- Define each feature with acceptance criteria.
- If a part is risky or uncertain, Codex builds a quick proof that it works before approval.
- Save the design to docs/architecture.md.

**Gate:** user approves.

## STAGE 3 — TASK BREAKDOWN (ChatGPT)

Split the MVP into tasks, in dependency order, grouped by version in next.md.

Task format:
```
CORE-01: <title>   (any prefix works; never reuse an ID)
Goal:
Requirements:
Depends on:
Done when:
Tests: how to check it (automated or manual browser check)
```

Task size: one change the user can review in ~10 minutes (roughly under 300 changed lines). If it's bigger, split it.

**Gate:** user approves.

## STAGE 4 — SETUP (User + Codex)

- Create or connect the GitHub repo and main branch.
- Install the stack. Put install, run and test commands in AGENTS.md.
- Create the project files above, and apply the secrets rules.
- Check: the app runs, tests run, and Codex can read the docs.

## STAGE 5 — BUILD LOOP (repeat per task)

1. ChatGPT copies the next task from next.md into now.md.
2. Codex works on a new branch. It reads AGENTS.md, now.md and the relevant parts of architecture.md, builds only that task and runs the checks in AGENTS.md. User tests it in the browser.
3. ChatGPT reviews the diff against the task and the architecture.
4. Codex fixes the issues. Anything not fixed now is logged in problems.md.
5. User tries it and merges to main.
6. Update now.md, CHANGELOG.md and done.md, plus next.md if the plan changed.

**One task at a time.** Parallel tasks editing the same docs cause merge conflicts.

**Stuck rule:** after 3 failed attempts, stop. ChatGPT splits or re-plans the task, or logs it as a P- item and moves on.

## STAGE 6 — FINAL CHECK (ChatGPT + Codex + User)

- Test the whole MVP end to end, not just its parts.
- Check every acceptance criterion and success criterion.
- Check basic security and reliability.
- Log the remaining problems. Make sure all docs are current.

## STAGE 7 — DEPLOY (Codex + User)

- Deploy to the chosen host (e.g. Vercel).
- Set environment variables in the host dashboard.
- Test the live version.
- Record the release version in CHANGELOG.md.

**Gate:** user approves the release.

---

## DEFINITION OF DONE (copy into AGENTS.md)

A task is done only when:
- its "Done when" items are met
- all tests pass
- there are no changes outside the task
- no secrets are committed
- the docs are updated

## SECRETS RULES

- Add `.env` to .gitignore. Commit `.env.example` with variable names only.
- Never hardcode keys or paste them into chat.
- Set production keys in the host dashboard.
- If a key leaks, revoke and replace it immediately.

## NEEDS USER APPROVAL

Goal, MVP design, task breakdown, changes to scope or architecture, new features, deleting files or data, merging to main, deploying.
