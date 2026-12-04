// Dev-only check for NEXT-09 (Today popup): Today follows docs/card-roles.md.
// Run from the repo root: node tests/today.test.js  (needs Playwright installed)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

function dateKey(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const shots = process.env.SHOTS;
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const page = await (await browser.newContext({ viewport })).newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      await page.evaluate(async function (days) {
        await window.CorelinkTasks.createTask({ title: "Late report", dueDate: days.yesterday });
        await window.CorelinkTasks.createTask({ title: "Call bank", dueDate: days.today });
        await window.CorelinkTasks.createTask({ title: "Someday idea" });
        await window.CorelinkHabits.createHabit({ name: "Stretch" });
        await window.CorelinkHabits.createHabit({ name: "Read" });
        await window.CorelinkState.createReminder({ title: "Take pills", dueDate: days.today, dueTime: "23:59" });
        await window.CorelinkState.createReminder({ title: "Dentist", dueDate: days.later });
      }, { yesterday: dateKey(-1), today: dateKey(0), later: dateKey(3) });
      await page.reload();
      await waitReady(page);

      const card = await page.locator("#today-preview").textContent();
      check(card.includes("Late report") && card.includes("Call bank") && card.includes("Take pills"), `${size}: card shows reminders and tasks due today or overdue`);
      check(!card.includes("Someday idea") && !card.includes("Dentist") && !card.includes("Stretch"), `${size}: card leaves out undated tasks, later reminders and habit rows`);
      check(card.includes("Habits: 0 of 2 done"), `${size}: card shows one habits summary line`);

      await page.click("[data-card='today'] [data-open-quadrant='today']");
      const popup = page.locator("[data-detail-page='today']");
      await popup.waitFor();
      check((await page.locator("#today-reminder-list").textContent()).includes("Take pills"), `${size}: popup lists today's reminders`);
      check((await page.locator("#upcoming-reminder-list").textContent()).includes("Dentist"), `${size}: popup lists upcoming reminders`);
      const tasks = await page.locator("#today-list").textContent();
      check(tasks.includes("Late report") && tasks.includes("Overdue") && !tasks.includes("Someday idea"), `${size}: popup lists overdue and due-today tasks`);
      if (shots) await page.screenshot({ path: `${shots}/today-${viewport.width}.png` });

      await page.locator("#today-list [data-today-task-complete]").first().check();
      await page.waitForFunction(function () { return !document.getElementById("today-list").textContent.includes("Late report"); });
      check(!(await page.locator("#todo-preview").textContent()).includes("Late report"), `${size}: ticking in Today ticks it in To-do`);

      await page.click("#today-habits-summary");
      check(await page.locator("[data-detail-page='habits']").isVisible(), `${size}: habits line opens the Habits popup`);
      await page.keyboard.press("Escape");
      check(!(await page.locator("#quadrant-dialog").evaluate(function (d) { return d.open; })), `${size}: Escape returns to the dashboard`);
      check(await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight; }), `${size}: page does not scroll`);
    }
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
