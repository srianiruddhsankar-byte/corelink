// Offline-first cloud sync (NEXT-05c). Local data stays the source the app
// reads; while signed in, this pulls other devices' changes and pushes this
// device's changes in the background. Merge rules live in sync-merge.js.
// Talks to Supabase only through CorelinkAuth's client and to local data only
// through CorelinkStorage, then nudges open tabs to re-read via the
// "corelink-sync" channel that state.js already listens to.
(function () {
  "use strict";

  const META_KEY = "corelink.sync";
  const PAGE = 1000;
  const BATCH = 200;
  const OVERLAP_MS = 60 * 1000;
  const DEBOUNCE_MS = 1500;
  const INTERVAL_MS = 2 * 60 * 1000;
  const Merge = window.CorelinkSyncMerge;

  const statusListeners = [];
  let status = { state: "off", at: null, message: "" };
  let timer = null;
  let running = null;
  let again = false;

  function setStatus(state, message) {
    status = { state, at: state === "synced" ? new Date() : status.at, message: message || "" };
    for (const listener of statusListeners) {
      try { listener(getStatus()); } catch (error) { console.error(error); }
    }
  }

  function getStatus() {
    return Object.assign({}, status);
  }

  function readMeta() {
    try {
      const meta = JSON.parse(localStorage.getItem(META_KEY) || "null");
      if (meta && typeof meta === "object" && meta.base && typeof meta.base === "object") return meta;
    } catch (error) { /* start fresh */ }
    return Merge.emptyMeta(null);
  }

  function writeMeta(meta) {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  }

  function client() {
    return window.CorelinkAuth && window.CorelinkAuth.getClient();
  }

  function currentUser() {
    return window.CorelinkAuth ? window.CorelinkAuth.getUser() : null;
  }

  function tellTabs() {
    try {
      const channel = new BroadcastChannel("corelink-sync");
      channel.postMessage("changed");
      channel.close();
    } catch (error) {
      // Other tabs catch up when they become visible.
    }
  }

  async function pullSince(cursor) {
    const since = cursor
      ? new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString()
      : "1970-01-01T00:00:00Z";
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client().from("records")
        .select("collection,id,data,deleted,version,updated_at")
        .gt("updated_at", since)
        .order("updated_at", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push.apply(rows, data || []);
      if (!data || data.length < PAGE) break;
    }
    return rows;
  }

  // One full round: pull, merge into local data, push what changed here.
  async function syncOnce(user) {
    const meta = readMeta();
    const rows = await pullSince(meta.cursor);
    let pushes = [];
    const outcome = await window.CorelinkStorage.update(function (data) {
      const changed = Merge.applyPulled(data, meta, rows, window.CorelinkState.createId)
        + window.CorelinkStorage.fixTaskPriorities(data);
      pushes = Merge.collectPushes(data, meta);
      return changed > 0 ? changed : false;
    });
    for (const row of rows) {
      if (!meta.cursor || row.updated_at > meta.cursor) meta.cursor = row.updated_at;
    }
    writeMeta(meta);
    if (outcome.changed) {
      await window.CorelinkState.reload();
      tellTabs();
    }

    let conflicts = 0;
    for (let start = 0; start < pushes.length; start += BATCH) {
      const batch = pushes.slice(start, start + BATCH);
      const { data, error } = await client().rpc("sync_push", {
        changes: batch.map(function (item) { return item.change; })
      });
      if (error) throw error;
      const hashes = new Map(batch.map(function (item) {
        return [Merge.keyOf(item.change.collection, item.change.id), item.hash];
      }));
      for (const saved of data.applied || []) {
        const key = Merge.keyOf(saved.collection, saved.id);
        meta.base[key] = { version: saved.version, hash: hashes.get(key) };
      }
      for (const conflict of data.conflicts || []) {
        // The server row was gone: push it as new next time. Otherwise the
        // next pull brings the newer server copy and merges it.
        if (conflict.missing) delete meta.base[Merge.keyOf(conflict.collection, conflict.id)];
        conflicts += 1;
      }
      writeMeta(meta);
    }
    return conflicts;
  }

  function withLock(task) {
    if (navigator.locks && typeof navigator.locks.request === "function") {
      return navigator.locks.request("corelink-sync", task);
    }
    return task();
  }

  async function run() {
    const user = currentUser();
    if (!user || !client()) { setStatus("off"); return; }
    if (readMeta().owner !== user.id) return; // Waiting for adoptDevice.
    if (!navigator.onLine) { setStatus("offline"); return; }
    setStatus("syncing");
    try {
      await withLock(async function () {
        let conflicts = await syncOnce(user);
        if (conflicts > 0) conflicts = await syncOnce(user);
      });
      setStatus("synced");
    } catch (error) {
      console.warn("Corelink sync failed.", error);
      setStatus(navigator.onLine ? "error" : "offline",
        error && error.message ? String(error.message) : "Sync failed.");
    }
  }

  // Runs a sync now, or right after the current one if it's busy.
  function syncNow() {
    if (running) { again = true; return running; }
    running = run().finally(function () {
      running = null;
      if (again) { again = false; syncNow(); }
    });
    return running;
  }

  function syncSoon() {
    clearTimeout(timer);
    timer = setTimeout(syncNow, DEBOUNCE_MS);
  }

  // First sign-in on this device adopts its local data into the account.
  // A different account must replace this device's data first, with consent.
  async function adoptDevice(user) {
    const meta = readMeta();
    if (meta.owner === user.id) return true;
    if (meta.owner) {
      const replace = window.confirm(
        "This device has Corelink data from another account. Replace it with " +
        (user.email || "this account") + "'s data? Choose Cancel to sign out and keep it."
      );
      if (!replace) {
        await window.CorelinkAuth.signOut();
        return false;
      }
      await window.CorelinkState.replace(window.CorelinkStorage.createEmptyEnvelope());
    }
    writeMeta(Merge.emptyMeta(user.id));
    return true;
  }

  async function handleUser(user) {
    if (!user) { setStatus("off"); return; }
    try {
      await window.CorelinkState.initialize();
      if (await adoptDevice(user)) syncNow();
    } catch (error) {
      console.warn("Corelink sync could not start.", error);
      setStatus("error", "Sync could not start.");
    }
  }

  function isActive() {
    return Boolean(currentUser()) && status.state !== "off";
  }

  function onStatus(listener) {
    if (typeof listener === "function") statusListeners.push(listener);
  }

  if (window.CorelinkAuth && Merge) {
    window.CorelinkAuth.onChange(handleUser);
    if (currentUser()) handleUser(currentUser()); // Signed in before this file loaded.
    window.addEventListener("corelink:local-change", syncSoon);
    window.addEventListener("online", syncSoon);
    window.addEventListener("offline", function () { if (currentUser()) setStatus("offline"); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) syncSoon(); });
    setInterval(function () { if (!document.hidden && currentUser()) syncNow(); }, INTERVAL_MS);
  }

  window.CorelinkSync = Object.freeze({ syncNow, getStatus, onStatus, isActive });
})();
