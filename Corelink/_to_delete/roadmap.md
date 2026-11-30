# Corelink Roadmap

This roadmap tracks the approved Corelink workflow and the project state visible on 2026-11-29. Product scope remains defined by `docs/architecture.md`.

**Current gate:** Implementation is underway under direct user authorization through CORE-07. Browser acceptance checks remain pending; CORE-08 awaits the user’s next direction.

## Stages and status

| Stage / phase | Purpose | Status |
| --- | --- | --- |
| Stage 1 — Goal | Define the project goal and scope. | **Complete — approved.** |
| Stage 2 — MVP Design | Specify Release 1, future scope, behavior, architecture and acceptance criteria in `docs/architecture.md`. | **Complete — approved.** The current project request identifies the architecture as approved; its existing header still says “for review” and should be reconciled by the user if desired. |
| Stage 3 — Task Breakdown | Turn the approved MVP design into the ordered implementation breakdown at `tasks/next.md`. | **Prepared; no separate plan-wide approval is recorded.** The user has directly authorized implementation task by task through CORE-07. |
| Stage 4 — Project Setup | Prepare project instructions, local structure and version control without implementing the product. | **Complete.** Local Git and the technical folders are present; the requested project-management and workflow documents are prepared. |
| Implementation | Complete only the currently authorized task, one task at a time. | **In progress through CORE-07.** CORE-08 requires the user’s next direction. |
| Verification | Verify and report each task before moving to another task. | **In progress.** JavaScript, task API mock checks and static HTML structure checks pass through CORE-07. Browser layout/dialog/task interaction checks remain pending. |
| Deployment and release | Release only after verification and explicit user approval. Release 1 has no deployment setup; deployment is a possible Release 2 direction in the architecture. | **Not started; approval required.** |

## Release boundaries

- **Release 1:** the standalone, browser-local dashboard defined in `docs/architecture.md`.
- **Release 2:** only future possibilities listed in the architecture, including Supabase/private accounts and deployment, Google Calendar, and optional Jarvis integration. These are not implementation authorization.
- No work in this roadmap changes the approved scope or automatically creates a task. Only an approved Stage 3 breakdown in `tasks/next.md` can define implementation tasks.

## Next gate

Continue at CORE-08 only after the user directs it. Complete browser-based acceptance checks for the dashboard and detail dialog when available; deployment remains separately approval-gated.
