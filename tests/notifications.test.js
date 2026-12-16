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
      check(boxes === "reminders=true,dueTasks=true,followUps=true,openTasks=true,taskNudges=true,checkIn=true,morning=false,evening=false", `${size}: default switches (${boxes})`);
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
        evening: keys(n.collectAlerts(data, new Date(2026, 11, 5, 20, 30), all, {}, always)),
        followUp: n.collectAlerts(data, new Date(2026, 11, 5, 9, 40), n.DEFAULTS, {}, always),
        tooSoon: keys(n.collectAlerts(data, new Date(2026, 11, 5, 9, 30), n.DEFAULTS, {}, always)),
        repeating: n.collectAlerts({ tasks: [{ id: "t9", title: "Gym", dueDate: "2026-12-05", dueTime: "09:00", recurrence: { mode: "fixed" } }] },
          new Date(2026, 11, 5, 9, 35), n.DEFAULTS, {}, always),
        events: n.collectAlerts({ events: [
          { id: "e1", title: "Dentist", time: "09:00", endTime: "10:00" },
          { id: "e2", title: "Standup", time: "09:00", endTime: "10:00", done: true },
          { id: "e3", title: "Holiday", time: "", endTime: "" }
        ] }, new Date(2026, 11, 5, 10, 35), n.DEFAULTS, {}, always),
        night: n.collectAlerts({ tasks: [
          { id: "a", title: "Pay rent", dueDate: "2026-12-05" },
          { id: "b", title: "Old one", dueDate: "2026-12-03" },
          { id: "c", title: "Gym", dueDate: "2026-12-05", recurrence: { mode: "fixed" } },
          { id: "d", title: "Next week", dueDate: "2026-12-09" }
        ] }, new Date(2026, 11, 5, 21, 10), n.DEFAULTS, {}, always)
      };
    });
    check(result.defaults === "reminder:r1:2026-12-05,task:t1:2026-12-05", `on-time reminder and due task fire, late and done ones don't (${result.defaults})`);
    check(result.all.includes("morning:2026-12-05") && !result.all.includes("evening"), "morning summary fires at 9 AM when on");
    check(result.sent === "task:t1:2026-12-05", "an alert is not shown twice");
    check(result.evening === "evening:2026-12-05", "evening nudge fires at 8:30 PM for an open habit");
    const followUp = result.followUp.map(function (a) { return `${a.key}/${a.actions.map(function (b) { return b.action; })}`; }).join(",");
    check(followUp === "followup:t1:2026-12-05/done,tomorrow", `35 min after due: "Done?" with Done and Tomorrow (${followUp})`);
    check(result.tooSoon === "", "no follow-up before 30 minutes");
    check(result.repeating.length === 1 && result.repeating[0].actions.length === 1, "a repeating task's follow-up only offers Done");

    const events = result.events.map(function (a) { return `${a.key}/${a.eventId}/${a.date}/${a.actions.length}`; }).join(",");
    check(events === "eventdone:e1:2026-12-05/e1/2026-12-05/1", `35 min after an event ends: "Done?" with Done only, not for done or all-day events (${events})`);

    const night = result.night.map(function (a) { return `${a.key}|${a.title}|${a.body}|${a.allOpen}`; }).join(",");
    check(night === "opentasks:2026-12-05|2 tasks still open|Pay rent, Old one|true", `9 PM nudge lists open one-off tasks (${night})`);

    // Task reminders (NEXT-32): 9 AM, 3 PM, 8 PM by default; no-date tasks only at 9 AM and 3 PM; grouped.
    const nudges = await page.evaluate(function () {
      const n = window.CorelinkNotifications;
      const always = function () { return true; };
      const tasks = [
        { id: "a", title: "Pay rent", dueDate: "2026-12-05" },
        { id: "b", title: "Old one", dueDate: "2026-12-03" },
        { id: "c", title: "Someday", dueDate: null },
        { id: "d", title: "Timed", dueDate: "2026-12-05", dueTime: "11:00" },
        { id: "e", title: "Next week", dueDate: "2026-12-09" },
        { id: "f", title: "Finished", dueDate: "2026-12-05", completedAt: "2026-12-04T10:00:00" }
      ];
      const at = function (h, m, settings, list) {
        return n.collectAlerts({ tasks: list || tasks }, new Date(2026, 11, 5, h, m), Object.assign({}, n.DEFAULTS, settings), {}, always)
          .filter(function (a) { return a.key.startsWith("nudge"); })
          .map(function (a) { return `${a.key}|${a.title}|${a.body}|${a.todo || a.taskId}`; }).join(",");
      };
      return {
        slots: n.nudgeSlots("08:00").join(",") + "/" + n.nudgeSlots(undefined).join(",") + "/" + n.nudgeSlots("06:30").join(","),
        morning: at(9, 3), afternoon: at(15, 0), evening: at(20, 10), between: at(12, 0),
        off: at(9, 3, { taskNudges: false }), early: at(7, 35, { wakeTime: "06:30" }),
        single: at(20, 0, {}, [tasks[0], tasks[2]]), none: at(9, 0, {}, [tasks[3], tasks[4], tasks[5]])
      };
    });
    check(nudges.slots === "540,900,1200/540,900,1200/450,810,1110", `reminder times follow the wake-up time (${nudges.slots})`);
    check(nudges.morning === "nudge:0:2026-12-05|3 tasks to do|Pay rent, Old one, Someday|true", `9 AM groups due, late and no-date tasks (${nudges.morning})`);
    check(nudges.afternoon.startsWith("nudge:1:2026-12-05|3 tasks"), `3 PM reminder (${nudges.afternoon})`);
    check(nudges.evening === "nudge:2:2026-12-05|2 tasks to do|Pay rent, Old one|true", `8 PM skips no-date tasks (${nudges.evening})`);
    check(nudges.between === "" && nudges.off === "" && nudges.none === "", "nothing between times, when switched off, or for timed, future and done tasks");
    check(nudges.early.startsWith("nudge:0:"), "wake-up 6:30 moves the first reminder to 7:30");
    check(nudges.single === "nudge:2:2026-12-05|Pay rent|Due today|a", `one task: its own title, tap opens it (${nudges.single})`);

    // A plain tap opens the task, or the To-do list for a grouped reminder.
    const openId = await page.evaluate(async function () {
      return (await window.CorelinkTasks.createTask({ title: "Tap me", dueDate: window.CorelinkState.localDateKey(new Date()) })).id;
    });
    await page.goto(`${url}?task=${openId}&do=open`);
    await waitReady(page);
    await page.waitForFunction(function () { return document.getElementById("detail-task-title") && document.getElementById("detail-task-title").value === "Tap me"; });
    check(true, "tapping a task reminder opens the task");
    await page.goto(`${url}?open=todo&do=open`);
    await waitReady(page);
    await page.waitForFunction(function () { const d = document.querySelector('[data-detail-page="todo"]'); return d && !d.hidden && d.closest("dialog").open; });
    check(true, "tapping a grouped reminder opens the To-do list");

    // A "Done" / "Tomorrow" button arrives as ?task=ID&do=ACTION when Corelink was closed.
    const ids = await page.evaluate(async function () {
      const a = await window.CorelinkTasks.createTask({ title: "Send invoice", dueDate: window.CorelinkState.localDateKey(new Date()) });
      const b = await window.CorelinkTasks.createTask({ title: "Water plants", dueDate: window.CorelinkState.localDateKey(new Date()) });
      return [a.id, b.id];
    });
    await page.goto(`${url}?task=${ids[0]}&do=done`);
    await waitReady(page);
    await page.waitForFunction(function () { return document.getElementById("undo-bar") && !document.getElementById("undo-bar").hidden; });
    check(await page.evaluate(function (id) { return window.CorelinkTasks.getHistory().some(function (t) { return t.id === id; }); }, ids[0]), "Done button ticks the task");
    check(await page.evaluate(function () { return window.location.search === ""; }), "the address is cleaned after the action");
    await page.goto(`${url}?task=${ids[1]}&do=tomorrow`);
    await waitReady(page);
    await page.waitForFunction(function (id) {
      const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
      const task = window.CorelinkState.getRecords("tasks").find(function (t) { return t.id === id; });
      return task && task.dueDate === window.CorelinkState.localDateKey(tomorrow);
    }, ids[1]);
    check(true, "Tomorrow button moves the task to tomorrow");
    const late = await page.evaluate(async function () {
      const a = await window.CorelinkTasks.createTask({ title: "Left open", dueDate: window.CorelinkState.localDateKey(new Date()) });
      return a.id;
    });
    await page.goto(`${url}?open=all&do=tomorrow`);
    await waitReady(page);
    await page.waitForFunction(function (id) {
      const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
      const task = window.CorelinkState.getRecords("tasks").find(function (t) { return t.id === id; });
      return task && task.dueDate === window.CorelinkState.localDateKey(tomorrow);
    }, late);
    check(true, "Move to tomorrow on the 9 PM nudge moves open tasks");
    await page.goto(`${url}?event=e7&date=2026-12-05&do=done`);
    await waitReady(page);
    await page.waitForFunction(function () { return window.CorelinkEventMarks.getMark("e7", "2026-12-05") === "done"; });
    check(await page.evaluate(function () { return window.location.search === ""; }), "Done button on an event marks it done");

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
