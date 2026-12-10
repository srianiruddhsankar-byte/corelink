// Task buttons on notifications (NEXT-26a): "Done" ticks the task, "Tomorrow" moves a one-off task to tomorrow.
// The service worker passes the button either as a message to an open window or as ?task=ID&do=ACTION on a new one.
// Changes go through CorelinkTasks, so they are saved and synced like a tap in the app.
"use strict";

(function () {
  const ACTIONS = new Set(["done", "tomorrow"]);
  const queue = [];
  let handler = null;

  async function apply(taskId, action, now) {
    const task = window.CorelinkState.getRecords("tasks").find(function (record) { return record.id === taskId; });
    if (!task || !ACTIONS.has(action)) return null;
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

  function receive(taskId, action) {
    if (!taskId || !ACTIONS.has(action)) return;
    if (handler) handler(taskId, action);
    else queue.push([taskId, action]);
  }

  // Called by app.js once data is loaded. onAction(taskId, action) saves and redraws.
  function start(onAction) {
    handler = onAction;
    queue.splice(0).forEach(function (entry) { handler(entry[0], entry[1]); });
  }

  const params = new URLSearchParams(window.location.search);
  if (params.has("task") || params.has("do")) {
    receive(params.get("task"), params.get("do"));
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (event) {
      const data = event.data || {};
      if (data.type === "corelink:task-action") receive(data.taskId, data.action);
    });
  }

  window.CorelinkTaskActions = Object.freeze({ apply, start });
})();
