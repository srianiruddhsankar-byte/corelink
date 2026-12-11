# Problems

Known bugs and design issues not fixed yet, each with a P- ID (never reused). Each one is ranked in `roadmap/now.md`. The PR that fixes one moves it to `ideas/done.md` in the same PR.


## Open
- **P-017** — "Add to Google Calendar" showed a tick but nothing reached Google, and there was no sign why (Ani, 2026-12-11). The switch also looked rough. Failures are now shown in Profile and in the task popup, Reconnect is always available, and the switch is tidied. Found the real cause 2026-12-11: the update asked for a 62 day window and the function allows 33 (fixed, no redeploy). Stays open until Ani sees an event appear in Google. → FIX-17
