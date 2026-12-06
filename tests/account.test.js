// Dev-only test for NEXT-05b: sign-in popup with Supabase mocked (no network).
// Run from the repo root: node tests/account.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const SUPABASE = "https://uxtljbnljoelsvhusivo.supabase.co";
const USER = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "ani@example.com" };

function fakeJwt() {
  const part = function (value) { return Buffer.from(JSON.stringify(value)).toString("base64url"); };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: USER.id, email: USER.email, role: "authenticated", aud: "authenticated", exp })}.sig`;
}

async function mockSupabase(context, calls) {
  await context.route(`${SUPABASE}/**`, function (route) {
    const url = new URL(route.request().url());
    calls.push({ path: url.pathname, search: url.search, body: route.request().postData() });
    if (url.pathname === "/auth/v1/otp") return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    if (url.pathname === "/auth/v1/user") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(USER) });
    if (url.pathname === "/rest/v1/rpc/delete_my_account") return route.fulfill({ status: 204, body: "" });
    if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, body: "" });
    if (url.pathname === "/auth/v1/authorize") return route.fulfill({ status: 200, contentType: "text/html", body: "<p>google</p>" });
    return route.abort();
  });
}

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const size of [{ name: "laptop", width: 1280, height: 800 }, { name: "phone", width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
      const calls = [];
      await mockSupabase(context, calls);
      const page = await context.newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      check(!(await page.$eval("#account-button", function (b) { return b.classList.contains("is-signed-in"); })), `${size.name}: profile circle shows signed out`);
      check(!(await page.isVisible("#backup-export")) && !(await page.isVisible("#backup-import")), `${size.name}: Import/Export are not in the header`);
      check(!(await page.evaluate(function () {
        const el = document.scrollingElement;
        return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
      })), `${size.name}: page still does not scroll`);

      await page.click("#account-button");
      check(await page.isVisible("#account-dialog"), `${size.name}: profile circle opens the popup`);
      check(await page.isVisible("#backup-export") && await page.isVisible("#backup-import"), `${size.name}: popup holds Import and Export`);
      check(await page.evaluate(function () { return document.activeElement.id; }) === "account-google", `${size.name}: focus starts on Google`);

      await page.fill("#account-email", "ani@example.com");
      await page.click("#account-email-submit");
      await page.waitForSelector("#account-status:not([hidden])");
      const otp = calls.find(function (call) { return call.path === "/auth/v1/otp"; });
      check(otp && JSON.parse(otp.body).email === "ani@example.com", `${size.name}: email link requested for the typed address`);
      check(/Check your email/.test(await page.textContent("#account-status")), `${size.name}: tells you to check email`);

      await page.keyboard.press("Escape");
      check(await page.waitForSelector("#account-dialog", { state: "hidden", timeout: 1000 }).then(function () { return true; }, function () { return false; }), `${size.name}: Escape closes the popup`);
      await context.close();
    }

    // Google sign-in sends you to Supabase's Google flow and back to this page.
    const context = await browser.newContext({ acceptDownloads: true });
    const calls = [];
    await mockSupabase(context, calls);
    let page = await context.newPage();
    watchErrors(page, errors);
    await page.goto(url);
    await waitReady(page);
    await page.click("#account-button");
    await Promise.all([page.waitForURL(/\/auth\/v1\/authorize/), page.click("#account-google")]);
    const authorize = new URL(page.url());
    check(authorize.searchParams.get("provider") === "google", "Google button starts Google sign-in");
    check(authorize.searchParams.get("redirect_to") === url, "Google returns to this page");

    // Coming back from the email link signs you in.
    await page.goto(`${url}#access_token=${fakeJwt()}&refresh_token=r1&expires_in=3600&expires_at=${Math.floor(Date.now() / 1000) + 3600}&token_type=bearer&type=magiclink`);
    await waitReady(page);
    await page.waitForFunction(function () { return document.querySelector("#account-button .profile-button__initial").textContent.length === 1; });
    check(true, "returning from the email link signs you in");
    await page.click("#account-button");
    check(await page.textContent("#account-user") === USER.email, "popup shows the signed-in email as text");
    check(!(await page.$("#jarvis-connect")), "no Jarvis button: the Jarvis key is made in Supabase");
    await page.click("#account-sign-out");
    await page.waitForFunction(function () { return !document.getElementById("account-button").classList.contains("is-signed-in"); });
    await page.waitForFunction(function () { return /stays on this device/.test(document.getElementById("account-status").textContent); });
    check(true, "sign out keeps local data and says so");

    // Delete account (I-009): asks first, downloads a backup, then removes the account.
    await page.goto("about:blank");
    await page.goto(`${url}#access_token=${fakeJwt()}&refresh_token=r2&expires_in=3600&expires_at=${Math.floor(Date.now() / 1000) + 3600}&token_type=bearer&type=magiclink`);
    await waitReady(page);
    await page.waitForFunction(function () { return document.getElementById("account-button").classList.contains("is-signed-in"); });
    await page.click("#account-button");
    await page.click("#account-delete");
    await page.click("#confirm-dialog-cancel");
    check(!calls.some(function (call) { return call.path === "/rest/v1/rpc/delete_my_account"; }), "Cancel deletes nothing");
    await page.click("#account-delete");
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#confirm-dialog-ok")]);
    check(/corelink/i.test(download.suggestedFilename()), "a backup file downloads before deleting");
    await page.waitForFunction(function () { return /deleted/.test(document.getElementById("account-status").textContent); });
    check(calls.some(function (call) { return call.path === "/rest/v1/rpc/delete_my_account"; }), "delete calls delete_my_account");
    check(!(await page.$eval("#account-button", function (b) { return b.classList.contains("is-signed-in"); })), "signed out after deleting");
    await context.close();

    // Offline / Supabase unreachable: the app still loads and works.
    const offline = await browser.newContext();
    await offline.route(`${SUPABASE}/**`, function (route) { return route.abort(); });
    page = await offline.newPage();
    watchErrors(page, errors);
    await page.goto(url);
    await waitReady(page);
    check(await page.isVisible("[data-card='todo']"), "app works with Supabase unreachable");
    await offline.close();

    const real = errors.filter(function (text) { return !/Failed to load resource/.test(text); });
    check(real.length === 0, `no console errors${real.length ? ": " + real.join(" | ") : ""}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
