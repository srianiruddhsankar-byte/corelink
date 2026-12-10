// Buttons on "Done?" notifications (NEXT-26): "Done" ticks a task or marks a calendar event done,
// "Tomorrow" moves a one-off task to tomorrow.
// The service worker passes the button either as a message to an open window or in the address of a new one
// (?task=ID&do=ACTION or ?event=ID&date=YYYY-MM-DD&do=done).
// Changes go through CorelinkTasks and CorelinkEventMarks, so they are saved and synced like a tap in the app.
"use strict";

(function () {
  const ACTIONS = new Set(["done", "tomorrow"]);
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

  // target = { taskId } or { eventId, date }.
  async function apply(target, action, now) {
    if (!target || !ACTIONS.has(action)) return null;
    if (target.eventId) return applyToEvent(target.eventId, target.date, action);
    const taskId = target.taskId;
    const task = window.CorelinkState.getRecords("tasks").find(function (record) { return record.id === taskId; });
    if (!task) return null;
    if (action === "done") {
      const outcome = await window.CorelinkTasks.completeTask(taskId);
      return outcome ? { action, task: outcome.task, outcome } : null;
    }
    if (task.recurrence) return null; // a repeating task keeps its own schedule
    const tomorrow = new Date(now || new Date());
    tomorrow.setDate(tomorrow.getDate() + 1);
    const updated = await window.CorelinkTasks.updateTask(taskId, { dueDate: window.CorelinkState.localDateKey(tomorrow) });
    return updated ? { action, task: updated } : null;
  }

  function receive(target, action) {
    if (!(target.taskId || target.eventId) || !ACTIONS.has(action)) return;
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
    receive({ taskId: params.get("task"), eventId: params.get("event"), date: params.get("date") }, params.get("do"));
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (event) {
      const data = event.data || {};
      if (data.type === "corelink:task-action") receive({ taskId: data.taskId, eventId: data.eventId, date: data.date }, data.action);
    });
  }

  window.CorelinkTaskActions = Object.freeze({ apply, start });
})();
