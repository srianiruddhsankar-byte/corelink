// Dev-only check for NEXT-06b: notification switches (defaults, saving) and which alerts fire when.
// Run from the repo root: node tests/notifications.test.js  (needs Playwright installed)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const context = await browser.newContext({ viewport });
      // Headless Chromium reports "denied"; act like a browser that has not asked yet.
      await context.addInitScript(function () {
        Object.defineProperty(Notification, "permission", { get: function () { return "default"; } });
      });
      const page = await context.newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);

      await page.click("#account-button");
      const boxes = await page.$$eval("#notify-panel input[data-notify]", function (inputs) {
        return inputs.map(function (input) { return `${input.dataset.notify}=${input.checked}`; }).join(",");
      });
      check(boxes === "reminders=true,dueTasks=true,morning=false,evening=false", `${size}: default switches (${boxes})`);
      check(await page.isVisible("#notify-allow"), `${size}: asks to allow notifications`);
      await page.waitForTimeout(250); // let the popup finish sliding in
      const fits = await page.$eval("#account-dialog .create-dialog__panel", function (panel) {
        return panel.getBoundingClientRect().bottom <= window.innerHeight && panel.scrollHeight <= panel.clientHeight + 1;
      });
      check(fits, `${size}: profile popup fits without scrolling`);
      await page.click('#notify-panel input[data-notify="morning"]');
      await page.reload();
      await waitReady(page);
      check(await page.evaluate(function () { return window.CorelinkNotifications.getSettings().morning; }), `${size}: switch is saved`);
      await context.close();
    }

    const page = await (await browser.newContext()).newPage();
    watchErrors(page, errors);
    await page.goto(url);
    await waitReady(page);
    const result = await page.evaluate(function () {
      const n = window.CorelinkNotifications;
      const now = new Date(2026, 11, 5, 9, 5);
      const data = {
        reminders: [
          { id: "r1", title: "Call mum", dueDate: "2026-12-05", dueTime: "09:00" },
          { id: "r2", title: "Old", dueDate: "2026-12-05", dueTime: "08:00" },
          { id: "r3", title: "Done", dueDate: "2026-12-05", dueTime: "09:01", completedAt: "x" }
        ],
        tasks: [
          { id: "t1", title: "Pay rent", dueDate: "2026-12-05", dueTime: "09:05", completedAt: null },
          { id: "t2", title: "Later", dueDate: "2026-12-05", dueTime: "10:00", completedAt: null }
        ],
        habits: [{ id: "h1", name: "Read", completionDates: [] }]
      };
      const always = function () { return true; };
      const all = { reminders: true, dueTasks: true, morning: true, evening: true };
      const keys = function (list) { return list.map(function (a) { return a.key; }).join(","); };
      return {
        defaults: keys(n.collectAlerts(data, now, n.DEFAULTS, {}, always)),
        all: keys(n.collectAlerts(data, now, all, {}, always)),
        sent: keys(n.collectAlerts(data, now, n.DEFAULTS, { "reminder:r1:2026-12-05": true }, always)),
        evening: keys(n.collectAlerts(data, new Date(2026, 11, 5, 20, 30), all, {}, always))
      };
    });
    check(result.defaults === "reminder:r1:2026-12-05,task:t1:2026-12-05", `on-time reminder and due task fire, late and done ones don't (${result.defaults})`);
    check(result.all.includes("morning:2026-12-05") && !result.all.includes("evening"), "morning summary fires at 9 AM when on");
    check(result.sent === "task:t1:2026-12-05", "an alert is not shown twice");
    check(result.evening === "evening:2026-12-05", "evening nudge fires at 8:30 PM for an open habit");

    const shownContext = await browser.newContext();
    await shownContext.addInitScript(function () {
      Object.defineProperty(Notification, "permission", { get: function () { return "granted"; } });
    });
    const shownPage = await shownContext.newPage();
    watchErrors(shownPage, errors);
    await shownPage.goto(url);
    await waitReady(shownPage);
    const shown = await shownPage.evaluate(async function () {
      const registration = await navigator.serviceWorker.ready;
      const titles = [];
      registration.showNotification = function (title) { titles.push(title); return Promise.resolve(); };
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      await window.CorelinkState.createReminder({ title: "Stretch", dueDate: window.CorelinkState.localDateKey(now), dueTime: time });
      await window.CorelinkNotifications.check();
      await window.CorelinkNotifications.check();
      return titles.join(",");
    });
    check(shown === "Stretch", `a due reminder shows one notification (${shown})`);
    await shownContext.close();

    check(errors.length === 0, `no console errors (${errors.join(" | ")})`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) { console.error(error); process.exit(1); });
