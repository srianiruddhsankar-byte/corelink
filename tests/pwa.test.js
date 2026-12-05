// Dev-only check for NEXT-06a (install to home screen): manifest, icons, service worker, offline start.
// Run from the repo root: node tests/pwa.test.js  (needs Playwright installed)
"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const ROOT = path.resolve(__dirname, "..");

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  check(manifest.display === "standalone" && manifest.start_url === "/", "manifest opens as a standalone app");
  check(manifest.icons.some(function (icon) { return icon.sizes === "512x512"; }), "manifest has a 512px icon");
  manifest.icons.forEach(function (icon) {
    check(fs.existsSync(path.join(ROOT, icon.src)), `icon file exists: ${icon.src}`);
  });

  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    watchErrors(page, errors);
    await page.goto(url);
    await waitReady(page);
    check(await page.locator('link[rel="manifest"]').count() === 1, "page links the manifest");
    check(await page.isHidden("#install-panel"), "no install section when the browser has not offered install");
    await page.evaluate(function () {
      const event = new Event("beforeinstallprompt");
      event.prompt = function () { window.__installAsked = true; return Promise.resolve(); };
      event.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(event);
    });
    await page.click("#account-button");
    await page.click("#install-app");
    check(await page.evaluate(function () { return window.__installAsked === true; }), "Install button opens the browser's install prompt");
    check(await page.isHidden("#install-app"), "Install button hides after use");
    await page.keyboard.press("Escape");
    await page.evaluate(function () { return navigator.serviceWorker.ready; });
    await page.reload();
    await waitReady(page);
    check(await page.evaluate(function () { return Boolean(navigator.serviceWorker.controller); }), "service worker controls the page");

    await page.evaluate(function () { return window.CorelinkTasks.createTask({ title: "Offline check" }); });
    await context.setOffline(true);
    await page.reload();
    await waitReady(page);
    check(await page.getByText("Offline check").count() > 0, "app opens offline with saved data");
    await context.setOffline(false);
    const offlineNoise = /ERR_INTERNET_DISCONNECTED|Failed to fetch/;
    check(errors.filter(function (e) { return !offlineNoise.test(e); }).length === 0, `no console errors (${errors.join(" | ")})`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) { console.error(error); process.exit(1); });
