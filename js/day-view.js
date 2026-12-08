(function () {
  "use strict";

  // NEXT-19 (I-003, I-055): tap the date in the header to pick any day.
  // Past days show what was done; today and later show what is planned. For a
  // future day, everything due before it counts as done, and a line shows how
  // much is due from today to then. Reads only; all text is set as text.

  let dialog;
  let grid;
  let monthLabel;
  let panel;
  let shownMonth;   // Date: first of the month in the grid
  let selected;     // "YYYY-MM-DD"

  const state = function () { return window.CorelinkState; };
  const keyOf = function (date) { return state().localDateKey(date); };
  const dateOf = function (key) { return state().dateFromLocalDateKey(key); };

  function completedOn(iso, dateKey) {
    const date = iso ? new Date(iso) : null;
    return Boolean(date && !Number.isNaN(date.getTime()) && keyOf(date) === dateKey);
  }

  // Pure over the stored data: everything about one day.
  function getDay(dateKey, now) {
    const today = keyOf(now || new Date());
    const tasks = state().getRecords("tasks");
    const day = {
      dateKey,
      when: dateKey < today ? "past" : dateKey === today ? "today" : "future",
      done: [],
      planned: [],
      reminders: state().getReminders().filter(function (reminder) { return reminder.dueDate === dateKey; }),
      events: window.CorelinkCalendar ? window.CorelinkCalendar.eventsOn(dateKey) : [],
      habitsDue: 0,
      habitsDone: 0,
      dueBetween: 0
    };
    for (const task of window.CorelinkTasks.getHistory()) {
      if (completedOn(task.completedAt, dateKey)) day.done.push(task);
    }
    for (const task of tasks) {
      if (!task.recurrence) continue;
      const history = (task.recurrence.completionHistory || []).concat(task.completedAt ? [task.completedAt] : []);
      if (history.some(function (iso) { return completedOn(iso, dateKey); })) day.done.push(task);
    }
    if (dateKey >= today) {
      for (const task of tasks) {
        if (window.CorelinkTasks.occursOn(task, dateKey) && !day.done.includes(task)) day.planned.push(task);
        if (dateKey > today && !task.recurrence && !task.completedAt && task.dueDate && task.dueDate >= today && task.dueDate <= dateKey) day.dueBetween += 1;
      }
      day.planned.sort(function (left, right) { return (left.dueTime || "99").localeCompare(right.dueTime || "99"); });
    }
    for (const habit of window.CorelinkHabits.getHabits()) {
      const status = window.CorelinkHabits.getDayStatus(habit.id, dateKey);
      if (status && (status.scheduled || status.completed)) day.habitsDue += 1;
      if (status && status.completed) day.habitsDone += 1;
    }
    return day;
  }

  function hasSomething(dateKey, today) {
    if (dateKey < today) {
      return window.CorelinkTasks.getHistory().some(function (task) { return completedOn(task.completedAt, dateKey); });
    }
    return window.CorelinkCalendar && window.CorelinkCalendar.eventsOn(dateKey).length > 0
      || state().getRecords("tasks").some(function (task) { return window.CorelinkTasks.occursOn(task, dateKey); })
      || state().getReminders().some(function (reminder) { return reminder.dueDate === dateKey; });
  }

  function renderGrid() {
    const today = keyOf(new Date());
    monthLabel.textContent = shownMonth.toLocaleDateString([], { month: "long", year: "numeric" });
    const fragment = document.createDocumentFragment();
    for (const name of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
      const head = document.createElement("span");
      head.className = "day-grid__weekday";
      head.textContent = name.charAt(0);
      head.setAttribute("aria-hidden", "true");
      fragment.appendChild(head);
    }
    const lead = shownMonth.getDay(); // Sunday first (I-059)
    for (let index = 0; index < lead; index += 1) fragment.appendChild(document.createElement("span"));
    const date = new Date(shownMonth);
    while (date.getMonth() === shownMonth.getMonth()) {
      const key = keyOf(date);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "day-grid__day";
      cell.dataset.day = key;
      cell.textContent = String(date.getDate());
      cell.setAttribute("aria-label", date.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }));
      cell.setAttribute("aria-pressed", String(key === selected));
      if (key === today) cell.classList.add("is-today");
      if (key < today) cell.classList.add("is-past");
      if (hasSomething(key, today)) cell.classList.add("has-items");
      fragment.appendChild(cell);
      date.setDate(date.getDate() + 1);
    }
    grid.replaceChildren(fragment);
  }

  function line(text, className) {
    const item = document.createElement("li");
    item.className = className || "";
    item.textContent = text;
    return item;
  }

  function timeText(time) {
    if (!time) return "";
    const [hour, minute] = time.split(":").map(Number);
    return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function section(title, items) {
    const wrap = document.createElement("section");
    wrap.className = "day-panel__section";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("ul");
    list.append(...items);
    wrap.append(heading, list);
    return wrap;
  }

  function renderPanel() {
    const day = getDay(selected);
    const title = document.createElement("h3");
    title.className = "day-panel__title";
    title.textContent = day.when === "today" ? "Today" : dateOf(selected).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
    const parts = [title];

    if (day.events.length) {
      parts.push(section("Calendar", day.events.map(function (event) {
        return line(`${event.title}${event.time ? " · " + timeText(event.time) : " · All day"}`, "day-panel__event");
      })));
    }
    if (day.when !== "past" && day.planned.length + day.reminders.length) {
      const items = day.reminders.map(function (reminder) { return line(`${reminder.title} · Reminder${reminder.dueTime ? " " + timeText(reminder.dueTime) : ""}`); })
        .concat(day.planned.map(function (task) { return line(`${task.title}${task.dueTime ? " · " + timeText(task.dueTime) : ""}`); }));
      parts.push(section("Planned", items));
    }
    if (day.done.length) {
      parts.push(section("Done", day.done.map(function (task) { return line(task.title, "is-done"); })));
    }
    const notes = [];
    if (day.habitsDue) {
      notes.push(day.when === "future"
        ? `${day.habitsDue} habit${day.habitsDue === 1 ? "" : "s"} to do.`
        : `Habits: ${day.habitsDone} of ${day.habitsDue} done.`);
    }
    if (day.when === "future") {
      notes.push(`From today to then: ${day.dueBetween} task${day.dueBetween === 1 ? "" : "s"} due. This day counts everything due before it as done.`);
    }
    if (parts.length === 1) {
      notes.unshift(day.when === "past" ? "Nothing was ticked off this day." : "Nothing planned yet. Tap + to plan ahead.");
    }
    for (const text of notes) {
      const note = document.createElement("p");
      note.className = "day-panel__note";
      note.textContent = text;
      parts.push(note);
    }
    panel.replaceChildren(...parts);
  }

  function select(dateKey) {
    selected = dateKey;
    const date = dateOf(dateKey);
    if (date.getMonth() !== shownMonth.getMonth() || date.getFullYear() !== shownMonth.getFullYear()) {
      shownMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    }
    renderGrid();
    renderPanel();
  }

  function open() {
    const now = new Date();
    shownMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    select(keyOf(now));
    if (!dialog.open) dialog.showModal();
    const current = grid.querySelector('[aria-pressed="true"]');
    if (current) current.focus();
  }

  function moveMonth(step) {
    shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + step, 1);
    renderGrid();
  }

  function initialize() {
    const button = document.getElementById("day-picker-open");
    dialog = document.getElementById("day-dialog");
    if (!button || !dialog || typeof dialog.showModal !== "function") return;
    grid = document.getElementById("day-grid");
    monthLabel = document.getElementById("day-month");
    panel = document.getElementById("day-panel");
    button.addEventListener("click", open);
    document.getElementById("day-dialog-close").addEventListener("click", function () { dialog.close(); });
    document.getElementById("day-prev").addEventListener("click", function () { moveMonth(-1); });
    document.getElementById("day-next").addEventListener("click", function () { moveMonth(1); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    grid.addEventListener("click", function (event) {
      const cell = event.target instanceof Element && event.target.closest("[data-day]");
      if (cell) {
        select(cell.dataset.day);
        const again = grid.querySelector(`[data-day="${cell.dataset.day}"]`);
        if (again) again.focus();
      }
    });
  }

  window.CorelinkDayView = Object.freeze({ getDay });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
