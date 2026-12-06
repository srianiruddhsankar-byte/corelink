// Dev-only check for NEXT-19 (tap the date to pick a day): past days show what
// was done, future days show what is planned and the load up to then.
// Run from the repo root: node tests/day-view.test.js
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
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const page = await (await browser.newContext({ viewport })).newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      await page.evaluate(async function (days) {
        const done = await window.CorelinkTasks.createTask({ title: "Filed taxes", dueDate: days.yesterday });
        const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1); yesterday.setHours(12, 0, 0, 0);
        await window.CorelinkTasks.completeTask(done.id, yesterday.toISOString());
        await window.CorelinkTasks.createTask({ title: "Pay rent", dueDate: days.today });
        await window.CorelinkTasks.createTask({ title: "Book flights", dueDate: days.d3, dueTime: "09:00" });
        await window.CorelinkTasks.createTask({ title: "<b>Pack</b>", dueDate: days.d3 });
        await window.CorelinkState.createReminder({ title: "Dentist", dueDate: days.d3, dueTime: "15:00" });
      }, { yesterday: dateKey(-1), today: dateKey(0), d3: dateKey(3) });
      await page.reload();
      await waitReady(page);

      await page.click("#day-picker-open");
      await page.locator("#day-dialog").waitFor({ state: "visible" });
      check((await page.getAttribute(`[data-day="${dateKey(0)}"]`, "aria-pressed")) === "true", `${size}: opens on today`);
      check((await page.textContent("#day-panel")).includes("Pay rent"), `${size}: today shows what's planned`);

      await page.evaluate(function (key) { document.querySelector(`[data-day="${key}"]`) || document.getElementById("day-next").click(); }, dateKey(3));
      await page.click(`[data-day="${dateKey(3)}"]`);
      const future = await page.textContent("#day-panel");
      check(future.includes("Book flights") && future.includes("<b>Pack</b>") && future.includes("Dentist"), `${size}: a future day lists its tasks and reminders as text`);
      check(!future.includes("Pay rent") && /From today to then: 3 tasks due/.test(future), `${size}: earlier tasks count as done, with the load up to then`);
      check(await page.locator(`[data-day="${dateKey(3)}"].has-items`).count() === 1, `${size}: busy days get a dot`);

      await page.evaluate(function (key) { if (!document.querySelector(`[data-day="${key}"]`)) document.getElementById("day-prev").click(); }, dateKey(-1));
      await page.click(`[data-day="${dateKey(-1)}"]`);
      const past = await page.textContent("#day-panel");
      check(past.includes("Done") && past.includes("Filed taxes"), `${size}: a past day shows what was done`);

      const fits = await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight; });
      check(fits, `${size}: page does not scroll`);
      await page.keyboard.press("Escape");
      check(await page.waitForSelector("#day-dialog", { state: "hidden", timeout: 1000 }).then(function () { return true; }, function () { return false; }), `${size}: Escape closes it`);
    }
    check(errors.length === 0, `no console errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) { console.error(error); process.exit(1); });
