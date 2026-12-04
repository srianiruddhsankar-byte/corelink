// Dev-only check for FIX-02: untick a habit, delete a habit, restore a finished task.
// Run from the app folder: node tests/undo.test.js  (needs Playwright installed)
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

function serve() {
  const server = http.createServer(function (request, response) {
    const urlPath = decodeURIComponent(request.url.split("?")[0]);
    const file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`ok - ${message}`);
}

function habitDoneToday(page, name) {
  return page.evaluate(function (habitName) {
    const habit = window.CorelinkHabits.getHabits().find(function (h) { return h.name === habitName; });
    return habit ? window.CorelinkHabits.getDayStatus(habit.id).completed : null;
  }, name);
}

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      page.on("pageerror", function (error) { errors.push(error.message); });
      page.on("console", function (message) {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto(url);
      await page.waitForFunction(function () { return document.documentElement.dataset.appState === "ready"; });
      const size = `${viewport.width}px`;

      await page.evaluate(async function () {
        await window.CorelinkHabits.createHabit({ name: "Stretch" });
        const task = await window.CorelinkTasks.createTask({ title: "Buy milk" });
        await window.CorelinkTasks.completeTask(task.id);
      });
      await page.reload();
      await page.waitForFunction(function () { return document.documentElement.dataset.appState === "ready"; });

      // Tick then untick a habit on the Habits card.
      const box = page.locator('#habits-preview input[data-habit-id]').first();
      await box.check();
      await page.waitForFunction(function () { return window.CorelinkHabits.getHabits()[0].completionDates.length === 1; });
      check(await habitDoneToday(page, "Stretch") === true, `${size}: habit ticked from the card`);
      await page.locator('#habits-preview input[data-habit-id]').first().uncheck();
      await page.waitForFunction(function () { return window.CorelinkHabits.getHabits()[0].completionDates.length === 0; });
      check(await habitDoneToday(page, "Stretch") === false, `${size}: habit unticked from the card`);

      // Undo from the habit popup.
      await page.locator('#habits-preview [data-habit-open]').first().click();
      await page.click("#habit-detail-complete");
      await page.waitForFunction(function () { return document.getElementById("habit-detail-complete").textContent === "Undo today"; });
      check(true, `${size}: popup offers Undo today`);
      await page.click("#habit-detail-complete");
      await page.waitForFunction(function () { return document.getElementById("habit-detail-complete").textContent !== "Undo today"; });
      check(await habitDoneToday(page, "Stretch") === false, `${size}: Undo today unticks the habit`);

      // Delete with a confirm: cancel keeps it, accept removes it.
      page.once("dialog", function (dialog) { dialog.dismiss(); });
      await page.click("#habit-detail-delete");
      check(await habitDoneToday(page, "Stretch") === false, `${size}: cancelling the confirm keeps the habit`);
      page.once("dialog", function (dialog) { dialog.accept(); });
      await page.click("#habit-detail-delete");
      await page.waitForFunction(function () { return window.CorelinkHabits.getHabits().length === 0; });
      check(!(await page.locator("#detail-dialog").evaluate(function (d) { return d.open; })), `${size}: habit deleted and popup closed`);

      // Restore a finished task from History.
      await page.locator('[data-open-quadrant="todo"]').first().click();
      await page.locator('[data-open-quadrant="history"]').click();
      await page.click('[data-restore-task]');
      await page.waitForFunction(function () { return window.CorelinkTasks.getHistory().length === 0; });
      const state = await page.evaluate(function () {
        return {
          active: window.CorelinkState.getRecords("tasks").map(function (t) { return t.title; }),
          history: window.CorelinkTasks.getHistory().length
        };
      });
      check(state.active.includes("Buy milk") && state.history === 0, `${size}: finished task restored to To-do`);
      const scrolls = await page.evaluate(function () {
        return document.documentElement.scrollHeight > window.innerHeight + 1;
      });
      check(!scrolls, `${size}: page still does not scroll`);
      await context.close();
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
