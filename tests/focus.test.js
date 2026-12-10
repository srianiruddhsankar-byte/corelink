// Dev-only check for NEXT-16 (Focus bar): weekly goals with progress from linked tasks and habits.
// Run from the repo root: node tests/focus.test.js  (needs Playwright installed)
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
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 820, height: 1180 }]) {
      const size = `${viewport.width}px`;
      const page = await (await browser.newContext({ viewport })).newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      await page.evaluate(async function () {
        await window.CorelinkTasks.createTask({ title: "Draft chapter" });
        await window.CorelinkTasks.createTask({ title: "Edit chapter" });
        await window.CorelinkHabits.createHabit({ name: "Write 30 min", schedule: { type: "daily" } });
        await window.CorelinkNotes.createNote({ title: "Old note", content: "kept" });
      });

      await page.click("#focus-add");
      await page.waitForFunction(function () { return document.getElementById("goal-dialog").open; });
      await page.fill("#goal-title", "Finish the book chapter");
      await page.locator("#goal-tasks .goal-choice", { hasText: "Draft chapter" }).locator("input").check();
      await page.locator("#goal-tasks .goal-choice", { hasText: "Edit chapter" }).locator("input").check();
      if (shots) await page.screenshot({ path: `${shots}/focus-popup-${viewport.width}.png` });
      await page.click(".goal-dialog__save");
      await page.waitForFunction(function () { return !document.getElementById("goal-dialog").open; });
      check((await page.locator(".focus-goal").textContent()).includes("Finish the book chapter"), `${size}: goal shows in the Focus bar`);
      check(await page.getAttribute(".focus-goal", "aria-label") === "Finish the book chapter, 0% done", `${size}: starts at 0%`);

      await page.evaluate(async function () {
        const task = window.CorelinkState.getRecords("tasks").find(function (t) { return t.title === "Draft chapter"; });
        await window.CorelinkTasks.completeTask(task.id);
      });
      await page.waitForFunction(function () { return document.querySelector(".focus-goal").getAttribute("aria-label").endsWith("50% done"); });
      check(true, `${size}: ticking a linked task moves progress to 50%`);

      // A second goal linked to a habit, a third with no links; then the + button hides.
      await page.evaluate(async function () {
        const habit = window.CorelinkHabits.getHabits()[0];
        await window.CorelinkFocus.saveGoal({ title: "Write daily", habitIds: [habit.id] });
        await window.CorelinkFocus.saveGoal({ title: "Rest", done: true });
      });
      await page.waitForFunction(function () { return document.querySelectorAll(".focus-goal").length === 3; });
      check(await page.locator("#focus-add").isHidden(), `${size}: at most 3 goals`);
      check(await page.getAttribute(".focus-goal >> nth=2", "aria-label") === "Rest, done", `${size}: a goal marked done is full`);
      check(/^This week: \d+% of goals done$/.test(await page.getAttribute("#focus-ring", "aria-label")), `${size}: week ring sums up the goals`);
      check(await page.evaluate(function () { return window.CorelinkNotes.getNotes().length === 1; }), `${size}: goals stay out of the notes list`);

      const noScroll = await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight + 1; });
      check(noScroll, `${size}: no page scrolling with the Focus bar`);
      if (shots) await page.screenshot({ path: `${shots}/focus-${viewport.width}.png` });

      // Edit opens the same popup; reload keeps goals; delete asks first.
      await page.reload();
      await waitReady(page);
      await page.locator(".focus-goal", { hasText: "Rest" }).click();
      await page.waitForFunction(function () { return document.getElementById("goal-dialog").open; });
      check(await page.inputValue("#goal-title") === "Rest", `${size}: goal opens in its popup after reload`);
      await page.click("#goal-delete");
      await page.click("#confirm-dialog-ok");
      await page.waitForFunction(function () { return document.querySelectorAll(".focus-goal").length === 2; });
      check(await page.locator("#focus-add").isVisible(), `${size}: deleting a goal frees a slot`);

      // Monthly and yearly goals (NEXT-27): tapping the ring switches Week → Month → Year.
      await page.click("#focus-period");
      check(await page.locator(".focus-goal").count() === 0, `${size}: month view hides weekly goals`);
      check(await page.getAttribute("#focus-ring", "data-period") === "M", `${size}: ring shows M for month`);
      await page.click("#focus-add");
      await page.waitForFunction(function () { return document.getElementById("goal-dialog").open; });
      check(await page.textContent("#goal-dialog-title") === "New monthly goal", `${size}: popup says monthly`);
      await page.fill("#goal-title", "Read two books");
      await page.locator("#goal-habits .goal-choice", { hasText: "Write 30 min" }).locator("input").check();
      await page.click(".goal-dialog__save");
      await page.waitForFunction(function () { return document.querySelectorAll(".focus-goal").length === 1; });
      const monthly = await page.evaluate(function () { return window.CorelinkFocus.getGoals(new Date(), "month")[0]; });
      check(monthly.period === "month" && /^\d{4}-\d{2}$/.test(monthly.month), `${size}: saved as a goal for this month`);
      await page.reload();
      await waitReady(page);
      check(await page.locator(".focus-goal", { hasText: "Read two books" }).count() === 1, `${size}: month view is kept after reload`);
      await page.click("#focus-period");
      check(await page.getAttribute("#focus-ring", "data-period") === "Y" && await page.locator(".focus-goal").count() === 0, `${size}: year view is empty`);
      // Today's priorities (NEXT-28): after Year comes Today.
      await page.click("#focus-period");
      check(await page.getAttribute("#focus-ring", "data-period") === "D" && await page.locator(".focus-goal").count() === 0, `${size}: today view starts empty`);
      await page.click("#focus-add");
      await page.waitForFunction(function () { return document.getElementById("goal-dialog").open; });
      check(await page.textContent("#goal-dialog-title") === "New priority for today", `${size}: popup says today`);
      await page.fill("#goal-title", "Call the bank");
      await page.click(".goal-dialog__save");
      await page.waitForFunction(function () { return document.querySelectorAll(".focus-goal").length === 1; });
      const daily = await page.evaluate(function () { return window.CorelinkFocus.getGoals(new Date(), "day")[0]; });
      check(daily.period === "day" && daily.day === await page.evaluate(function () { return window.CorelinkState.localDateKey(new Date()); }), `${size}: saved for today only`);
      const tomorrow = await page.evaluate(function () { const d = new Date(); d.setDate(d.getDate() + 1); return window.CorelinkFocus.getGoals(d, "day").length; });
      check(tomorrow === 0, `${size}: gone tomorrow`);
      await page.click("#focus-period");
      check(await page.locator(".focus-goal").count() === 2, `${size}: back to the week's goals`);
      check(await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight + 1; }), `${size}: still no page scrolling`);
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
  process.exitCode = 1;
});
