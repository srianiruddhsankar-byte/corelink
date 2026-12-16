// Dev-only check for NEXT-35 (I-008) opening streak: counting days in a row, one forgiven missed day a week,
// today's visit saved once, and the flame by the profile circle. Run from the repo root: node tests/streak.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 360, height: 780 }]) {
      const size = `${viewport.width}px`;
      const page = await browser.newPage({ viewport });
      watchErrors(page, errors);
      await page.clock.setFixedTime(new Date(2026, 11, 16, 10, 0));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await waitReady(page);

      const r = await page.evaluate(function () {
        const c = function (days, today) { const x = window.CorelinkStreak.count(new Set(days), today || "2026-12-16"); return `${x.days}/${x.forgiven}`; };
        return {
          run: c(["2026-12-14", "2026-12-15", "2026-12-16"]),
          notYet: c(["2026-12-14", "2026-12-15"]),
          broken: c(["2026-12-13", "2026-12-15"], "2026-12-17"),
          grace: c(["2026-12-12", "2026-12-13", "2026-12-15", "2026-12-16"]),
          twoGaps: c(["2026-12-10", "2026-12-11", "2026-12-13", "2026-12-15", "2026-12-16"]),
          spaced: c(["2026-12-01", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-11", "2026-12-12"], "2026-12-12"),
          none: c([])
        };
      });
      check(r.run === "3/0", `${size}: three days in a row (${r.run})`);
      check(r.notYet === "2/0", `${size}: today not opened yet keeps yesterday's streak (${r.notYet})`);
      check(r.broken === "0/0", `${size}: two missed days in a row end it (${r.broken})`);
      check(r.grace === "4/1", `${size}: one missed day is forgiven (${r.grace})`);
      check(r.twoGaps === "3/1", `${size}: only one forgiven day per week (${r.twoGaps})`);
      check(r.spaced === "10/2", `${size}: forgiven days a week apart both count (${r.spaced})`);
      check(r.none === "0/0", `${size}: no visits, no streak (${r.none})`);

      await page.waitForFunction(function () { return window.CorelinkState.getRecord("notes", "opened-2026-12-16"); });
      check(await page.isHidden("#open-streak"), `${size}: one day shows no flame yet`);
      await page.evaluate(async function () {
        await window.CorelinkState.update(function (data) {
          for (const date of ["2026-12-14", "2026-12-15"]) {
            data.notes.push({ id: `opened-${date}`, kind: "opened", date, title: "", content: "", tags: [], pinned: false, createdAt: `${date}T00:00:00.000Z`, updatedAt: `${date}T00:00:00.000Z` });
          }
        });
      });
      await page.reload();
      await waitReady(page);
      await page.waitForSelector("#open-streak:not([hidden])");
      check((await page.textContent("#open-streak")).trim() === "3", `${size}: flame shows 3`);
      const count = await page.evaluate(function () { return window.CorelinkState.getRecords("notes").filter(function (n) { return n.kind === "opened"; }).length; });
      check(count === 3, `${size}: today's visit is saved once (${count})`);
      const oneRow = await page.evaluate(function () {
        const top = function (s) { return Math.round(document.querySelector(s).getBoundingClientRect().top); };
        return Math.abs(top("#account-button") - top("#day-picker-open")) < 20;
      });
      check(oneRow, `${size}: header stays on one row`);
      await page.close();
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
