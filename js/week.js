(function () {
  "use strict";

  // Week ahead (NEXT-12, docs/card-roles.md): a view over the next 7 days,
  // starting tomorrow. It holds nothing of its own: tasks with a due date and
  // reminders, grouped by day, plus Google Calendar events (NEXT-07).

  const PRIORITY_ORDER = { High: 0, Normal: 1, Low: 2 };

  function addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
  }

  // Returns 7 days: [{ dateKey, label, tasks, reminders }], tomorrow first.
  function getWeek(now) {
    const currentTime = now === undefined ? new Date() : now;
    const state = window.CorelinkState;
    const days = [];
    for (let offset = 1; offset <= 7; offset += 1) {
      const date = addDays(currentTime, offset);
      days.push({
        dateKey: state.localDateKey(date),
        label: offset === 1 ? "Tomorrow" : date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }),
        shortLabel: offset === 1 ? "Tmrw" : `${date.toLocaleDateString([], { weekday: "short" })} ${date.getDate()}`,
        events: window.CorelinkCalendar ? window.CorelinkCalendar.eventsOn(state.localDateKey(date)) : [],
        tasks: [],
        reminders: []
      });
    }
    const byKey = Object.fromEntries(days.map(function (day) { return [day.dateKey, day]; }));

    const sections = window.CorelinkTasks.getSections(currentTime);
    for (const priority of Object.keys(PRIORITY_ORDER)) {
      for (const task of sections.upcoming[priority] || []) {
        if (byKey[task.dueDate]) byKey[task.dueDate].tasks.push(task);
      }
    }
    for (const reminder of state.getActiveReminders(currentTime)) {
      if (byKey[reminder.dueDate]) byKey[reminder.dueDate].reminders.push(reminder);
    }
    for (const day of days) {
      day.tasks.sort(function (left, right) {
        return (left.dueTime || "99").localeCompare(right.dueTime || "99")
          || PRIORITY_ORDER[left.priority || "Normal"] - PRIORITY_ORDER[right.priority || "Normal"];
      });
      day.reminders.sort(function (left, right) {
        return (left.dueTime || "99").localeCompare(right.dueTime || "99");
      });
    }
    return days;
  }

  function formatTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function createItem(kind, title, time, data) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `week-item week-item--${kind}`;
    Object.assign(item.dataset, data);
    const name = document.createElement("span");
    name.className = "week-item__title";
    name.textContent = title;
    item.appendChild(name);
    const when = document.createElement("span");
    when.className = "week-item__when";
    when.textContent = kind === "reminder" ? `Reminder${time ? ` · ${formatTime(time)}` : ""}` : time ? formatTime(time) : "";
    if (when.textContent) item.appendChild(when);
    return item;
  }

  function createEventItem(event) {
    const item = document.createElement(event.link ? "a" : "div");
    item.className = "week-item week-item--event";
    if (event.link) {
      item.href = event.link;
      item.target = "_blank";
      item.rel = "noopener noreferrer";
    }
    const name = document.createElement("span");
    name.className = "week-item__title";
    name.textContent = event.title;
    const when = document.createElement("span");
    when.className = "week-item__when";
    when.textContent = event.time ? formatTime(event.time) : "All day";
    item.append(name, when);
    return item;
  }

  // The popup: every day of the week, each with its own "+ Add".
  function renderDetail(list, days) {
    if (!list) return;
    const fragment = document.createDocumentFragment();
    for (const day of days) {
      const section = document.createElement("section");
      section.className = "week-day";
      const header = document.createElement("div");
      header.className = "week-day__header";
      const heading = document.createElement("h3");
      heading.textContent = day.label;
      const add = document.createElement("button");
      add.type = "button";
      add.className = "week-day__add";
      add.dataset.weekAdd = day.dateKey;
      add.setAttribute("aria-haspopup", "dialog");
      add.setAttribute("aria-label", `Add task for ${day.label}`);
      add.textContent = "+ Add";
      header.append(heading, add);
      section.appendChild(header);
      const items = document.createElement("div");
      items.className = "week-day__items";
      for (const event of day.events) items.appendChild(createEventItem(event));
      for (const reminder of day.reminders) {
        items.appendChild(createItem("reminder", reminder.title, reminder.dueTime, { openQuadrant: "today" }));
      }
      for (const task of day.tasks) {
        items.appendChild(createItem("task", task.title, task.dueTime, { taskOpen: "true", taskId: task.id }));
      }
      if (!items.children.length) {
        const empty = document.createElement("p");
        empty.className = "week-day__empty";
        empty.textContent = "Nothing planned.";
        items.appendChild(empty);
      }
      section.appendChild(items);
      fragment.appendChild(section);
    }
    list.replaceChildren(fragment);
    list.setAttribute("aria-busy", "false");
  }

  window.CorelinkWeek = Object.freeze({ getWeek, renderDetail, createEventItem });
})();
