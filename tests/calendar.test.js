// Dev-only test for NEXT-07 (Google Calendar) with Supabase and the Edge Function mocked.
// Run from the repo root: node tests/calendar.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const SUPABASE = "https://uxtljbnljoelsvhusivo.supabase.co";
const STORAGE_KEY = "sb-uxtljbnljoelsvhusivo-auth-token";
const USER = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "ani@example.com", identities: [{ provider: "google" }] };

function jwt() {
  const part = function (value) { return Buffer.from(JSON.stringify(value)).toString("base64url"); };
  return `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: USER.id, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
}

function at(days, hour, minute) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function day(days) {
  const date = at(days, 0, 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const EVENTS = [
  { id: "a", title: "Team standup", allDay: false, start: at(0, 0, 30).toISOString(), end: at(0, 1, 0).toISOString(), link: "https://www.google.com/calendar/event?eid=a" },
  { id: "b", title: "Late dinner", allDay: false, start: at(0, 23, 0).toISOString(), end: at(0, 23, 30).toISOString(), link: "javascript:alert(1)" },
  { id: "c", title: "<b>Holiday</b>", allDay: true, start: day(0), end: day(1), link: "" },
  { id: "e", title: "Dentist copy", allDay: false, start: at(0, 9, 0).toISOString(), end: at(0, 9, 30).toISOString(), link: "", fromCorelink: true },
  { id: "d", title: "Flight", allDay: false, start: at(2, 9, 0).toISOString(), end: at(2, 11, 0).toISOString(), link: "" }
];

async function main() {
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const size = `${viewport.width}px`;
      const context = await browser.newContext({ viewport });
      const calls = [];
      let connected = true;
      let needsReconnect = false;
      let fromGoogle = [];
      let failReconcile = false;
      await context.route(`${SUPABASE}/**`, function (route) {
        const path = new URL(route.request().url()).pathname;
        if (path === "/auth/v1/user") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(USER) });
        if (path === "/functions/v1/google-calendar") {
          const body = JSON.parse(route.request().postData());
          calls.push(body);
          if (body.action === "disconnect") connected = false;
          // Like the real function: it refuses a range of more than 33 days.
          if (body.action === "reconcile" && new Date(body.timeMax) - new Date(body.timeMin) > 33 * 86400000) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "bad_range" }) });
          if (body.action === "reconcile" && failReconcile) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "bad_request" }) });
          if (body.action === "reconcile") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(needsReconnect ? { connected: true, needsReconnect: true } : { connected: true, synced: body.tasks.length }) });
          const reply = connected ? { connected: true, events: EVENTS.concat(fromGoogle) } : { connected: false };
          return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
        }
        if (path.startsWith("/rest/v1/rpc/")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ applied: [], conflicts: [], changes: [], cursor: 0 }) });
        return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      });
      await context.addInitScript(function (args) {
        if (!localStorage.getItem(args.key)) localStorage.setItem(args.key, JSON.stringify(args.session));
      }, { key: STORAGE_KEY, session: { access_token: jwt(), refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER } });
      const page = await context.newPage();
      watchErrors(page, errors);
      await page.goto(url);
      await waitReady(page);
      await page.waitForFunction(function () { return document.getElementById("today-preview").textContent.includes("Team standup"); });

      const request = calls.find(function (call) { return call.action === "events"; });
      check(request && new Date(request.timeMax) - new Date(request.timeMin) <= 32 * 86400000 + 3600000, `${size}: asks for today and the next 31 days`);
      const rows = await page.$$eval("#today-preview > .preview-item", function (items) { return items.map(function (item) { return item.textContent; }); });
      check(rows[0].includes("<b>Holiday</b>") && rows[0].includes("All day"), `${size}: all-day event sits on top, as plain text`);
      const order = rows.join("|");
      check(order.indexOf("Team standup") < order.indexOf("Now") && order.indexOf("Now") < order.indexOf("Late dinner"), `${size}: timed events follow the Now line`);
      // NEXT-24: tapping an event opens a popup to mark it done, with a link to Google.
      await page.click('#today-preview [data-event-mark-open="a"]');
      check(await page.isVisible("#event-dialog") && await page.getAttribute("#event-link", "href") === EVENTS[0].link, `${size}: an event opens a popup that links to Google Calendar`);
      await page.click("#event-done");
      await page.waitForSelector("#today-preview .preview-item--event-done");
      check((await page.getAttribute('#today-preview [data-event-mark-open="a"]', "aria-label")).includes("marked done"), `${size}: an event can be marked done`);
      await page.click('#today-preview [data-event-mark-open="b"]');
      check(await page.isHidden("#event-link"), `${size}: unsafe links are dropped`);
      await page.click("#event-done");
      await page.waitForFunction(function () { return document.querySelectorAll("#today-preview .preview-item--event-done").length === 2; });
      check(await page.locator("#event-missed").count() === 0, `${size}: there is no Missed button`);
      await page.reload();
      await waitReady(page);
      await page.waitForSelector("#today-preview .preview-item--event-done");
      check(await page.evaluate(function () { return window.CorelinkState.getRecords("notes").filter(function (note) { return note.kind === "eventMark"; }).length; }) === 2, `${size}: marks are saved and survive a reload`);
      await page.click('#today-preview [data-event-mark-open="a"]');
      await page.click("#event-clear");
      await page.waitForFunction(function () { return document.querySelectorAll("#today-preview .preview-item--event-done").length === 1; });
      check(true, `${size}: a mark can be cleared`);
      // NEXT-25: our own copy of a task is hidden, so it shows once.
      check(!(await page.textContent("#today-preview")).includes("Dentist copy"), `${size}: Corelink-made events are not shown twice`);
      // NEXT-25: a task the user chose goes to Google Calendar; others do not.
      needsReconnect = true;
      await page.evaluate(async function (dateKey) {
        await window.CorelinkTasks.createTask({ title: "Plain task", dueDate: dateKey, dueTime: "14:00" });
        await window.CorelinkTasks.createTask({ title: "Send to Google", dueDate: dateKey, dueTime: "15:00", calendarSync: true });
      }, day(1));
      await page.waitForFunction(function () { return window.CorelinkCalendar.needsWriteAccess(); }, null, { timeout: 15000 });
      const push = calls.filter(function (call) { return call.action === "reconcile"; }).pop();
      check(push.tasks.length === 1 && push.tasks[0].title === "Send to Google" && push.tasks[0].start === `${day(1)}T15:00:00` && push.tasks[0].end === `${day(1)}T15:30:00` && Boolean(push.tasks[0].timeZone), `${size}: only the chosen task is sent, as a 30 minute event`);
      check(true, `${size}: old permission is noticed and asks to reconnect`);
      needsReconnect = false;
      await page.evaluate(function () { return window.CorelinkCalendar.refresh(true); }); // what reconnecting does
      // The task popup offers "Add to Google Calendar" for a connected calendar.
      await page.reload();
      await waitReady(page);
      await page.evaluate(function () {
        const id = window.CorelinkState.getRecords("tasks").find(function (task) { return task.title === "Plain task"; }).id;
        document.querySelector(`#todo-preview [data-task-id="${id}"][data-task-open]`).click();
      });
      check(await page.isVisible("#detail-task-calendar") && !(await page.isChecked("#detail-task-calendar")) && await page.isEnabled("#detail-task-calendar"), `${size}: the task popup offers Add to Google Calendar, off by default`);
      await page.check("#detail-task-calendar");
      await page.click(".task-detail-actions__save");
      await page.waitForFunction(function () { return window.CorelinkState.getRecords("tasks").find(function (task) { return task.title === "Plain task"; }).calendarSync === true; });
      check(await page.waitForFunction(function () { return window.CorelinkState.getRecords("tasks").filter(function (task) { return task.calendarSync; }).length === 2; }).then(function () { return true; }), `${size}: choosing it is saved on the task`);
      // NEXT-25b: an edit made in Google flows back to the task.
      await page.waitForFunction(function () { return Boolean(localStorage.getItem("corelink.calendar.seen")) && Object.keys(JSON.parse(localStorage.getItem("corelink.calendar.seen"))).length === 2; }, null, { timeout: 15000 });
      const sendId = await page.evaluate(function () { return window.CorelinkState.getRecords("tasks").find(function (task) { return task.title === "Send to Google"; }).id; });
      fromGoogle = [{ id: "x", title: "Renamed in Google", allDay: false, start: at(1, 16, 0).toISOString(), end: at(1, 16, 30).toISOString(), link: "", fromCorelink: true, corelinkTask: sendId }];
      await page.evaluate(function () { return window.CorelinkCalendar.refresh(true); });
      await page.waitForFunction(function (id) { const task = window.CorelinkState.getRecord("tasks", id); return task.title === "Renamed in Google" && task.dueTime === "16:00"; }, sendId, { timeout: 15000 });
      check(true, `${size}: a title and time changed in Google update the task`);
      // If the task was also changed in Corelink, Corelink wins.
      await page.evaluate(function (id) { return window.CorelinkTasks.updateTask(id, { title: "Mine" }); }, sendId);
      fromGoogle = [{ id: "x", title: "Google again", allDay: false, start: at(1, 16, 0).toISOString(), end: at(1, 16, 30).toISOString(), link: "", fromCorelink: true, corelinkTask: sendId }];
      await page.evaluate(function () { return window.CorelinkCalendar.refresh(true); });
      await page.waitForTimeout(800);
      check(await page.evaluate(function (id) { return window.CorelinkState.getRecord("tasks", id).title; }, sendId) === "Mine", `${size}: when both changed, the task keeps Corelink's version`);
      fromGoogle = [];
      // An out-of-date function must be visible, not silent.
      failReconcile = true;
      await page.evaluate(function () { return window.CorelinkTasks.createTask({ title: "Third", dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), dueTime: "10:00", calendarSync: true }); });
      await page.waitForFunction(function () { return window.CorelinkCalendar.pushProblem() === "400 bad_request"; }, null, { timeout: 15000 });
      check(true, `${size}: a failing calendar update is shown, with the function's reason`);
      failReconcile = false;
      await page.evaluate(function () { return window.CorelinkCalendar.retry(); });
      await page.waitForFunction(function () { return window.CorelinkCalendar.pushProblem() === ""; }, null, { timeout: 15000 });
      check(true, `${size}: Try again clears the failure once Google accepts the update`);
      // The browser logs the deliberate 400; that is not an app error.
      for (let index = errors.length - 1; index >= 0; index -= 1) if (/status of 400/.test(errors[index])) errors.splice(index, 1);
      await page.evaluate(function () { return window.CorelinkCalendar.refresh(true); });
      check((await page.textContent("#week-preview")).includes("Flight"), `${size}: Week ahead shows events of the next days`);
      // FIX-13: events have no tick box, tasks keep theirs, in one time order.
      check(await page.$$eval("#today-preview .preview-item--event", function (rows) { return rows.length > 0 && rows.every(function (row) { return !row.querySelector("input"); }); }), `${size}: events have no tick box`);
      await page.evaluate(async function (dateKey) {
        await window.CorelinkTasks.createTask({ title: "Pack bags", dueDate: dateKey, dueTime: "08:00" });
        await window.CorelinkTasks.createTask({ title: "Hotel check-in", dueDate: dateKey, dueTime: "12:00" });
      }, day(2));
      await page.reload();
      await waitReady(page);
      await page.waitForFunction(function () { return document.getElementById("week-preview").textContent.includes("Pack bags"); });
      await page.$eval('[data-card="week"] .card-heading-button', function (button) { button.click(); });
      await page.waitForFunction(function () { return document.getElementById("week-list").textContent.includes("Hotel check-in"); });
      const flightDay = await page.$$eval("#week-list .week-day", function (days) {
        const found = days.find(function (d) { return d.textContent.includes("Flight"); });
        return [...found.querySelectorAll(".week-row, .week-item--event")].map(function (row) {
          return (row.querySelector("input") ? "[ ] " : "") + row.querySelector(".week-item__title").textContent;
        }).join("|");
      });
      check(flightDay === "[ ] Pack bags|Flight|[ ] Hotel check-in", `${size}: schedule shows tasks with tick boxes and events without, in time order (${flightDay})`);
      await page.click('#week-list input[aria-label="Complete task: Pack bags"]');
      await page.waitForFunction(function () { return !document.getElementById("week-list").textContent.includes("Pack bags"); });
      check(true, `${size}: ticking a task in the schedule completes it`);
      await page.keyboard.press("Escape");
      check(!(await page.evaluate(function () {
        const el = document.scrollingElement;
        return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
      })), `${size}: page does not scroll`);

      await page.click("#account-button");
      check(/connected/.test(await page.textContent("#calendar-status")) && await page.isVisible("#calendar-disconnect"), `${size}: Profile shows the calendar is connected`);
      await page.click("#calendar-disconnect");
      await page.waitForFunction(function () { return !document.getElementById("today-preview").textContent.includes("Team standup"); });
      check(await page.isVisible("#calendar-connect"), `${size}: disconnect removes events and offers Connect`);
      await page.keyboard.press("Escape");

      await context.close();
    }

    // Connecting: the button asks Google for read-only calendar access, and the
    // refresh token Google sends back goes to the server once.
    const connectCalls = [];
    const context = await browser.newContext();
    await context.route(`${SUPABASE}/**`, function (route) {
      const path = new URL(route.request().url()).pathname;
      if (path === "/auth/v1/user") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(USER) });
      if (path === "/auth/v1/authorize") return route.fulfill({ status: 200, contentType: "text/html", body: "<p>google</p>" });
      if (path === "/functions/v1/google-calendar") {
        connectCalls.push(JSON.parse(route.request().postData()));
        return route.fulfill({ status: 200, contentType: "application/json", body: "{\"connected\":false}" });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await context.addInitScript(function (args) {
      if (!localStorage.getItem(args.key)) localStorage.setItem(args.key, JSON.stringify(args.session));
    }, { key: STORAGE_KEY, session: { access_token: jwt(), refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER } });
    const page = await context.newPage();
    watchErrors(page, errors);
    await page.goto(url);
    await waitReady(page);
    await page.click("#account-button");
    await page.waitForSelector("#calendar-connect:not([hidden])");
    await Promise.all([page.waitForURL(/\/auth\/v1\/authorize/), page.click("#calendar-connect")]);
    const authorize = new URL(page.url());
    check(/calendar\.readonly/.test(authorize.searchParams.get("scopes")) && authorize.searchParams.get("access_type") === "offline", "Connect asks Google for read-only calendar access with a refresh token");
    await page.goto(`${url}#access_token=${jwt()}&refresh_token=r2&expires_in=3600&expires_at=${Math.floor(Date.now() / 1000) + 3600}&token_type=bearer&provider_token=p&provider_refresh_token=g-refresh`);
    await waitReady(page);
    await page.waitForFunction(function () { return !localStorage.getItem("corelink.calendar.connecting"); });
    await page.waitForTimeout(300);
    const saved = connectCalls.filter(function (call) { return call.action === "connect"; });
    check(saved.length === 1 && saved[0].refreshToken === "g-refresh", "the Google refresh token is sent to the server once");
    await context.close();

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
