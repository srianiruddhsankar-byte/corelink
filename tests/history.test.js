// Dev-only check for NEXT-10 part 2: the History popup (newest first, grouped by day,
// search, date range, pages of 50, restore). Run from the repo root: node tests/history.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const shots = process.env.SHOTS;
  try {
    // Pure helpers, with a fixed clock: today is Saturday 2026-12-05.
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      watchErrors(page, errors);
      await page.clock.setFixedTime(new Date("2026-12-05T18:00:00"));
      await page.goto(url);
      await waitReady(page);

      const unit = await page.evaluate(function () {
        const H = window.CorelinkHistory;
        const at = function (day, hour) { return new Date(`${day}T${hour}:00:00`).toISOString(); };
        const tasks = [
          { id: "a", title: "Pay rent", details: "", completedAt: at("2026-12-01", "09") },
          { id: "b", title: "Call mum", details: "about the trip", completedAt: at("2026-12-05", "10") },
          { id: "c", title: "Buy milk", details: "", completedAt: at("2026-12-05", "08") },
          { id: "d", title: "File taxes", details: "", completedAt: at("2026-11-20", "12") }
        ];
        return {
          order: H.filterHistory(tasks, {}).map(function (t) { return t.id; }).join(""),
          search: H.filterHistory(tasks, { query: "TRIP" }).map(function (t) { return t.id; }).join(""),
          range: H.filterHistory(tasks, { from: "2026-11-30", to: "2026-12-04" }).map(function (t) { return t.id; }).join(""),
          groups: H.groupByDay(H.filterHistory(tasks, {})).map(function (g) { return g.tasks.length; }).join(",")
        };
      });
      check(unit.order === "bcad", `${size}: newest finished first`);
      check(unit.search === "b", `${size}: search matches title and details, any case`);
      check(unit.range === "a", `${size}: date range is inclusive and local`);
      check(unit.groups === "2,1,1", `${size}: grouped by day`);

      // 120 finished tasks over 60 days.
      await page.evaluate(async function () {
        await window.CorelinkState.update(function (data) {
          for (let index = 0; index < 120; index += 1) {
            const done = new Date(2026, 11, 5, 17, 0);
            done.setDate(done.getDate() - Math.floor(index / 2));
            data.taskHistory.push({
              id: `task-h${index}`, title: index === 7 ? "Renew passport" : `Old task ${index}`, details: "", priority: "Normal",
              dueDate: null, dueTime: null, completedAt: done.toISOString(), recurrence: null,
              createdAt: done.toISOString(), updatedAt: done.toISOString()
            });
          }
        });
      });
      await page.reload();
      await waitReady(page);
      await page.locator('[data-card="todo"] [data-open-quadrant="todo"]').first().click();
      await page.locator('[data-open-quadrant="history"]').click();
      const items = page.locator("#task-history-content .task-history-item");
      check(await items.count() === 50, `${size}: first page shows 50`);
      if (shots) await page.screenshot({ path: `${shots}/history-${viewport.width}.png` });
      check((await page.locator(".task-history-day").first().textContent()) === "Today", `${size}: newest day is labelled Today`);
      await page.click("[data-history-more]");
      check(await items.count() === 100, `${size}: Show older adds 50 more`);

      await page.fill("#history-search", "passport");
      check(await items.count() === 1, `${size}: search finds one task`);
      check(await page.locator("#history-search").evaluate(function (input) { return document.activeElement === input; }), `${size}: search box keeps focus while typing`);
      await page.fill("#history-search", "");
      await page.fill("#history-from", "2026-12-04");
      check(await items.count() === 4, `${size}: From date filters to the last two days`);
      await page.fill("#history-from", "");

      await page.fill("#history-search", "passport");
      await page.click("[data-restore-task]");
      await page.waitForFunction(function () { return window.CorelinkTasks.getHistory().length === 119; });
      check(await page.evaluate(function () {
        return window.CorelinkState.getRecords("tasks").some(function (t) { return t.title === "Renew passport"; });
      }), `${size}: restore moves the task back to To-do`);
      check(await items.count() === 0, `${size}: restored task leaves the History list`);
      check(!(await page.evaluate(function () { return document.documentElement.scrollHeight > window.innerHeight + 1; })), `${size}: page does not scroll`);
      await context.close();
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) { console.error(error.message); process.exit(1); });
