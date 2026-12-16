// Notifications (NEXT-06b): per-type switches in the Profile popup and alerts while Corelink is open.
// Settings and "already shown" marks are kept per device in localStorage, since permission is per device too.
"use strict";

(function () {
  const SETTINGS_KEY = "corelink.notifications";
  const SENT_KEY = "corelink.notified";
  const DEFAULTS = Object.freeze({ reminders: true, dueTasks: true, followUps: true, openTasks: true, taskNudges: true, checkIn: true, morning: false, evening: false });
  const WAKE_DEFAULT = "08:00"; // working hours start an hour after waking: 8 AM → 9 AM to 9 PM
  const LATE_LIMIT_MS = 15 * 60 * 1000; // an alert more than 15 minutes late is skipped, not shown on open
  const FOLLOW_UP = { after: 30, until: 45 }; // minutes after a task's due time: "Done?" with Done / Tomorrow buttons
  const OPEN_TASKS = { from: "21:00", until: "23:59" }; // evening nudge for one-off tasks still open (NEXT-26c)
  const MORNING = { from: "08:00", until: "12:00" };
  const EVENING = { from: "20:00", until: "23:59" };

  function readJson(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && typeof value === "object" ? value : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function getSettings() {
    const saved = readJson(SETTINGS_KEY, {});
    const settings = {};
    Object.keys(DEFAULTS).forEach(function (type) {
      settings[type] = typeof saved[type] === "boolean" ? saved[type] : DEFAULTS[type];
    });
    settings.wakeTime = isTime(saved.wakeTime) ? saved.wakeTime : WAKE_DEFAULT;
    return settings;
  }

  function isTime(value) { return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }

  function setSetting(type, on) {
    if (type === "wakeTime") {
      const settings = getSettings();
      settings.wakeTime = isTime(on) ? on : WAKE_DEFAULT;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return settings;
    }
    if (!(type in DEFAULTS)) throw new TypeError(`Unknown notification type: ${type}`);
    const settings = getSettings();
    settings[type] = Boolean(on);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return settings;
  }

  function pad(number) { return String(number).padStart(2, "0"); }
  function dateKey(date) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
  function timeKey(date) { return `${pad(date.getHours())}:${pad(date.getMinutes())}`; }

  function at(day, time) {
    const [year, month, date] = day.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    return new Date(year, month - 1, date, hour, minute);
  }

  function isFresh(when, now) {
    const late = now.getTime() - when.getTime();
    return late >= 0 && late <= LATE_LIMIT_MS;
  }

  // Task reminders (NEXT-32): three times a day across working hours (start, middle, an hour before the end)
  // for tasks due today or late with no time; the first two also cover tasks with no due date.
  function nudgeSlots(wakeTime) {
    const [hour, minute] = (isTime(wakeTime) ? wakeTime : WAKE_DEFAULT).split(":").map(Number);
    const start = hour * 60 + minute + 60;
    return [start, start + 360, start + 660].map(function (slot) { return Math.min(slot, 23 * 60 + 30); });
  }

  // tasks: open tasks; slot: 0-2. Returns one grouped alert body or null.
  function nudgeAlert(tasks, today, slot) {
    const list = tasks.filter(function (task) {
      if (task.dueTime) return false;
      if (!task.dueDate) return slot < 2 && !task.completedAt;
      return task.dueDate <= today;
    });
    if (!list.length) return null;
    const names = list.slice(0, 5).map(function (task) { return task.title; });
    if (list.length > 5) names.push(`and ${list.length - 5} more`);
    if (list.length === 1) {
      const task = list[0];
      const when = !task.dueDate ? "No due date" : task.dueDate === today ? "Due today" : `Late, due ${task.dueDate}`;
      return { title: task.title, body: when, extra: { taskId: task.id } };
    }
    return { title: `${list.length} tasks to do`, body: names.join(", "), extra: { todo: true } };
  }

  // Pure: which alerts are due now. data = { reminders, tasks, habits }, sent = { key: true }.
  function collectAlerts(data, now, settings, sent, isScheduled) {
    const today = dateKey(now);
    const time = timeKey(now);
    const alerts = [];
    function add(key, title, body, extra) {
      if (!sent[key]) alerts.push(Object.assign({ key, title, body }, extra));
    }

    if (settings.reminders) {
      (data.reminders || []).forEach(function (reminder) {
        if (reminder.completedAt || reminder.dismissedAt || !reminder.dueTime || reminder.dueDate !== today) return;
        if (isFresh(at(reminder.dueDate, reminder.dueTime), now)) add(`reminder:${reminder.id}:${today}`, reminder.title, `Reminder · ${reminder.dueTime}`);
      });
    }

    const todaysTasks = (data.tasks || []).filter(function (task) {
      const doneToday = task.completedAt && dateKey(new Date(task.completedAt)) === today;
      return task.dueDate === today && !doneToday && (task.recurrence || !task.completedAt);
    });

    if (settings.taskNudges) {
      const minutes = now.getHours() * 60 + now.getMinutes();
      const open = (data.tasks || []).filter(function (task) {
        const doneToday = task.completedAt && dateKey(new Date(task.completedAt)) === today;
        return !doneToday && (task.recurrence || !task.completedAt);
      });
      nudgeSlots(settings.wakeTime).forEach(function (slot, index) {
        const late = minutes - slot;
        if (late < 0 || late > LATE_LIMIT_MS / 60000) return;
        const nudge = nudgeAlert(open, today, index);
        if (nudge) add(`nudge:${index}:${today}`, nudge.title, nudge.body, nudge.extra);
      });
    }

    // Daily check-in (NEXT-33): at the wake-up time, ask what's on today.
    if (settings.checkIn && isFresh(at(today, settings.wakeTime || WAKE_DEFAULT), now)) {
      add(`checkin:${today}`, "What's on today?", "Add today's tasks so your list stays up to date.", { checkIn: true });
    }

    if (settings.dueTasks) {
      todaysTasks.forEach(function (task) {
        if (task.dueTime && isFresh(at(today, task.dueTime), now)) add(`task:${task.id}:${today}`, task.title, `Due now · ${task.dueTime}`, { taskId: task.id });
      });
    }

    if (settings.followUps) {
      todaysTasks.forEach(function (task) {
        if (!task.dueTime) return;
        const late = (now.getTime() - at(today, task.dueTime).getTime()) / 60000;
        if (late < FOLLOW_UP.after || late > FOLLOW_UP.until) return;
        add(`followup:${task.id}:${today}`, task.title, `Was due at ${task.dueTime}. Done?`, {
          taskId: task.id,
          actions: followUpActions(task)
        });
      });
    }

    // Calendar events (NEXT-26b): "Done?" 30 min after the event ends (or starts, if it has no end that day).
    // Only from this device: the server can't see calendar events, so these show while Corelink is open.
    if (settings.followUps) {
      (data.events || []).forEach(function (event) {
        const ends = event.endTime || event.time;
        if (!ends || event.done) return;
        const late = (now.getTime() - at(today, ends).getTime()) / 60000;
        if (late < FOLLOW_UP.after || late > FOLLOW_UP.until) return;
        add(`eventdone:${event.id}:${today}`, event.title, `Ended at ${ends}. Done?`, {
          eventId: event.id,
          date: today,
          actions: [{ action: "done", title: "Done" }]
        });
      });
    }

    if (settings.openTasks && time >= OPEN_TASKS.from && time <= OPEN_TASKS.until) {
      const open = (data.tasks || []).filter(function (task) {
        return !task.recurrence && !task.completedAt && task.dueDate && task.dueDate <= today;
      });
      if (open.length) {
        add(`opentasks:${today}`, `${open.length} task${open.length === 1 ? "" : "s"} still open`,
          open.map(function (task) { return task.title; }).join(", "),
          { allOpen: true, actions: [{ action: "tomorrow", title: "Move to tomorrow" }] });
      }
    }

    if (settings.morning && time >= MORNING.from && time < MORNING.until) {
      const reminders = (data.reminders || []).filter(function (reminder) {
        return reminder.dueDate === today && !reminder.completedAt && !reminder.dismissedAt;
      }).length;
      const parts = [];
      if (todaysTasks.length) parts.push(`${todaysTasks.length} task${todaysTasks.length === 1 ? "" : "s"}`);
      if (reminders) parts.push(`${reminders} reminder${reminders === 1 ? "" : "s"}`);
      add(`morning:${today}`, "Good morning", parts.length ? `Today: ${parts.join(" and ")}.` : "Nothing due today.");
    }

    if (settings.evening && time >= EVENING.from && time <= EVENING.until) {
      const open = (data.habits || []).filter(function (habit) {
        const done = Array.isArray(habit.completionDates) && habit.completionDates.includes(today);
        return !done && isScheduled(habit, today);
      });
      if (open.length) {
        add(`evening:${today}`, "Habits left today", open.map(function (habit) { return habit.name; }).join(", "));
      }
    }
    return alerts;
  }

  // Repeating tasks can't move to tomorrow on their own, so they only get "Done".
  function followUpActions(task) {
    const actions = [{ action: "done", title: "Done" }];
    if (!task.recurrence) actions.push({ action: "tomorrow", title: "Tomorrow" });
    return actions;
  }

  function todaysEvents(now) {
    if (!window.CorelinkCalendar || !window.CorelinkEventMarks) return [];
    const today = dateKey(now);
    return window.CorelinkCalendar.eventsOn(today).map(function (event) {
      return Object.assign({}, event, { done: window.CorelinkEventMarks.getMark(event.id, today) === "done" });
    });
  }

  function permission() {
    return "Notification" in window ? Notification.permission : "unsupported";
  }

  async function show(alert) {
    const options = { body: alert.body, tag: alert.key, icon: "icons/icon-192.png", badge: "icons/badge-96.png" };
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        if (alert.actions) options.actions = alert.actions;
        options.data = alert.eventId ? { eventId: alert.eventId, date: alert.date }
          : alert.checkIn ? { checkIn: true } : alert.allOpen ? { allOpen: true } : alert.todo ? { todo: true } : alert.taskId ? { taskId: alert.taskId } : null;
        return registration.showNotification(alert.title, options);
      }
    }
    return new Notification(alert.title, options);
  }

  function markSent(keys, now) {
    const keep = {};
    const yesterday = dateKey(new Date(now.getTime() - 86400000));
    Object.keys(readJson(SENT_KEY, {})).concat(keys).forEach(function (key) {
      if (key.slice(-10) >= yesterday) keep[key] = true;
    });
    localStorage.setItem(SENT_KEY, JSON.stringify(keep));
  }

  async function check() {
    if (permission() !== "granted") return;
    const pushed = window.CorelinkPush && window.CorelinkPush.isActive(); // the server sends all but event follow-ups
    const now = new Date();
    let data;
    try {
      data = {
        reminders: window.CorelinkState.getRecords("reminders"),
        tasks: window.CorelinkState.getRecords("tasks"),
        habits: window.CorelinkState.getRecords("habits"),
        events: todaysEvents(now)
      };
    } catch (error) {
      return; // data not loaded yet
    }
    const alerts = collectAlerts(data, now, getSettings(), readJson(SENT_KEY, {}), window.CorelinkHabits.isScheduled)
      .filter(function (alert) { return !pushed || alert.eventId; });
    if (!alerts.length) return;
    markSent(alerts.map(function (alert) { return alert.key; }), now);
    for (const alert of alerts) {
      try { await show(alert); } catch (error) { console.warn("Corelink: could not show a notification.", error); }
    }
  }

  function pushMessage() {
    if (window.CorelinkPush && window.CorelinkPush.isActive()) return "Alerts arrive on this device even when Corelink is closed.";
    const pushOffered = window.CorelinkConfig && window.CorelinkConfig.vapidPublicKey;
    const signedIn = window.CorelinkAuth && window.CorelinkAuth.getUser();
    return pushOffered && !signedIn
      ? "Alerts show while Corelink is open. Sign in to get them when it is closed too."
      : "Alerts show while Corelink is open on this device.";
  }

  function renderPanel() {
    const panel = document.getElementById("notify-panel");
    if (!panel) return;
    const settings = getSettings();
    panel.querySelectorAll("input[data-notify]").forEach(function (input) {
      input.checked = settings[input.dataset.notify];
    });
    const state = permission();
    const anyOn = Object.keys(DEFAULTS).some(function (type) { return settings[type]; });
    const wake = document.getElementById("notify-wake");
    if (wake) wake.value = settings.wakeTime;
    const allow = document.getElementById("notify-allow");
    const hint = document.getElementById("notify-hint");
    allow.hidden = !(state === "default" && anyOn);
    hint.hidden = !allow.hidden;
    hint.textContent = state === "unsupported"
      ? "This browser can't show notifications. On iPad or iPhone, add Corelink to the Home Screen first (Share, then Add to Home Screen) and open it from there."
      : state === "denied"
        ? "Notifications are blocked for Corelink. Allow them in your browser or phone settings."
        : pushMessage();
  }

  function wirePanel() {
    const panel = document.getElementById("notify-panel");
    if (!panel) return;
    panel.addEventListener("change", function (event) {
      const input = event.target.closest("input[data-notify], #notify-wake");
      if (!input) return;
      if (input.id === "notify-wake") setSetting("wakeTime", input.value);
      else setSetting(input.dataset.notify, input.checked);
      renderPanel();
      document.dispatchEvent(new CustomEvent("corelink:notify-changed"));
    });
    document.getElementById("notify-allow").addEventListener("click", async function () {
      await Notification.requestPermission();
      renderPanel();
      document.dispatchEvent(new CustomEvent("corelink:notify-changed"));
      check();
    });
    document.getElementById("account-button").addEventListener("click", renderPanel);
    document.addEventListener("corelink:push-changed", renderPanel);
    renderPanel();
  }

  window.CorelinkNotifications = Object.freeze({ getSettings, setSetting, collectAlerts, nudgeSlots, check, DEFAULTS });

  document.addEventListener("DOMContentLoaded", function () {
    wirePanel();
    setInterval(check, 30000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    setTimeout(check, 2000);
  });
})();
