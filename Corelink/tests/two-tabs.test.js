// Dev-only check for FIX-01: two open tabs must not erase each other's changes.
// Run from the app folder: node tests/two-tabs.test.js  (needs Playwright installed)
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

async function openTab(context, url, errors) {
  const page = await context.newPage();
  page.on("pageerror", function (error) { errors.push(error.message); });
  page.on("console", function (message) {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(url);
  await page.waitForFunction(function () { return document.documentElement.dataset.appState === "ready"; });
  return page;
}

function taskTitles(page) {
  return page.evaluate(function () {
    return window.CorelinkState.getRecords("tasks").map(function (task) { return task.title; });
  });
}

function addTask(page, title) {
  return page.evaluate(function (value) {
    return window.CorelinkTasks.createTask({ title: value });
  }, title);
}

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  try {
    const tabA = await openTab(context, url, errors);
    const tabB = await openTab(context, url, errors);

    // The reported bug: add in A, then add in B (B still has its old copy).
    await addTask(tabA, "Task from tab A");
    await addTask(tabB, "Task from tab B");
    await tabA.reload();
    await tabA.waitForFunction(function () { return document.documentElement.dataset.appState === "ready"; });
    const afterReload = await taskTitles(tabA);
    check(afterReload.includes("Task from tab A") && afterReload.includes("Task from tab B"),
      "both tabs' tasks survive a reload");

    // Saves from both tabs at the same moment.
    await Promise.all([
      Promise.all([1, 2, 3, 4, 5].map(function (n) { return addTask(tabA, `A${n}`); })),
      Promise.all([1, 2, 3, 4, 5].map(function (n) { return addTask(tabB, `B${n}`); }))
    ]);
    const tabC = await openTab(context, url, errors);
    const saved = await taskTitles(tabC);
    const expected = ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5"];
    check(expected.every(function (title) { return saved.includes(title); }),
      "ten tasks saved at once from two tabs are all kept");

    // A change in one tab shows up in the other on its own.
    await addTask(tabB, "Shows up in A");
    await tabA.waitForFunction(function () {
      return document.body.textContent.includes("Shows up in A");
    }, null, { timeout: 3000 });
    check(true, "a task added in tab B appears in tab A without a reload");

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
