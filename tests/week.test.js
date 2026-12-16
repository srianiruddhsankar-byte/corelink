// Dev-only check for NEXT-12 (Week ahead tile): the next 7 days from tomorrow, grouped by day.
// Run from the repo root: node tests/week.test.js  (needs Playwright installed)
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
        await window.CorelinkTasks.createTask({ title: "Call bank", dueDate: days.today });
        await window.CorelinkTasks.createTask({ title: "Pay rent", dueDate: days.tomorrow, dueTime: "09:00" });
        await window.CorelinkTasks.createTask({ title: "Book flights", dueDate: days.d3 });
        await window.CorelinkTasks.createTask({ title: "Far away", dueDate: days.d8 });
        await window.CorelinkTasks.createTask({ title: "Someday idea" });
        await window.CorelinkState.createReminder({ title: "Dentist", dueDate: days.d3, dueTime: "15:00" });
        await window.CorelinkNotes.createNote({ title: "Old note", content: "kept" });
      }, { today: dateKey(0), tomorrow: dateKey(1), d3: dateKey(3), d8: dateKey(8) });
      await page.reload();
      await waitReady(page);

      const card = await page.locator("#week-preview").textContent();
      check(card.includes("Pay rent") && card.includes("Book flights") && card.includes("Dentist"), `${size}: card shows tasks and reminders of the next 7 days`);
      check(!card.includes("Call bank") && !card.includes("Far away") && !card.includes("Someday idea"), `${size}: card leaves out today, later than 7 days and undated`);
      check(await page.locator("#week-preview > .week-col").count() === 7, `${size}: card shows all 7 days as a week`);
      check(card.indexOf("Tmrw") < card.indexOf("Pay rent") && card.indexOf("Pay rent") < card.indexOf("Book flights"), `${size}: days in order, each with its things`);
      check(await page.evaluate(function () { return window.CorelinkState.getRecords("notes").filter(function (n) { return n.kind !== "opened"; }).length === 1 && !document.querySelector("[data-card='notes']"); }), `${size}: old notes kept in storage, no Notes card`);

      // Tapping a day opens that day's plan alone.
      await page.locator("#week-preview .week-col").nth(0).click();
      await page.locator("[data-detail-page='week']").waitFor({ state: "visible" });
      check(await page.locator("[data-detail-page='week'] .week-day").count() === 1
        && (await page.textContent("#week-list")).includes("Pay rent"), `${size}: a tapped day opens alone`);
      await page.click("[data-detail-page='week'] [data-quadrant-close]");
      await page.click("[data-card='week'] [data-open-quadrant='week']");
      const popup = page.locator("[data-detail-page='week']");
      await popup.waitFor({ state: "visible" });
      check(await popup.locator(".week-day").count() === 7, `${size}: popup lists all 7 days`);
      // Month ahead: 31 days, only days with something on them; opens on Week again.
      await popup.locator("[data-week-range='31']").click();
      check(await page.textContent("#detail-week-heading") === "Month ahead", `${size}: switch shows Month ahead`);
      const monthText = await popup.locator("#week-list").textContent();
      check(monthText.includes("Far away") && !monthText.includes("Free day."), `${size}: month lists later tasks and skips empty days`);
      await popup.locator("[data-week-range='7']").click();
      check(await popup.locator(".week-day").count() === 7, `${size}: switch back to Week`);
      if (shots) await page.screenshot({ path: `${shots}/week-${viewport.width}.png` });

      // "+ Add" on a day creates a task due that day.
      await popup.locator(`[data-week-add='${dateKey(2)}']`).click();
      await page.fill("#task-title", "Pick up parcel");
      await page.press("#task-title", "Enter");
      await page.waitForFunction(function () { return !document.getElementById("create-dialog").open; });
      const added = await page.evaluate(function () {
        const task = window.CorelinkState.getRecords("tasks").find(function (t) { return t.title === "Pick up parcel"; });
        return task && task.dueDate;
      });
      check(added === dateKey(2), `${size}: + Add for a day sets that due date`);
      check((await popup.locator(".week-day").nth(1).textContent()).includes("Pick up parcel"), `${size}: new task shows under its day`);

      // An item opens its usual popup.
      await popup.locator(".week-item", { hasText: "Book flights" }).click();
      await page.waitForFunction(function () { return document.getElementById("detail-dialog").open; });
      check(await page.inputValue("#detail-task-title") === "Book flights", `${size}: task opens its To-do popup`);
      await page.close();
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
