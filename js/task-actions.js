// Buttons on "Done?" notifications (NEXT-26): "Done" ticks a task or marks a calendar event done,
// "Tomorrow" moves a one-off task (or, from the evening nudge, every open one-off task due by today) to tomorrow.
// The service worker passes the button either as a message to an open window or in the address of a new one
// (?task=ID&do=ACTION, ?open=checkin&do=open for the daily check-in, ?event=ID&date=YYYY-MM-DD&do=done or ?open=all&do=tomorrow).
// Changes go through CorelinkTasks and CorelinkEventMarks, so they are saved and synced like a tap in the app.
"use strict";

(function () {
  const ACTIONS = new Set(["done", "tomorrow", "open"]); // "open": a plain tap shows the task or the To-do list
  const queue = [];
  let handler = null;

  async function applyToEvent(eventId, date, action) {
    if (action !== "done" || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return null;
    const found = window.CorelinkCalendar ? window.CorelinkCalendar.eventsOn(date).find(function (event) { return event.id === eventId; }) : null;
    const event = { id: eventId, title: found ? found.title : "Calendar event" };
    await window.CorelinkEventMarks.setMark(event, date, "done");
    document.dispatchEvent(new CustomEvent("corelink:event-marked"));
    return { action, event };
  }

  function tomorrowKey(now) {
    const tomorrow = new Date(now || new Date());
    tomorrow.setDate(tomorrow.getDate() + 1);
    return window.CorelinkState.localDateKey(tomorrow);
  }

  // Evening nudge: move every open one-off task due today or earlier to tomorrow.
  async function moveAllOpen(now) {
    const today = window.CorelinkState.localDateKey(now || new Date());
    const open = window.CorelinkState.getRecords("tasks").filter(function (task) {
      return !task.recurrence && !task.completedAt && task.dueDate && task.dueDate <= today;
    });
    for (const task of open) await window.CorelinkTasks.updateTask(task.id, { dueDate: tomorrowKey(now) });
    return { action: "tomorrow", count: open.length };
  }

  // target = { taskId }, { eventId, date } or { allOpen: true }.
  async function apply(target, action, now) {
    if (!target || !ACTIONS.has(action)) return null;
    if (action === "open" && target.checkIn) return { action, checkIn: true };
    if (action === "open") return target.todo || target.taskId ? { action, taskId: target.todo ? null : target.taskId } : null;
    if (target.allOpen) return action === "tomorrow" ? moveAllOpen(now) : null;
    if (target.eventId) return applyToEvent(target.eventId, target.date, action);
    const taskId = target.taskId;
    const task = window.CorelinkState.getRecords("tasks").find(function (record) { return record.id === taskId; });
    if (!task) return null;
    if (action === "done") {
      const outcome = await window.CorelinkTasks.completeTask(taskId);
      return outcome ? { action, task: outcome.task, outcome } : null;
    }
    if (task.recurrence) return null; // a repeating task keeps its own schedule
    const updated = await window.CorelinkTasks.updateTask(taskId, { dueDate: tomorrowKey(now) });
    return updated ? { action, task: updated } : null;
  }

  function receive(target, action) {
    if (!(target.taskId || target.eventId || target.allOpen || target.todo || target.checkIn) || !ACTIONS.has(action)) return;
    if (handler) handler(target, action);
    else queue.push([target, action]);
  }

  // Called by app.js once data is loaded. onAction(target, action) saves and redraws.
  function start(onAction) {
    handler = onAction;
    queue.splice(0).forEach(function (entry) { handler(entry[0], entry[1]); });
  }

  const params = new URLSearchParams(window.location.search);
  if (params.has("do")) {
    receive({ taskId: params.get("task"), eventId: params.get("event"), date: params.get("date"), allOpen: params.get("open") === "all", todo: params.get("open") === "todo", checkIn: params.get("open") === "checkin" }, params.get("do"));
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (event) {
      const data = event.data || {};
      if (data.type === "corelink:task-action") receive({ taskId: data.taskId, eventId: data.eventId, date: data.date, allOpen: data.allOpen === true, todo: data.todo === true, checkIn: data.checkIn === true }, data.action);
    });
  }

  window.CorelinkTaskActions = Object.freeze({ apply, start });
})();
