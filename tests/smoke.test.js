// Dev-only smoke test for FIX-06: keyboard use, safe text, reload and no page scroll
// at laptop, tablet and phone sizes. Run from the repo root: node tests/smoke.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const SIZES = [
  { name: "laptop", width: 1280, height: 800 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "phone", width: 390, height: 844 },
  { name: "phone sideways", width: 844, height: 390 }
];
const TRICKY = '<img src=x onerror="window.__hacked=1">Buy milk';

// Press Tab until the element matching the selector has focus.
async function tabTo(page, selector) {
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(function (s) { return document.activeElement.matches(s); }, selector)) return true;
  }
  return false;
}

function focused(page, selector) {
  return page.evaluate(function (s) { return document.activeElement.matches(s); }, selector);
}

function hasVisibleFocus(page) {
  return page.evaluate(function () {
    const el = document.activeElement;
    const look = function () { const s = getComputedStyle(el); return s.outlineStyle + s.outlineWidth + s.boxShadow; };
    const withFocus = look();
    el.blur();
    const without = look();
    el.focus();
    return withFocus !== without;
  });
}

function pageScrolls(page) {
  return page.evaluate(function () {
    const root = document.documentElement;
    return root.scrollHeight > window.innerHeight + 1 || root.scrollWidth > window.innerWidth + 1;
  });
}

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const size of SIZES) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
      const page = await context.newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      const at = size.name;

      const cards = await page.locator("[data-card]").evaluateAll(function (els) { return els.map(function (e) { return e.dataset.card; }); });
      check(cards.join() === "today,todo,habits,week", `${at}: exactly the four cards`);

      // Add a task with the keyboard only.
      check(await tabTo(page, '[data-card="todo"] [data-create-dialog="task"]'), `${at}: Tab reaches To-do's Add button`);
      check(await hasVisibleFocus(page), `${at}: focused button shows a focus ring`);
      await page.keyboard.press("Enter");
      await page.waitForFunction(function () { return document.getElementById("create-dialog").open; });
      check(await focused(page, "#task-title"), `${at}: Add popup puts the cursor in the title`);
      await page.keyboard.type(TRICKY);
      await page.keyboard.press("Enter");
      await page.waitForFunction(function () { return window.CorelinkState.getRecords("tasks").length === 1; });
      await page.keyboard.press("Escape");
      await page.waitForFunction(function () { return !document.getElementById("create-dialog").open; });
      check(await focused(page, '[data-card="todo"] [data-create-dialog="task"]'), `${at}: Escape closes the popup and focus goes back`);

      // User text shows as text, never as HTML.
      const preview = await page.locator("#todo-preview").evaluate(function (el) {
        return { text: el.textContent, images: el.querySelectorAll("img").length };
      });
      check(preview.text.includes("<img") && preview.images === 0, `${at}: task title shows as plain text`);
      check(await page.evaluate(function () { return window.__hacked === undefined; }), `${at}: typed HTML does not run`);

      // Open a card's popup with the keyboard and close it again.
      await page.locator('[data-card="habits"] [data-create-dialog="habit"]').focus();
      check(await tabTo(page, '[data-card="week"] .card-heading-button'), `${at}: Tab reaches the Week ahead card`);
      await page.keyboard.press("Enter");
      await page.waitForFunction(function () { return document.getElementById("quadrant-dialog").open; });
      await page.keyboard.press("Escape");
      await page.waitForFunction(function () { return !document.getElementById("quadrant-dialog").open; });
      check(await focused(page, '[data-card="week"] .card-heading-button'), `${at}: card popup closes with Escape, focus goes back`);

      // Data survives a reload, and the page never scrolls.
      await page.evaluate(async function () {
        await window.CorelinkHabits.createHabit({ name: "Stretch" });
        await window.CorelinkNotes.createNote({ title: "Plan", content: "<script>window.__hacked=2</script>**bold**" });
      });
      await page.reload();
      await waitReady(page);
      const kept = await page.evaluate(function () {
        // Opening-streak days (NEXT-35) live in notes too; count only real items.
        return ["tasks", "habits", "notes"].map(function (k) { return window.CorelinkState.getRecords(k).filter(function (r) { return r.kind !== "opened"; }).length; }).join();
      });
      check(kept === "1,1,1", `${at}: task, habit and note survive a reload`);
      check(await page.evaluate(function () { return window.__hacked === undefined; }), `${at}: note markup does not run`);
      check(!(await pageScrolls(page)), `${at}: page does not scroll`);
      await page.mouse.wheel(0, 600);
      check(await page.evaluate(function () { return window.scrollY === 0 && document.body.scrollTop === 0; }), `${at}: the wheel does not move the page`);

      // FIX-11: the Add popup opens in the middle of the screen.
      await page.locator('[data-card="todo"] [data-create-dialog="task"]').click();
      await page.waitForFunction(function () { return document.getElementById("create-dialog").open; });
      await page.waitForTimeout(250);
      const gap = await page.evaluate(function () {
        const box = document.getElementById("create-dialog").getBoundingClientRect();
        return Math.abs(box.top - (window.innerHeight - box.bottom));
      });
      check(gap <= 2, `${at}: Add popup is centred`);
      await page.keyboard.press("Escape");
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
