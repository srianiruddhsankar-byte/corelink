// Dev-only check: a task due today at a set time moves to Overdue once that time passes, with the page open.
// Run from the repo root: node tests/overdue.test.js  (needs Playwright installed)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage();
    watchErrors(page, errors);
    await page.clock.install({ time: new Date(2026, 11, 4, 10, 0, 0) });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await waitReady(page);
    await page.evaluate(async function () {
      await window.CorelinkTasks.createTask({ title: "Ten fifteen call", dueDate: "2026-12-04", dueTime: "10:15" });
    });
    await page.reload();
    await waitReady(page);
    check(!(await page.locator("#todo-preview .preview-item--overdue").count()), "before its time the task is not overdue");
    await page.clock.runFor(17 * 60 * 1000);
    check(await page.locator("#todo-preview .preview-item--overdue").count() === 1, "after its time it moves to Overdue without a reload");
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) {
  console.error(error.message);
  process.exitCode = 1;
});
