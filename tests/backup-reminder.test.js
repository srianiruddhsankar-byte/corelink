// Dev-only test for FIX-04: the Export button reminds you after 7 days without a backup.
// Run from the repo root: node tests/backup-reminder.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const DAY = 24 * 60 * 60 * 1000;
const SIZES = [
  { name: "laptop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844 }
];

async function openWithLastExport(browser, url, size, lastExport, errors) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, acceptDownloads: true });
  if (lastExport !== null) {
    await context.addInitScript(function (value) {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("corelink.lastExportAt", String(value));
        sessionStorage.setItem("seeded", "1");
      }
    }, lastExport);
  }
  const page = await context.newPage();
  watchErrors(page, errors);
  await page.goto(url);
  await waitReady(page);
  return page;
}

function isDue(page) {
  return page.$eval("#backup-export", function (button) { return button.classList.contains("is-due"); });
}

function pageScrolls(page) {
  return page.evaluate(function () {
    const el = document.scrollingElement;
    return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
  });
}

(async function () {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const size of SIZES) {
      const fresh = await openWithLastExport(browser, url, size, null, errors);
      check(!(await isDue(fresh)), `${size.name}: a brand-new browser is not reminded`);
      check(await fresh.evaluate(function () { return Number(localStorage.getItem("corelink.lastExportAt")) > 0; }),
        `${size.name}: first visit starts the 7-day count`);
      await fresh.context().close();

      const recent = await openWithLastExport(browser, url, size, Date.now() - 6 * DAY, errors);
      check(!(await isDue(recent)), `${size.name}: no reminder 6 days after an export`);
      await recent.context().close();

      const old = await openWithLastExport(browser, url, size, Date.now() - 8 * DAY, errors);
      check(await isDue(old), `${size.name}: reminder shows 8 days after an export`);
      check(!(await old.$eval("#backup-due-hint", function (el) { return el.hidden; })), `${size.name}: screen readers hear why`);
      check(!(await pageScrolls(old)), `${size.name}: reminder keeps the page scroll-free`);
      if (size.name === "laptop") await old.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/due-laptop.png` : "/dev/null" }).catch(function () {});
      check(await old.$eval("#account-button", function (b) { return b.classList.contains("is-due"); }), `${size.name}: profile circle shows the reminder dot`);
      await old.click("#account-button");
      const download = old.waitForEvent("download");
      await old.click("#backup-export");
      await download;
      check(!(await isDue(old)), `${size.name}: exporting clears the reminder`);
      check(!(await old.$eval("#account-button", function (b) { return b.classList.contains("is-due"); })), `${size.name}: profile dot clears too`);
      await old.reload();
      await waitReady(old);
      check(!(await isDue(old)), `${size.name}: reminder stays cleared after reload`);
      await old.context().close();
    }
    check(errors.length === 0, `no console errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch(function (error) {
  console.error(error.message);
  process.exitCode = 1;
});
