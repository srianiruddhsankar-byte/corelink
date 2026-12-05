// Dev-only check for the Habits popup (NEXT-09): compact rows, 7-day dots, tick from the popup,
// five-week calendar and history summary in the habit popup, no page scroll.
// Run from the repo root: node tests/habits.test.js  (needs Playwright installed)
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
      const page = await (await browser.newContext({ viewport })).newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      await page.evaluate(async function () {
        const key = window.CorelinkState.localDateKey;
        const start = new Date();
        start.setDate(start.getDate() - 10);
        for (const name of ["Stretch", "Read", "Meditate", "Walk", "Journal", "<b>Bold</b>"]) {
          await window.CorelinkHabits.createHabit({ name, schedule: { type: "daily" }, startDate: key(start) });
        }
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        await window.CorelinkHabits.completeHabit(window.CorelinkHabits.getHabits()[0].id, key(yesterday));
      });
      await page.reload();
      await waitReady(page);

      await page.click('#habits-heading [data-open-quadrant="habits"]');
      const rows = page.locator("#habit-list .habit-row");
      await rows.first().waitFor();
      check(await rows.count() === 6, `${size}: popup lists every habit as a row`);
      check(await rows.first().locator(".habit-dots__dot").count() === 7, `${size}: each row has 7 day dots`);
      check(await rows.first().locator(".habit-dots__dot--completed").count() === 1, `${size}: yesterday's tick shows as a filled dot`);
      check(await page.locator("#habit-list b").count() === 0, `${size}: habit names show as text`);
      check(await page.evaluate(function () {
        const list = document.getElementById("habit-list").closest(".detail-page__content") || document.getElementById("habit-list");
        return list.scrollHeight <= list.clientHeight + 1;
      }), `${size}: six habits fit without scrolling`);

      await rows.nth(1).locator("input[data-habit-complete]").check();
      await page.waitForFunction(function () { return document.querySelectorAll("#habit-list .habit-row--done").length === 1; });
      check(await page.evaluate(function () {
        return window.CorelinkHabits.getDayStatus(window.CorelinkHabits.getHabits()[1].id).completed;
      }), `${size}: ticking in the popup completes today`);

      await rows.first().locator("[data-habit-open]").click();
      await page.locator("#habit-detail-view").waitFor();
      const boxes = page.locator("#habit-detail-calendar .habit-cal__box");
      check(await boxes.count() === 7, `${size}: habit popup opens on this week`);
      await page.click('[data-habit-cal-view="month"]');
      check(await boxes.count() >= 28, `${size}: Month view shows the whole month`);
      await page.click('[data-habit-cal-step="-1"]');
      check(await page.locator(".habit-cal__nav [data-habit-cal-step='1']").isEnabled(), `${size}: can page back a month and forward again`);
      await page.click('[data-habit-cal-view="year"]');
      check(await boxes.count() === 371, `${size}: Year view shows 53 weeks`);
      check(await page.locator("#habit-detail-calendar .habit-cal__box--completed").count() === 1, `${size}: done days are filled in`);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/year-${viewport.width}.png` });
      await page.click('[data-habit-cal-view="week"]');
      check(/Done 1 time in all/.test(await page.textContent("#habit-detail-history")), `${size}: history summary is shown`);
      check(await page.evaluate(function () {
        return document.scrollingElement.scrollHeight <= window.innerHeight + 1;
      }), `${size}: page does not scroll`);
      await page.close();
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) { console.error(error.message); process.exitCode = 1; });
