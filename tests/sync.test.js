// Dev-only test for NEXT-05c: two "devices" (browser profiles) sync through a
// fake Supabase that follows supabase/migrations/001_records.sql (per-user rows,
// versions, conflicts). No network. Run from the repo root: node tests/sync.test.js
"use strict";

const { chromium } = require("playwright");
const { serve, check, watchErrors, waitReady } = require("./helpers");

const SUPABASE = "https://uxtljbnljoelsvhusivo.supabase.co";
const STORAGE_KEY = "sb-uxtljbnljoelsvhusivo-auth-token";
const USERS = {
  ani: { id: "11111111-1111-1111-1111-111111111111", email: "ani@example.com" },
  friend: { id: "22222222-2222-2222-2222-222222222222", email: "friend@example.com" }
};

function jwt(user) {
  const part = function (value) { return Buffer.from(JSON.stringify(value)).toString("base64url"); };
  return `${part({ alg: "HS256" })}.${part({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
}

// In-memory stand-in for the records table and sync_push.
function fakeServer() {
  const rows = new Map();
  let tick = Date.parse("2026-12-03T00:00:00Z");
  const stamp = function () { tick += 1; return new Date(tick).toISOString(); };
  const userOf = function (request) {
    const token = (request.headers().authorization || "").replace("Bearer ", "");
    try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).sub; } catch (e) { return null; }
  };
  const json = function (route, status, body) {
    return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  };
  let offline = false;
  async function handle(route) {
    if (offline) return route.abort("internetdisconnected");
    const request = route.request();
    const url = new URL(request.url());
    const uid = userOf(request);
    if (url.pathname === "/auth/v1/user") {
      const user = Object.values(USERS).find(function (u) { return u.id === uid; });
      return json(route, 200, Object.assign({ aud: "authenticated", role: "authenticated" }, user));
    }
    if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, body: "" });
    if (!uid) return json(route, 401, { message: "JWT required" });
    if (url.pathname === "/rest/v1/records" && request.method() === "GET") {
      const since = (url.searchParams.get("updated_at") || "gt.1970").slice(3);
      const offset = Number(url.searchParams.get("offset") || 0);
      const limit = Number(url.searchParams.get("limit") || 1000);
      const list = Array.from(rows.values())
        .filter(function (row) { return row.user_id === uid && row.updated_at > since; })
        .sort(function (a, b) { return a.updated_at.localeCompare(b.updated_at); })
        .slice(offset, offset + limit)
        .map(function (row) { const copy = Object.assign({}, row); delete copy.user_id; return copy; });
      return json(route, 200, list);
    }
    if (url.pathname === "/rest/v1/rpc/sync_push") {
      const applied = [];
      const conflicts = [];
      for (const change of JSON.parse(request.postData()).changes) {
        const key = `${uid}/${change.collection}/${change.id}`;
        const row = rows.get(key);
        const ok = change.base_version === 0 ? !row : row && row.version === change.base_version;
        if (ok) {
          const saved = {
            user_id: uid, collection: change.collection, id: change.id,
            data: change.data || (row ? row.data : {}), deleted: Boolean(change.deleted),
            version: row ? row.version + 1 : 1, updated_at: stamp()
          };
          rows.set(key, saved);
          applied.push({ collection: saved.collection, id: saved.id, version: saved.version, updated_at: saved.updated_at });
        } else if (row) {
          const copy = Object.assign({}, row); delete copy.user_id; conflicts.push(copy);
        } else {
          conflicts.push({ collection: change.collection, id: change.id, missing: true });
        }
      }
      return json(route, 200, { applied, conflicts });
    }
    return route.abort();
  }
  return { rows, handle, setOffline: function (value) { offline = value; } };
}

async function device(browser, url, server, user, errors) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route(`${SUPABASE}/**`, server.handle);
  if (user) {
    const session = {
      access_token: jwt(user), refresh_token: "r", token_type: "bearer", expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: user.id, email: user.email, aud: "authenticated", role: "authenticated" }
    };
    await context.addInitScript(function (args) {
      if (!localStorage.getItem(args.key)) localStorage.setItem(args.key, JSON.stringify(args.session));
    }, { key: STORAGE_KEY, session });
  }
  const page = await context.newPage();
  watchErrors(page, errors);
  await page.goto(url);
  await waitReady(page);
  return page;
}

function syncNow(page) {
  return page.evaluate(async function () {
    await window.CorelinkSync.syncNow();
    return window.CorelinkSync.getStatus().state;
  });
}

function titles(page, collection) {
  return page.evaluate(function (name) {
    // Opening-streak days (NEXT-35) are bookkeeping, not user items.
    return window.CorelinkState.getRecords(name).filter(function (r) { return r.kind !== "opened"; }).map(function (r) { return r.title || r.name; }).sort();
  }, collection);
}

async function waitForSynced(page) {
  for (let i = 0; i < 50; i += 1) {
    const state = await page.evaluate(function () { return window.CorelinkSync.getStatus().state; });
    if (state === "synced") return;
    await page.waitForTimeout(100);
  }
  const state = await page.evaluate(function () {
    return JSON.stringify([window.CorelinkSync.getStatus(), Boolean(window.CorelinkAuth.getUser())]);
  });
  throw new Error("sync never finished: " + state);
}

async function main() {
  const http = await serve();
  const url = `http://127.0.0.1:${http.address().port}/`;
  const browser = await chromium.launch();
  const server = fakeServer();
  const errors = [];
  try {
    // Phone has data from before sign-in; signing in uploads it.
    const phone = await device(browser, url, server, null, errors);
    await phone.evaluate(function () { return window.CorelinkTasks.createTask({ title: "Made before sign-in" }); });
    await phone.evaluate(function () {
      localStorage.setItem("corelink.lastExportAt", String(Date.now() - 30 * 86400000));
    });
    await phone.context().addInitScript(function () {}); // keep context
    const laptop = await device(browser, url, server, USERS.ani, errors);
    await waitForSynced(laptop);
    check(await laptop.$eval("#backup-export", function (b) { return !b.classList.contains("is-due"); }), "signed in: no export reminder");

    // Sign the phone in by reloading with a session.
    await phone.evaluate(function (args) { localStorage.setItem(args.key, JSON.stringify(args.session)); }, {
      key: STORAGE_KEY,
      session: { access_token: jwt(USERS.ani), refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: USERS.ani.id, email: USERS.ani.email } }
    });
    await phone.reload();
    await waitReady(phone);
    await waitForSynced(phone);
    check(Array.from(server.rows.values()).some(function (r) { return r.data.title === "Made before sign-in"; }), "first sign-in uploads this device's data");
    check(await phone.$eval("#backup-export", function (b) { return !b.classList.contains("is-due"); }), "backup reminder gone once syncing");

    await syncNow(laptop);
    check((await titles(laptop, "tasks")).includes("Made before sign-in"), "other device receives it");
    check(await laptop.$eval("#todo-preview", function (el) { return el.textContent.includes("Made before sign-in"); }), "card shows the synced task");

    // Laptop adds a note; it syncs on its own after the change.
    await laptop.evaluate(function () { return window.CorelinkNotes.createNote({ title: "<b>Plan</b>", content: "x" }); });
    await laptop.waitForTimeout(2000);
    await waitForSynced(laptop);
    await syncNow(phone);
    check((await titles(phone, "notes")).includes("<b>Plan</b>"), "change syncs automatically after a short wait");

    // Same note edited on both while one is offline: both edits are kept.
    const noteId = await phone.evaluate(function () { return window.CorelinkState.getRecords("notes")[0].id; });
    await phone.context().setOffline(true);
    server.setOffline(true);
    await phone.evaluate(function (id) { return window.CorelinkNotes.updateNote(id, { title: "Phone edit" }); }, noteId);
    check(await syncNow(phone) === "offline", "offline: sync waits, data stays local");
    server.setOffline(false);
    await phone.context().setOffline(false);
    await laptop.waitForTimeout(5);
    await laptop.evaluate(function (id) { return window.CorelinkNotes.updateNote(id, { title: "Laptop edit" }); }, noteId);
    await syncNow(laptop);
    await syncNow(phone);
    await syncNow(laptop);
    const phoneNotes = await titles(phone, "notes");
    const laptopNotes = await titles(laptop, "notes");
    check(phoneNotes.join() === laptopNotes.join(), "both devices end with the same notes");
    check(phoneNotes.includes("Laptop edit") && phoneNotes.some(function (t) { return /Phone edit \(conflict copy\)/.test(t); }), "conflict keeps both edits, older as a copy");

    // Delete on one device removes it on the other.
    await laptop.evaluate(function () {
      const task = window.CorelinkState.getRecords("tasks")[0];
      return window.CorelinkTasks.deleteTask(task.id);
    });
    await syncNow(laptop);
    await syncNow(phone);
    check((await titles(phone, "tasks")).length === 0, "delete syncs");
    check(Array.from(server.rows.values()).some(function (r) { return r.deleted && r.data.title === "Made before sign-in"; }), "server keeps a tombstone with the data");

    // P-015: a task saved elsewhere (Jarvis) with "normal" or no priority is
    // fixed on sync, opens with "Normal" in its popup, saves and syncs.
    const jarvisId = await laptop.evaluate(async function () {
      return (await window.CorelinkTasks.createTask({ title: "From Jarvis" })).id;
    });
    await syncNow(laptop);
    const jarvisKey = `${USERS.ani.id}/tasks/${jarvisId}`;
    const jarvisRow = server.rows.get(jarvisKey);
    server.rows.set(jarvisKey, Object.assign({}, jarvisRow, {
      data: Object.assign({}, jarvisRow.data, { priority: "normal" }),
      version: jarvisRow.version + 1, updated_at: new Date(Date.now() + 60000).toISOString()
    }));
    check(await syncNow(laptop) === "synced", "lowercase priority syncs without an error");
    check(await laptop.evaluate(function (id) { return window.CorelinkState.getRecord("tasks", id).priority; }, jarvisId) === "Normal", "sync fixes \"normal\" to \"Normal\"");
    await syncNow(laptop);
    check(server.rows.get(jarvisKey).data.priority === "Normal", "the fix is saved back to the cloud");
    await laptop.reload();
    await waitReady(laptop);
    await laptop.evaluate(function (id) {
      document.querySelector(`#todo-preview [data-task-id="${id}"][data-task-open]`).click();
    }, jarvisId);
    check(await laptop.inputValue("#detail-task-priority") === "Normal", "task popup shows Normal");
    await laptop.fill("#detail-task-title", "From Jarvis, saved");
    await laptop.click(".task-detail-actions__save");
    await laptop.waitForFunction(function (id) { return window.CorelinkState.getRecord("tasks", id).title === "From Jarvis, saved"; }, jarvisId);
    check(await syncNow(laptop) === "synced", "task with fixed priority saves and syncs");
    // Saved on this device with a missing priority: fixed on load.
    await laptop.evaluate(function (id) {
      return window.CorelinkStorage.update(function (data) {
        delete data.tasks.find(function (task) { return task.id === id; }).priority;
      });
    }, jarvisId);
    await laptop.reload();
    await waitReady(laptop);
    check(await laptop.evaluate(function (id) { return window.CorelinkState.getRecord("tasks", id).priority; }, jarvisId) === "Normal", "missing priority becomes Normal on load");

    // A second account never sees Ani's data.
    const friend = await device(browser, url, server, USERS.friend, errors);
    await waitForSynced(friend);
    check((await titles(friend, "notes")).length === 0 && (await titles(friend, "tasks")).length === 0, "another account starts empty");

    // Account popup shows sync status as text.
    await laptop.click("#account-button");
    check(/Backed up and synced/.test(await laptop.textContent("#account-sync")), "popup shows sync status");

    // Another account signing in on Ani's phone must not merge Ani's data.
    await phone.evaluate(function () { return window.CorelinkAuth.signOut(); });
    await phone.evaluate(function (args) { localStorage.setItem(args.key, JSON.stringify(args.session)); }, {
      key: STORAGE_KEY,
      session: { access_token: jwt(USERS.friend), refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: USERS.friend.id, email: USERS.friend.email } }
    });
    let asked = "";
    phone.once("dialog", function (dialog) { asked = dialog.message(); dialog.accept(); });
    await phone.reload();
    await waitReady(phone);
    await waitForSynced(phone);
    check(/another account/.test(asked), "other account on same device asks before replacing");
    check((await titles(phone, "notes")).length === 0, "after consent the device shows only the new account's data");
    check(!Array.from(server.rows.values()).some(function (r) { return r.user_id === USERS.friend.id && /edit/i.test(r.data.title || ""); }), "Ani's notes never reach the other account");

    const real = errors.filter(function (text) { return !/Failed to load resource|internetdisconnected|Failed to fetch/i.test(text); });
    check(real.length === 0, `no console errors${real.length ? ": " + real.join(" | ") : ""}`);
  } finally {
    await browser.close();
    http.close();
  }
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
