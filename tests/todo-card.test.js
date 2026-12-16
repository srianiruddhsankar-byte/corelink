// Dev-only check for FIX-20 (P-020): the To-do card lists today's tasks first, so all four show on a laptop
// even with late and later tasks too. Run from the repo root: node tests/todo-card.test.js  (needs Playwright)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    watchErrors(page, errors);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await waitReady(page);
    await page.evaluate(async function () {
      const T = window.CorelinkTasks;
      const key = function (offset) { const d = new Date(); d.setDate(d.getDate() + offset); return window.CorelinkState.localDateKey(d); };
      await T.createTask({ title: "Late one", dueDate: key(-2) });
      await T.createTask({ title: "Late two", dueDate: key(-2), priority: "High" });
      for (const title of ["Today A", "Today B", "Today C", "Today D"]) await T.createTask({ title, dueDate: key(0) });
      await T.createTask({ title: "Later", dueDate: key(3) });
      await T.createTask({ title: "Repeat", dueDate: key(0), recurrence: { type: "daily" } });
    });
    await page.reload();
    await waitReady(page);
    await page.waitForTimeout(300);
    const shown = await page.$$eval("#todo-preview > .preview-item:not(.preview-group)", function (rows) {
      return rows.filter(function (row) { return !row.hidden; }).map(function (row) { return row.querySelector(".preview-item__open").textContent; });
    });
    check(shown.slice(0, 4).join(",") === "Today A,Today B,Today C,Today D", `today's four tasks show first (${shown.join(", ")})`);
    check(await page.isVisible('[data-card-more="todo"]'), "the rest are counted in +N more");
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
