# Now

- **Release:** 1 (MVP)
- **Done:** CORE-01 to CORE-23
- **Git:** first commit planned after CORE-10

## Active task: CORE-25 — Run Release 1 integration and acceptance verification

- **Status:** source and isolated domain checks pass; UI Polish (1/3) through (3/3) and Soft Paper visual redesign and Dashboard Hierarchy, Today & Clock (1/5) complete; browser verification pending because the preview blocks local file URLs
- **Depends on:** CORE-01 through CORE-24. CORE-24 source audit passed; its keyboard/rendered-content browser checks remain part of this final pass.
- **Files:** none for verification; fix only defects in their approved files, then re-verify
- **Build:** complete the Release 1 checklist in `roadmap/next.md`; do not deploy or publish.
- **Done when:** every checklist item passes and results/known limitations are reported.
- **Test:** browser checks at laptop, tablet and mobile sizes; persistence after reload; no console errors; consistency across cards and backups.

## Verification ledger
- **PASS (source):** exactly four semantic cards, unique IDs, 53 static controls with accessible names, native dialog focus-return wiring, visible `:focus-visible` outline.
- **PASS (source):** sampled text/focus contrast pairs, minimum 7.08:1; no unsafe HTML/evaluation sinks; app source has no network integration references; existing MIT license present.
- **PASS (isolated domain harness):** task defaults/date sections/History/fixed recurrence; habit completion/streak; Notes CRUD/search/pinning; reminder completion and separation from tasks; backup category round-trip; state persistence across initialization.
- **PASS (isolated failure harness):** both import cancellation paths, export-reminder-first order, confirmed replacement, and failed replacement preserving in-memory data.
- **PENDING (browser):** laptop/tablet/mobile layout and scrolling, keyboard-only navigation, detail focus return, console errors, real IndexedDB persistence after reload, visible cross-card consistency, export/download/import UI, and inert rendering of HTML-like task/note/import content.
- **PENDING (browser):** CORE-24 interactive keyboard and rendered-content confirmation.
