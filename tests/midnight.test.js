// Dev-only check for FIX-03: Today refreshes on its own when the date changes.
// Run from the app folder: node tests/midnight.test.js  (needs Playwright installed)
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

// Fake timers stop Playwright's own polling, so poll here while advancing the fake clock.
async function waitFor(page, fn, arg) {
  for (let i = 0; i < 50; i += 1) {
    if (await page.evaluate(fn, arg)) return true;
    await page.clock.runFor(100);
  }
  const debug = await page.evaluate(function () { return [new Date().toString(), document.getElementById("today-preview").textContent, document.getElementById("today-tasks").textContent, document.getElementById("header-date").textContent]; });
  throw new Error("FAILED: timed out waiting for " + String(fn).slice(0, 120) + " " + JSON.stringify(debug));
}

function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`ok - ${message}`);
}


async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      page.on("pageerror", function (error) { errors.push(error.message); });
      page.on("console", function (message) {
        if (message.type() === "error") errors.push(message.text());
      });
      // Start the page at 23:59:50 local time.
      await page.clock.install({ time: new Date(2026, 11, 3, 23, 59, 40) });
      await page.goto(url);
      await waitFor(page, function () { return document.documentElement.dataset.appState === "ready"; });

      await page.evaluate(async function () {
        // Timed, so they show as timeline rows (tasks with no time fold into one line).
        await window.CorelinkTasks.createTask({ title: "Tomorrow job", dueDate: "2026-12-04", dueTime: "10:00" });
        await window.CorelinkTasks.createTask({ title: "Weekend job", dueDate: "2026-12-07", dueTime: "10:00" });
      });
      await page.reload();
      await waitFor(page, function () { return document.documentElement.dataset.appState === "ready"; });
      await waitFor(page, function () { return document.getElementById("upcoming-tasks").textContent.includes("Tomorrow job"); });
      const before = await page.locator("#today-preview").textContent();
      // A clear day may peek at the next item as "Next up ... Tmrw"; that is not a Today row.
      check(!before.includes("Tomorrow job") || before.includes("Tmrw 10:00"), `${size}: before midnight the task is not on Today`);

      // Let the clock pass midnight without any focus or tab switch.
      await page.clock.runFor(30000);
      await waitFor(page, function () {
        const text = document.getElementById("today-preview").textContent;
        return text.includes("Tomorrow job") && !text.includes("Tmrw");
      });
      check(true, `${size}: after midnight Today shows the task on its own`);
      const inToday = await page.locator("#today-tasks").textContent();
      check(inToday.includes("Tomorrow job"), `${size}: To-do moved the task into its Today section`);

      // Waking from a long sleep (several days later) also refreshes once focus returns.
      await page.clock.setSystemTime(new Date(2026, 11, 7, 9, 0, 0));
      await page.evaluate(function () { window.dispatchEvent(new Event("focus")); });
      await waitFor(page, function () { return document.getElementById("today-preview").textContent.includes("Weekend job"); });
      check(true, `${size}: returning days later refreshes Today`);
      await context.close();
    }
    check(errors.length === 0, `no console errors${errors.length ? ": " + errors.join("; ") : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) {
  console.error(error.message);
  process.exitCode = 1;
});
