// Google Calendar (NEXT-07): events for today and the next 31 days. NEXT-25 adds the
// other direction: tasks the user chose ("Add to Google Calendar") are made into events.
// Asks the "google-calendar" Edge Function, which keeps the Google token on the
// server. The last answer is cached on this device, so events still show offline.
// Cards read events through eventsOn(); they never call Supabase or Google.
(function () {
  "use strict";

  const CACHE_KEY = "corelink.calendar";
  const CONNECTING_KEY = "corelink.calendar.connecting";
  const PUSHED_KEY = "corelink.calendar.pushed";
  const REFRESH_MS = 15 * 60000;
  const RANGE_DAYS = 32;
  const listeners = [];
  let cache = readCache();
  let loading = null;

  function readCache() {
    try {
      const value = JSON.parse(localStorage.getItem(CACHE_KEY));
      return value && Array.isArray(value.events) ? value : null;
    } catch (error) {
      return null;
    }
  }

  function notify() {
    for (const listener of listeners) {
      try { listener(); } catch (error) { console.error(error); }
    }
  }

  function save(next) {
    cache = next;
    try {
      if (next) localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      else localStorage.removeItem(CACHE_KEY);
    } catch (error) { /* storage full: keep it in memory */ }
    notify();
  }

  function currentUser() {
    return window.CorelinkAuth ? window.CorelinkAuth.getUser() : null;
  }

  // The cache only counts for the account that filled it.
  function mine() {
    const user = currentUser();
    return cache && user && cache.owner === user.id ? cache : null;
  }

  async function call(body) {
    const client = window.CorelinkAuth && window.CorelinkAuth.getClient();
    if (!client) throw new Error("Sign-in is not available right now.");
    const { data, error } = await client.functions.invoke("google-calendar", { body });
    if (error) throw error;
    return data || {};
  }

  function startOfDay(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + (days || 0));
  }

  function refresh(force) {
    const user = currentUser();
    if (!user || !navigator.onLine) return Promise.resolve();
    const current = mine();
    if (!force && current && Date.now() - current.fetchedAt < REFRESH_MS) return Promise.resolve();
    if (loading) return loading;
    const now = new Date();
    const ask = function (days) {
      return call({ action: "events", timeMin: startOfDay(now).toISOString(), timeMax: startOfDay(now, days).toISOString() });
    };
    // Today and the next 31 days (Month ahead). A server still on the old
    // 15-day limit refuses that, so fall back to the week.
    loading = ask(RANGE_DAYS)
      .catch(function () { return ask(8); })
      .then(function (data) {
        const still = currentUser();
        if (!still || still.id !== user.id) return;
        save({
          owner: user.id,
          fetchedAt: Date.now(),
          connected: Boolean(data.connected),
          expired: Boolean(data.expired),
          events: Array.isArray(data.events) ? data.events : []
        });
      })
      .catch(function (error) { console.warn("Calendar could not refresh.", error); })
      .finally(function () { loading = null; });
    return loading;
  }

  // After Google sends you back, hand the refresh token to the server once.
  async function finishConnecting() {
    const started = Number(localStorage.getItem(CONNECTING_KEY) || 0);
    const token = window.CorelinkAuth.takeGoogleRefreshToken();
    if (!started || !token || !currentUser()) return;
    localStorage.removeItem(CONNECTING_KEY);
    lastReconciled = "";
    if (Date.now() - started > 30 * 60000) return;
    try {
      await call({ action: "connect", refreshToken: token });
    } catch (error) {
      console.warn("Calendar could not connect.", error);
    }
    await refresh(true);
  }

  async function connect() {
    localStorage.setItem(CONNECTING_KEY, String(Date.now()));
    await window.CorelinkAuth.connectGoogleCalendar();
  }

  async function disconnect() {
    await call({ action: "disconnect" });
    const user = currentUser();
    save(user ? { owner: user.id, fetchedAt: Date.now(), connected: false, expired: false, events: [] } : null);
  }

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function parseDay(text) {
    const [year, month, day] = String(text).split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  // Events that touch the local day dateKey ("YYYY-MM-DD"): all-day ones first,
  // then by start time. Each: { id, title, link, time } where time is "HH:MM",
  // or "" for all-day events and ones that started on an earlier day, and
  // endTime is "HH:MM" when a timed event also ends that day.
  function eventsOn(dateKey) {
    const current = mine();
    if (!current || !current.connected) return [];
    const dayStart = parseDay(dateKey);
    const dayEnd = startOfDay(dayStart, 1);
    const found = [];
    for (const event of current.events) {
      if (!event || !event.start || event.fromCorelink) continue; // our own copy of a task: the task shows
      const start = event.allDay ? parseDay(event.start) : new Date(event.start);
      let end = event.allDay ? parseDay(event.end) : new Date(event.end);
      if (Number.isNaN(start.getTime())) continue;
      if (Number.isNaN(end.getTime()) || end <= start) end = new Date(start.getTime() + 1);
      if (start >= dayEnd || end <= dayStart) continue;
      const timed = !event.allDay && start >= dayStart;
      const endsToday = timed && end > start && end <= dayEnd;
      found.push({
        id: String(event.id),
        title: String(event.title || "(No title)"),
        link: /^https:\/\//.test(event.link || "") ? event.link : "",
        time: timed ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : "",
        endTime: endsToday ? `${pad(end.getHours())}:${pad(end.getMinutes())}` : ""
      });
    }
    return found.sort(function (left, right) {
      if (!left.time !== !right.time) return left.time ? 1 : -1;
      return left.time.localeCompare(right.time);
    });
  }

  // Tasks that should have an event in Google: chosen, timed, not done, not repeating.
  function wantedTasks() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return window.CorelinkState.getRecords("tasks").filter(function (task) {
      return task.calendarSync === true && task.dueDate && task.dueTime && !task.completedAt && !task.recurrence;
    }).map(function (task) {
      const [hour, minute] = task.dueTime.split(":").map(Number);
      const end = new Date(2000, 0, 1, hour, minute + 30);
      return {
        id: task.id,
        title: task.title,
        start: `${task.dueDate}T${task.dueTime}:00`,
        // Half an hour; a task late in the evening ends at 23:59 the same day.
        end: `${task.dueDate}T${end.getDate() === 1 ? `${pad(end.getHours())}:${pad(end.getMinutes())}` : "23:59"}:00`,
        timeZone: zone
      };
    });
  }

  let reconcileTimer = null;
  let lastReconciled = "";

  // Makes Google match the chosen tasks. Runs a moment after a change, only
  // once the account has finished syncing, and skips if nothing changed.
  function scheduleReconcile() {
    clearTimeout(reconcileTimer);
    reconcileTimer = setTimeout(reconcile, 3000);
  }

  async function reconcile() {
    const user = currentUser();
    const current = mine();
    if (!user || !navigator.onLine || !current || !current.connected) return;
    if (window.CorelinkSync && window.CorelinkSync.getStatus().state !== "synced") return;
    const tasks = wantedTasks();
    const now = new Date();
    const timeMin = startOfDay(now).toISOString();
    const timeMax = startOfDay(now, 62).toISOString();
    const fingerprint = JSON.stringify([user.id, startOfDay(now).getTime(), tasks]);
    if (fingerprint === lastReconciled) return;
    // Nothing chosen and nothing ever pushed from this device: no need to ask Google at all.
    if (!tasks.length && localStorage.getItem(PUSHED_KEY) !== user.id) return;
    try {
      const data = await call({ action: "reconcile", timeMin, timeMax, tasks });
      lastReconciled = fingerprint;
      if (data.needsReconnect) {
        if (!current.writeNeeded) save(Object.assign({}, current, { writeNeeded: true }));
        return;
      }
      if (current.writeNeeded) save(Object.assign({}, current, { writeNeeded: false }));
      if (tasks.length) localStorage.setItem(PUSHED_KEY, user.id);
    } catch (error) {
      console.warn("Calendar could not be updated.", error);
    }
  }

  // True when Google has been connected without permission to add events.
  function needsWriteAccess() {
    const current = mine();
    return Boolean(current && current.connected && current.writeNeeded);
  }

  function getStatus() {
    const current = mine();
    if (!current) return "unknown";
    if (current.connected) return "connected";
    return current.expired ? "expired" : "off";
  }

  function initialize() {
    const auth = window.CorelinkAuth;
    if (!auth) return;
    auth.onGoogleToken(finishConnecting);
    auth.onChange(function (user) {
      if (!user) {
        if (cache) save(null);
        return;
      }
      setTimeout(function () { finishConnecting().then(function () { return refresh(false); }); }, 0);
    });
    if (auth.getUser()) refresh(false);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") refresh(false);
    });
    window.addEventListener("online", function () { refresh(false); scheduleReconcile(); });
    window.addEventListener("corelink:local-change", scheduleReconcile);
    listeners.push(scheduleReconcile);
    // sync.js loads after this file.
    setTimeout(function () {
      if (window.CorelinkSync) window.CorelinkSync.onStatus(scheduleReconcile);
      scheduleReconcile();
    }, 0);
    window.setInterval(function () { refresh(false); }, REFRESH_MS);
  }

  window.CorelinkCalendar = Object.freeze({
    eventsOn,
    getStatus,
    connect,
    disconnect,
    refresh,
    needsWriteAccess,
    onChange: function (listener) { if (typeof listener === "function") listeners.push(listener); }
  });

  initialize();
})();
