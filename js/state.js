(function () {
  "use strict";

  const COLLECTIONS = ["tasks", "taskHistory", "habits", "notes", "reminders"];
  let envelope = null;
  let initialization = null;
  let writeQueue = Promise.resolve();

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function requireEnvelope() {
    if (!envelope) {
      throw new Error("Corelink state has not been initialized.");
    }
  }

  function initialize() {
    if (envelope) return Promise.resolve(getSnapshot());
    if (!initialization) {
      initialization = window.CorelinkStorage.load()
        .then(function (loadedEnvelope) {
          envelope = clone(loadedEnvelope);
          return getSnapshot();
        })
        .finally(function () {
          initialization = null;
        });
    }
    return initialization;
  }

  function getSnapshot() {
    requireEnvelope();
    return clone(envelope);
  }

  function getRecords(collection) {
    requireEnvelope();
    if (!COLLECTIONS.includes(collection)) {
      throw new TypeError(`Unknown Corelink collection: ${collection}`);
    }
    return clone(envelope.data[collection]);
  }

  function getRecord(collection, id) {
    return getRecords(collection).find(function (record) {
      return record && record.id === id;
    }) || null;
  }

  function queueWrite(operation) {
    const pending = writeQueue.then(operation);
    writeQueue = pending.catch(function () {});
    return pending;
  }

  function update(mutator) {
    if (typeof mutator !== "function") {
      return Promise.reject(new TypeError("Corelink state updates require a function."));
    }

    return queueWrite(async function () {
      requireEnvelope();
      const outcome = await window.CorelinkStorage.update(function (data) {
        const result = mutator(data);
        if (result && typeof result.then === "function") {
          throw new TypeError("Corelink state update functions must be synchronous.");
        }
        return result;
      });
      envelope = outcome.envelope;
      if (outcome.changed) announceChange();
      if (outcome.result === false) return false;
      return outcome.result === undefined ? undefined : clone(outcome.result);
    });
  }

  function replace(nextEnvelope) {
    const replacement = clone(nextEnvelope);
    return queueWrite(async function () {
      const savedEnvelope = await window.CorelinkStorage.replace(replacement);
      envelope = clone(savedEnvelope);
      announceChange();
      return getSnapshot();
    });
  }

  // Cross-tab sync: after each save this tab tells the others, and each other
  // tab reloads the saved data and re-renders. Tabs never send data to each
  // other; storage stays the single source of truth.
  const listeners = [];
  let channel = null;
  try {
    if (typeof window.BroadcastChannel === "function") {
      channel = new window.BroadcastChannel("corelink-sync");
      channel.onmessage = function () { reload(); };
    }
  } catch (error) {
    channel = null;
  }

  function announceChange() {
    // Lets cloud sync (sync.js) know this tab changed something.
    try {
      window.dispatchEvent(new Event("corelink:local-change"));
    } catch (error) {
      // Sync still runs on its timer.
    }
    if (!channel) return;
    try {
      channel.postMessage("changed");
    } catch (error) {
      // Other tabs still catch up when they become visible again.
    }
  }

  function notifyListeners() {
    for (const listener of listeners) {
      try {
        listener();
      } catch (error) {
        console.error(error);
      }
    }
  }

  function onExternalChange(listener) {
    if (typeof listener === "function") listeners.push(listener);
  }

  // Loads the newest saved data. Calls listeners only when it differs from
  // what this tab already shows, so a reload is cheap and safe to repeat.
  function reload() {
    if (!envelope) return Promise.resolve(false);
    return queueWrite(async function () {
      const latest = await window.CorelinkStorage.load();
      if (JSON.stringify(latest) === JSON.stringify(envelope)) return false;
      envelope = clone(latest);
      notifyListeners();
      return true;
    }).catch(function (error) {
      console.error(error);
      return false;
    });
  }

  function createId(prefix) {
    const safePrefix = String(prefix || "id").replace(/[^a-z0-9_-]/gi, "").slice(0, 16) || "id";
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `${safePrefix}-${window.crypto.randomUUID()}`;
    }
    return `${safePrefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  function localDateKey(date) {
    const value = date === undefined ? new Date() : date;
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
      throw new TypeError("A valid Date is required.");
    }

    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function dateFromLocalDateKey(dateKey) {
    if (typeof dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      throw new TypeError("A local date in YYYY-MM-DD format is required.");
    }

    const [year, month, day] = dateKey.split("-").map(Number);
    const value = new Date(year, month - 1, day, 12);
    if (value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== day) {
      throw new TypeError("The local date is not valid.");
    }
    return value;
  }

  function normalizeReminderTitle(value) {
    const title = typeof value === "string" ? value.trim() : "";
    if (!title) throw new TypeError("A reminder title is required.");
    return title;
  }

  function normalizeReminderTime(value) {
    if (value == null || value === "") return null;
    if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      throw new TypeError("A reminder time must use 24-hour HH:mm format.");
    }
    return value;
  }

  function getReminderExpiry(reminder) {
    if (!reminder || typeof reminder !== "object") throw new TypeError("A reminder is required.");
    const date = dateFromLocalDateKey(reminder.dueDate);
    const [year, month, day] = reminder.dueDate.split("-").map(Number);
    if (reminder.dueTime) {
      const [hour, minute] = normalizeReminderTime(reminder.dueTime).split(":").map(Number);
      return new Date(year, month - 1, day, hour, minute, 0, 0);
    }
    date.setDate(date.getDate() + 1);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  }

  function isReminderExpired(reminder, now) {
    const currentTime = now === undefined ? new Date() : now;
    if (!(currentTime instanceof Date) || !Number.isFinite(currentTime.getTime())) {
      throw new TypeError("A valid current date is required.");
    }
    return getReminderExpiry(reminder).getTime() <= currentTime.getTime();
  }

  async function createReminder(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("Reminder details must be provided as an object.");
    }
    const title = normalizeReminderTitle(input.title);
    const dueDate = input.dueDate;
    dateFromLocalDateKey(dueDate);
    const dueTime = normalizeReminderTime(input.dueTime);
    const now = new Date().toISOString();
    const reminder = {
      id: createId("reminder"),
      title,
      dueDate,
      dueTime,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      dismissedAt: null
    };
    await update(function (data) {
      data.reminders.unshift(reminder);
      return reminder;
    });
    return clone(reminder);
  }

  async function updateReminderStatus(id, field, timestamp) {
    let outcome = null;
    await update(function (data) {
      const reminder = data.reminders.find(function (record) { return record.id === id; });
      if (!reminder) return false;
      if (reminder.completedAt || reminder.dismissedAt) {
        outcome = { status: "inactive", reminder: clone(reminder) };
        return false;
      }
      reminder[field] = timestamp;
      reminder.updatedAt = timestamp;
      outcome = { status: field === "completedAt" ? "completed" : "dismissed", reminder: clone(reminder) };
      return true;
    });
    return outcome;
  }

  function normalizeReminderTimestamp(value) {
    const timestamp = value == null ? new Date().toISOString() : value;
    const parsed = new Date(timestamp);
    if (typeof timestamp !== "string" || !Number.isFinite(parsed.getTime())) {
      throw new TypeError("A valid reminder timestamp is required.");
    }
    return parsed.toISOString();
  }

  function completeReminder(id, completedAt) {
    return updateReminderStatus(id, "completedAt", normalizeReminderTimestamp(completedAt));
  }

  function dismissReminder(id, dismissedAt) {
    return updateReminderStatus(id, "dismissedAt", normalizeReminderTimestamp(dismissedAt));
  }

  function getReminders() {
    return getRecords("reminders").sort(function (left, right) {
      return left.dueDate.localeCompare(right.dueDate)
        || (left.dueTime || "23:59").localeCompare(right.dueTime || "23:59")
        || left.createdAt.localeCompare(right.createdAt);
    });
  }

  // Reminders stay until ticked Done, even after their time (they turn red as "missed").
  function getActiveReminders() {
    return getReminders().filter(function (reminder) {
      return !reminder.completedAt && !reminder.dismissedAt;
    });
  }

  // "missed" once its time has passed, "soon" within the hour before it, otherwise "later".
  function getReminderTiming(reminder, now) {
    const currentTime = now === undefined ? new Date() : now;
    const left = getReminderExpiry(reminder).getTime() - currentTime.getTime();
    if (left <= 0) return "missed";
    if (reminder.dueTime && left <= 60 * 60 * 1000) return "soon";
    return "later";
  }

  window.CorelinkState = Object.freeze({
    initialize,
    getSnapshot,
    getRecords,
    getRecord,
    update,
    replace,
    reload,
    onExternalChange,
    createId,
    localDateKey,
    dateFromLocalDateKey,
    createReminder,
    completeReminder,
    dismissReminder,
    getReminders,
    getActiveReminders,
    getReminderExpiry,
    isReminderExpired,
    getReminderTiming
  });
})();
