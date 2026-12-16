// Dev-only unit checks for FIX-06: task recurrence and habit streaks.
// Runs the real app code in a browser with a fixed date. Run from the repo root: node tests/logic.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  try {
    // A non-UTC zone so local-date bugs would show. Today is Wednesday 2026-12-02.
    const context = await browser.newContext({ timezoneId: "Asia/Kolkata" });
    const page = await context.newPage();
    watchErrors(page, errors);
    await page.clock.setFixedTime(new Date("2026-12-02T09:00:00+05:30"));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await waitReady(page);

    const r = await page.evaluate(async function () {
      const T = window.CorelinkTasks;
      const due = async function (input) { return (await T.createTask(input)).dueDate; };
      const out = {};
      out.daily = await due({ title: "a", dueDate: "2026-12-02", recurrence: { type: "daily" } });
      // Mon/Wed/Fri starting on a Thursday moves to Friday.
      out.weekdays = await due({ title: "b", dueDate: "2026-12-03", recurrence: { type: "weekdays", weekdays: [1, 3, 5] } });
      out.interval = await due({ title: "c", dueDate: "2026-12-05", recurrence: { type: "interval", intervalDays: 3 } });

      // After-completion mode: next date counts from the day it was done.
      const every3 = await T.createTask({ title: "d", dueDate: "2026-12-02", recurrence: { type: "interval", intervalDays: 3, mode: "completion" } });
      out.completion3 = (await T.completeTask(every3.id, "2026-12-02T10:00:00+05:30")).task.dueDate;
      const monday = await T.createTask({ title: "e", dueDate: "2026-12-02", recurrence: { type: "weekdays", weekdays: [1], mode: "completion" } });
      out.completionMon = (await T.completeTask(monday.id, "2026-12-02T10:00:00+05:30")).task.dueDate;

      // A missed fixed daily task jumps to today instead of piling up.
      const missed = await T.createTask({ title: "f", dueDate: "2026-11-25", recurrence: { type: "daily" } });
      await T.refreshFixedOccurrences();
      out.missed = T.getTask(missed.id).dueDate;
      out.missedCount = window.CorelinkState.getRecords("tasks").filter(function (t) { return t.title === "f"; }).length;

      // A one-off task goes to History when done.
      const once = await T.createTask({ title: "g" });
      out.oneOff = (await T.completeTask(once.id)).type;
      // FIX-23 (P-023): a blank priority saves as Normal instead of failing.
      out.blank = (await T.createTask({ title: "f", priority: "  " })).priority;
      return out;
    });
    check(r.blank === "Normal", "a blank priority saves as Normal");
    check(r.daily === "2026-12-02", "daily task is due today");
    check(r.weekdays === "2026-12-04", "Mon/Wed/Fri task set on a Thursday moves to Friday");
    check(r.interval === "2026-12-05", "every-3-days task keeps its start date");
    check(r.completion3 === "2026-12-05", "after-completion every 3 days: next is 3 days after it was done");
    check(r.completionMon === "2026-12-07", "after-completion Mondays: next is the following Monday");
    check(r.missed === "2026-12-02" && r.missedCount === 1, "missed daily task moves to today with no backlog");
    check(r.oneOff === "history", "one-off task goes to History when done");

    const s = await page.evaluate(async function () {
      const H = window.CorelinkHabits;
      const make = async function (schedule, start, dates) {
        const habit = await H.createHabit({ name: start + JSON.stringify(schedule), schedule, startDate: start });
        for (const date of dates) await H.completeHabit(habit.id, date);
        return H.getStreaks(habit.id);
      };
      return {
        gap: await make({ type: "daily" }, "2026-11-25",
          ["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-30", "2026-12-01", "2026-12-02"]),
        notYetToday: await make({ type: "daily" }, "2026-11-25", ["2026-11-30", "2026-12-01"]),
        weekdays: await make({ type: "weekdays", weekdays: [1, 3, 5] }, "2026-11-23", ["2026-11-27", "2026-11-30", "2026-12-02"]),
        broken: await make({ type: "daily" }, "2026-11-25", ["2026-11-29", "2026-11-30"]),
        future: await H.completeHabit((await H.createHabit({ name: "z" })).id, "2026-12-03").then(function () { return "allowed"; }, function () { return "refused"; })
      };
    });
    check(s.gap.current === 3 && s.gap.best === 4, "a missed day ends the streak; best streak remembers the longer run");
    check(s.notYetToday.current === 2, "not ticking today yet does not break the streak");
    check(s.weekdays.current === 3, "days off the schedule do not break a Mon/Wed/Fri streak");
    check(s.broken.current === 0 && s.broken.best === 2, "missing yesterday and today resets the current streak");
    check(s.future === "refused", "a future day cannot be ticked");

    await context.close();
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
