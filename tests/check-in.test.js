// Dev-only check for NEXT-33 daily check-in: "What's on today?" opens once a day after the wake-up time,
// adds tasks for today, opens from the notification, and the alert fires at the wake-up time.
// Run from the repo root: node tests/check-in.test.js  (needs Playwright installed)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/?checkin=ask`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      watchErrors(page, errors);

      // Before the wake-up time: no popup.
      await page.clock.setFixedTime(new Date(2026, 11, 16, 7, 0));
      await page.goto(url);
      await waitReady(page);
      await page.waitForTimeout(2000);
      check(!(await page.isVisible("#checkin-dialog")), `${size}: no check-in before the wake-up time`);

      // After waking: asks by itself, adds tasks for today.
      await page.clock.setFixedTime(new Date(2026, 11, 16, 9, 0));
      await page.reload();
      await waitReady(page);
      await page.waitForSelector("#checkin-dialog[open]", { timeout: 4000 });
      check(await page.isVisible("#checkin-empty"), `${size}: shows "Nothing yet" with no tasks`);
      await page.fill("#checkin-title", "Buy <b>milk</b>");
      await page.press("#checkin-title", "Enter");
      await page.waitForSelector("#checkin-list li");
      check(await page.textContent("#checkin-list li") === "Buy <b>milk</b>", `${size}: added task shows as text`);
      check(await page.evaluate(function () { return document.activeElement.id; }) === "checkin-title", `${size}: cursor stays in the box`);
      const saved = await page.evaluate(function () {
        const task = window.CorelinkState.getRecords("tasks")[0];
        return `${task.dueDate}/${task.priority}`;
      });
      check(saved === "2026-12-16/Normal", `${size}: task is due today, Normal priority (${saved})`);
      const fits = await page.$eval("#checkin-dialog", function (dialog) { return dialog.getBoundingClientRect().right <= window.innerWidth; });
      check(fits, `${size}: popup fits the screen`);
      await page.click("#checkin-done");
      check(await page.textContent("#todo-preview").then(function (text) { return text.includes("Buy <b>milk</b>"); }), `${size}: To-do card shows the new task`);

      // Once a day only.
      await page.reload();
      await waitReady(page);
      await page.waitForTimeout(2000);
      check(!(await page.isVisible("#checkin-dialog")), `${size}: asks only once a day`);

      // Tapping the notification opens it again.
      await page.goto(url.replace("?checkin=ask", "?checkin=ask&open=checkin&do=open"));
      await waitReady(page);
      await page.waitForSelector("#checkin-dialog[open]", { timeout: 4000 });
      check(await page.locator("#checkin-list li").count() === 1, `${size}: notification tap opens the check-in with today's task`);

      // The alert fires at the wake-up time, within the 15-minute window.
      const keys = await page.evaluate(function () {
        const settings = Object.assign(window.CorelinkNotifications.getSettings(), { wakeTime: "07:30" });
        const at = function (h, m) { return window.CorelinkNotifications.collectAlerts({}, new Date(2026, 11, 16, h, m), settings, {}, function () { return false; }); };
        return [at(7, 29), at(7, 35), at(7, 50)].map(function (list) {
          return list.filter(function (alert) { return alert.checkIn; }).map(function (alert) { return alert.key; }).join("");
        }).join("|");
      });
      check(keys === "|checkin:2026-12-16|", `${size}: check-in alert only at the wake-up time (${keys})`);
      await context.close();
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
