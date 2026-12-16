// Daily check-in (NEXT-33, I-073): once a day Corelink asks "What's on today?" and lets you add
// today's tasks one after another, so the list stays up to date. It opens from the check-in
// notification at your wake-up time, or by itself the first time you open Corelink after waking.
// "Already asked today" is kept per device in localStorage, like the notification marks.
"use strict";

(function () {
  const ASKED_KEY = "corelink.checkin";
  let onChange = function () {};

  function today() { return window.CorelinkState.localDateKey(new Date()); }

  function settings() {
    return window.CorelinkNotifications ? window.CorelinkNotifications.getSettings() : { checkIn: true, wakeTime: "08:00" };
  }

  // Open tasks due today or late, oldest first.
  function todaysTasks() {
    const day = today();
    return window.CorelinkState.getRecords("tasks").filter(function (task) {
      const doneToday = task.completedAt && window.CorelinkState.localDateKey(new Date(task.completedAt)) === day;
      return task.dueDate && task.dueDate <= day && !doneToday && (task.recurrence || !task.completedAt);
    }).sort(function (a, b) { return a.dueDate.localeCompare(b.dueDate) || String(a.dueTime || "").localeCompare(String(b.dueTime || "")); });
  }

  function renderList() {
    const list = document.getElementById("checkin-list");
    const tasks = todaysTasks();
    list.replaceChildren();
    tasks.forEach(function (task) {
      const item = document.createElement("li");
      item.textContent = task.title;
      if (task.dueDate < today()) item.classList.add("checkin-list__late");
      list.appendChild(item);
    });
    document.getElementById("checkin-empty").hidden = tasks.length > 0;
  }

  function open() {
    const dialog = document.getElementById("checkin-dialog");
    if (!dialog || dialog.open) return;
    localStorage.setItem(ASKED_KEY, today());
    renderList();
    document.getElementById("checkin-status").textContent = "";
    if (typeof dialog.showModal === "function") dialog.showModal();
    document.getElementById("checkin-title").focus();
  }

  // Ask by itself once a day, after the wake-up time, when nothing else is open.
  function maybeAsk(now) {
    const current = now || new Date();
    const choice = settings();
    if (!choice.checkIn || localStorage.getItem(ASKED_KEY) === today()) return false;
    const time = `${String(current.getHours()).padStart(2, "0")}:${String(current.getMinutes()).padStart(2, "0")}`;
    if (time < choice.wakeTime || document.querySelector("dialog[open]")) return false;
    open();
    return true;
  }

  async function add(event) {
    event.preventDefault();
    const input = document.getElementById("checkin-title");
    const title = input.value.trim();
    if (!title) return;
    const status = document.getElementById("checkin-status");
    try {
      await window.CorelinkTasks.createTask({ title, priority: "Normal", dueDate: today() });
      input.value = "";
      status.textContent = `Added: ${title}`;
      renderList();
      onChange();
    } catch (error) {
      status.textContent = "Corelink could not add this task. Try again.";
      console.warn("Corelink: check-in task not added.", error);
    }
    input.focus();
  }

  // Called by app.js once data is loaded. changed() redraws the cards after a task is added.
  function start(changed) {
    if (typeof changed === "function") onChange = changed;
    const dialog = document.getElementById("checkin-dialog");
    if (!dialog) return;
    document.getElementById("checkin-form").addEventListener("submit", add);
    document.getElementById("checkin-close").addEventListener("click", function () { dialog.close(); });
    document.getElementById("checkin-done").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) maybeAsk(); });
    setTimeout(maybeAsk, 1500); // after other startup popups (a notification tap) have had their turn
  }

  window.CorelinkCheckIn = Object.freeze({ open, maybeAsk, start, todaysTasks });
})();
