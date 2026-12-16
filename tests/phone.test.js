// Dev-only check for FIX-19 (P-019): on a narrow Android phone (360px) the header stays on one row,
// and the Profile switches don't run past the popup. Run from the repo root: node tests/phone.test.js  (needs Playwright)
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const width of [360, 412]) {
      const page = await browser.newPage({ viewport: { width, height: 780 } });
      watchErrors(page, errors);
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await waitReady(page);
      const oneRow = await page.evaluate(function () {
        const top = function (selector) { return Math.round(document.querySelector(selector).getBoundingClientRect().top); };
        return Math.abs(top("#account-button") - top("#day-picker-open")) < 20;
      });
      check(oneRow, `${width}px: profile button sits on the header row`);
      await page.click("#account-button");
      await page.waitForTimeout(300);
      const clipped = await page.$$eval("#notify-panel label", function (labels) {
        return labels.filter(function (label) { return label.scrollWidth > label.clientWidth + 1; }).map(function (label) { return label.textContent.trim(); });
      });
      check(clipped.length === 0, `${width}px: no switch label is cut off${clipped.length ? ` (${clipped.join(", ")})` : ""}`);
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
  process.exit(1);
});
