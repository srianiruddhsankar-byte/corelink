// Dev-only check for NEXT-09 (Today and To-do popups): Today follows docs/card-roles.md.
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
        await window.CorelinkState.createReminder({ title: "Old call", dueDate: days.yesterday, dueTime: "09:00" });
      }, { yesterday: dateKey(-1), today: dateKey(0), later: dateKey(3) });
      await page.reload();
      await waitReady(page);

      const card = await page.locator("#today-preview").textContent();
      check(card.includes("Late report") && card.includes("Take pills"), `${size}: card shows reminders and overdue tasks`);
      const names = await page.locator("#today-preview > li").evaluateAll(function (rows) { return rows.map(function (row) { return row.textContent.trim(); }); });
      check(names.indexOf("Any time") >= 0 && names.findIndex(function (text) { return text.startsWith("Call bank"); }) > names.indexOf("Any time"), `${size}: tasks with no time list under Any time`);
      const order = await page.locator("#today-preview > li").evaluateAll(function (rows) { return rows.map(function (row) { return row.classList.contains("preview-now") ? "NOW" : row.textContent.trim(); }); });
      check(order.indexOf("NOW") > order.findIndex(function (text) { return text.includes("Old call"); }) && order.indexOf("NOW") < order.findIndex(function (text) { return text.includes("Take pills"); }), `${size}: Now line sits between late items and later ones`);
      check(!card.includes("Someday idea") && !card.includes("Dentist") && !card.includes("Stretch"), `${size}: card leaves out undated tasks, later reminders and habit rows`);
      check(await page.getAttribute("#today-preview .preview-item--progress button", "aria-label") === "Habits: 0 of 2 done today" && card.includes("0 of 2"), `${size}: card footer shows habits progress`);
      check(await page.locator("#todo-preview [data-today-task-complete]").count() > 0, `${size}: To-do card has tick boxes`);
      check(await page.locator("#today-preview .preview-item").filter({ hasText: "Late report" }).locator(".when-chip--late").count() === 1, `${size}: overdue task gets a red Late chip`);
      check(await page.locator("#todo-preview .when-chip--today").count() === 1, `${size}: To-do card marks today's task with a Today chip`);
      check(await page.locator('#todo-preview [data-priority="normal"]').count() > 0, `${size}: rows carry their priority edge`);

      await page.click("[data-card='today'] [data-open-quadrant='today']");
      const popup = page.locator("[data-detail-page='today']");
      await popup.waitFor();
      check((await page.locator("#today-reminder-list").textContent()).includes("Take pills"), `${size}: popup lists today's reminders`);
      check(await page.locator("#today-reminder-list .today-reminder--missed").filter({ hasText: "Old call" }).count() === 1, `${size}: a past reminder stays, marked missed`);
      check(await page.locator("[data-reminder-dismiss]").count() === 0, `${size}: reminders have one Done button`);
      check((await page.locator("#upcoming-reminder-list").textContent()).includes("Dentist"), `${size}: popup lists upcoming reminders`);
      const tasks = await page.locator("#today-list").textContent();
      check(tasks.includes("Late report") && tasks.includes("Overdue") && !tasks.includes("Someday idea"), `${size}: popup lists overdue and due-today tasks`);
      if (shots) await page.screenshot({ path: `${shots}/today-${viewport.width}.png` });

      await page.locator("#today-list [data-today-task-complete]").first().check();
      await page.waitForFunction(function () { return !document.getElementById("today-list").textContent.includes("Late report"); });
      check(!(await page.locator("#todo-preview").textContent()).includes("Late report"), `${size}: ticking in Today ticks it in To-do`);
      await page.click("#undo-bar button");
      await page.waitForFunction(function () { return document.getElementById("today-list").textContent.includes("Late report"); });
      check(true, `${size}: Undo brings a finished task back`);
      await page.locator("#today-list [data-today-task-complete]").first().check();
      await page.waitForFunction(function () { return !document.getElementById("today-list").textContent.includes("Late report"); });

      // A repeating task done today can be unticked.
      const repeatId = await page.evaluate(async function (today) {
        const task = await window.CorelinkTasks.createTask({ title: "Water plants", dueDate: today, recurrence: { type: "daily" } });
        await window.CorelinkTasks.completeTask(task.id);
        return task.id;
      }, dateKey(0));
      await page.reload();
      await waitReady(page);
      await page.keyboard.press("Escape");
      await page.locator(`#todo-repeat-preview input[data-task-id="${repeatId}"]`).uncheck();
      await page.waitForFunction(function (id) { return !window.CorelinkTasks.getTask(id).completedAt; }, repeatId);
      check(true, `${size}: a repeating task can be unticked`);
      await page.evaluate(function (id) { return window.CorelinkTasks.deleteTask(id); }, repeatId);
      await page.reload();
      await waitReady(page);
      await page.click("[data-card='today'] [data-open-quadrant='today']");

      // Deleting a task asks first in Corelink's own popup.
      await page.keyboard.press("Escape");
      await page.click("#todo-preview [data-task-open]");
      await page.click("#task-delete");
      check(await page.locator("#confirm-dialog").evaluate(function (d) { return d.open; }), `${size}: deleting a task asks first`);
      await page.click("#confirm-dialog-cancel");
      await page.keyboard.press("Escape");
      await page.click("[data-card='today'] [data-open-quadrant='today']");

      // To-do popup: tick a task there; History opens as its own popup with Back.
      await page.click("[data-detail-page='today'] [data-quadrant-close]");
      await page.click("[data-card='todo'] [data-open-quadrant='todo']");
      await page.locator(".todo-sections [data-today-task-complete]").first().check();
      await page.waitForFunction(function () { return window.CorelinkTasks.getHistory().length === 2; });
      check(true, `${size}: ticking in the To-do popup completes the task`);
      await page.click("[data-detail-page='todo'] [data-open-quadrant='history']");
      check((await page.locator("#task-history-content").textContent()).includes("Late report"), `${size}: History popup lists finished tasks`);
      if (shots) await page.screenshot({ path: `${shots}/history-${viewport.width}.png` });
      await page.click("[data-detail-page='history'] [data-open-quadrant='todo']");
      check(await page.locator("[data-detail-page='todo']").isVisible(), `${size}: Back returns to the To-do popup`);
      if (shots) await page.screenshot({ path: `${shots}/todo-${viewport.width}.png` });
      await page.keyboard.press("Escape");
      await page.click("[data-card='today'] [data-open-quadrant='today']");

      // Closing Add with typed text asks nothing and keeps the draft.
      await page.click("[data-detail-page='today'] [data-create-dialog='reminder']");
      await page.fill("#today-reminder-title", "Draft");
      await page.click("#create-dialog-close");
      check(!(await page.locator("#create-dialog").evaluate(function (d) { return d.open; })), `${size}: Close shuts Add without a prompt`);
      check(await page.inputValue("#today-reminder-title") === "Draft", `${size}: typed text is kept for next time`);
      await page.evaluate(function () { document.getElementById("today-reminder-title").value = ""; });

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
