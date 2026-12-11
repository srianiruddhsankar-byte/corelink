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
  const SEEN_KEY = "corelink.calendar.seen";
  const REFRESH_MS = 15 * 60000;
  const RANGE_DAYS = 32;
  const RECONCILE_DAYS = 30;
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
        if (localStorage.getItem(PUSHED_KEY) === user.id && !reconciling) pullEdits();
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
    const today = window.CorelinkState.localDateKey(new Date());
    const last = window.CorelinkState.localDateKey(startOfDay(new Date(), RECONCILE_DAYS));
    return window.CorelinkState.getRecords("tasks").filter(function (task) {
      return task.calendarSync === true && task.dueDate && task.dueTime && !task.completedAt && !task.recurrence
        && task.dueDate >= today && task.dueDate <= last; // only what the 31-day window covers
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

  let reconciling = false;
  let reconcileTimer = null;
  let lastReconciled = "";

  // What Google last held for each chosen task, as { title, start } per task id, on this
  // device. A change Google shows that this does not explain was made in Google.
  function readSeen() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch (error) { return {}; }
  }

  function writeSeen(seen) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (error) { /* full: skip */ }
  }

  // Edits made in Google flow back (NEXT-25b): if the event's title or time changed in Google
  // and the task itself is untouched since the last sync, the task takes Google's values.
  // If both changed, Corelink wins and the next push puts the task's values back.
  async function pullEdits() {
    const current = mine();
    if (!current || !window.CorelinkTasks) return;
    const seen = readSeen();
    for (const event of current.events) {
      if (!event || !event.fromCorelink || !event.corelinkTask || event.allDay) continue;
      const task = window.CorelinkState.getRecord("tasks", event.corelinkTask);
      const before = seen[event.corelinkTask];
      const start = new Date(event.start);
      if (!task || !before || task.calendarSync !== true || task.completedAt || Number.isNaN(start.getTime())) continue;
      const googleStart = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}`;
      const googleTitle = String(event.title || "").trim();
      const taskStart = `${task.dueDate}T${task.dueTime}`;
      const googleChanged = googleTitle !== before.title || googleStart !== before.start;
      const taskUntouched = task.title === before.title && taskStart === before.start;
      if (!googleChanged || !taskUntouched || !googleTitle) continue;
      try {
        await window.CorelinkTasks.updateTask(task.id, {
          title: googleTitle,
          dueDate: googleStart.slice(0, 10),
          dueTime: googleStart.slice(11)
        });
        seen[task.id] = { title: googleTitle, start: googleStart };
      } catch (error) {
        console.warn("A change from Google could not be applied.", error);
      }
    }
    writeSeen(seen);
  }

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
    const now = new Date();
    const timeMin = startOfDay(now).toISOString();
    // The function accepts at most 33 days at a time, so look at today and the next 30 (P-017).
    const timeMax = startOfDay(now, RECONCILE_DAYS + 1).toISOString();
    const fingerprintOf = function (list) { return JSON.stringify([user.id, startOfDay(now).getTime(), list]); };
    let tasks = wantedTasks();
    if (fingerprintOf(tasks) === lastReconciled) return;
    if (reconciling) return;
    reconciling = true;
    try {
      // Look at Google first, so an edit made there is taken in before anything is pushed over it.
      if (localStorage.getItem(PUSHED_KEY) === user.id) {
        await refresh(true);
        await pullEdits();
        tasks = wantedTasks();
      }
      await push(user, current, tasks, timeMin, timeMax, fingerprintOf(tasks));
    } finally {
      reconciling = false;
    }
  }

  async function push(user, current, tasks, timeMin, timeMax, fingerprint) {
    if (fingerprint === lastReconciled) return;
    // Nothing chosen and nothing ever pushed from this device: no need to ask Google at all.
    if (!tasks.length && localStorage.getItem(PUSHED_KEY) !== user.id) {
      // Nothing to send, so an older failure no longer applies.
      const idle = mine();
      if (idle && idle.pushError) save(Object.assign({}, idle, { pushError: "" }));
      return;
    }
    try {
      const data = await call({ action: "reconcile", timeMin, timeMax, tasks });
      lastReconciled = fingerprint;
      if (!data.needsReconnect) {
        const seen = {};
        for (const task of tasks) seen[task.id] = { title: task.title, start: task.start.slice(0, 16) };
        writeSeen(seen);
      }
      if (data.needsReconnect) {
        const latest = mine() || current;
        if (!latest.writeNeeded) save(Object.assign({}, latest, { writeNeeded: true }));
        return;
      }
      const latest = mine() || current;
      if (latest.writeNeeded || latest.pushError) save(Object.assign({}, latest, { writeNeeded: false, pushError: "" }));
      if (tasks.length) localStorage.setItem(PUSHED_KEY, user.id);
    } catch (error) {
      console.warn("Calendar could not be updated.", error);
      // Make it visible instead of failing silently: most often the Supabase function is the old version.
      const latest = mine() || current;
      let code = String(error && error.context && error.context.status || "failed");
      try {
        // The function says why, for example { "error": "bad_range" }.
        const reply = await error.context.clone().json();
        if (reply && typeof reply.error === "string") code += ` ${reply.error.slice(0, 40)}`;
      } catch (ignored) { /* no readable reply */ }
      if (latest.pushError !== code) save(Object.assign({}, latest, { pushError: code }));
    }
  }

  // "Try again" in Profile: forget the old failure and send the chosen tasks again now.
  function retry() {
    lastReconciled = "";
    const current = mine();
    if (current && current.pushError) save(Object.assign({}, current, { pushError: "" }));
    clearTimeout(reconcileTimer);
    return reconcile();
  }

  // Set when adding tasks to Google failed, for example because the Supabase function is out of date.
  function pushProblem() {
    const current = mine();
    return current && current.connected && current.pushError ? current.pushError : "";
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
    pushProblem,
    retry,
    onChange: function (listener) { if (typeof listener === "function") listeners.push(listener); }
  });

  initialize();
})();
