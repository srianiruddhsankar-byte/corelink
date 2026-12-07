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

  // Returns 7 days: [{ dateKey, label, shortLabel, weekday, events, tasks, reminders }], tomorrow first.
  // count: 7 (Week ahead, default) or 31 (Month ahead).
  function getWeek(now, count) {
    const currentTime = now === undefined ? new Date() : now;
    const state = window.CorelinkState;
    const days = [];
    for (let offset = 1; offset <= (count || 7); offset += 1) {
      const date = addDays(currentTime, offset);
      days.push({
        dateKey: state.localDateKey(date),
        label: offset === 1 ? "Tomorrow" : date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }),
        shortLabel: offset === 1 ? "Tmrw" : `${date.toLocaleDateString([], { weekday: "short" })} ${date.getDate()}`,
        weekday: offset === 1 ? "Tmrw" : date.toLocaleDateString([], { weekday: "short" }),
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

  // One day's items in time order (NEXT-07 finish): all-day events first, then
  // events, reminders and tasks by time, then tasks with no time.
  // Each: { kind: "event" | "reminder" | "task", time, item }.
  function dayItems(day) {
    const list = [];
    for (const event of day.events || []) list.push({ kind: "event", time: event.time, item: event });
    for (const reminder of day.reminders) list.push({ kind: "reminder", time: reminder.dueTime || "", item: reminder });
    for (const task of day.tasks) list.push({ kind: "task", time: task.dueTime || "", item: task });
    const rank = function (entry) { return entry.kind === "event" && !entry.time ? 0 : entry.time ? 1 : 2; };
    return list.sort(function (left, right) {
      return rank(left) - rank(right) || left.time.localeCompare(right.time);
    });
  }

  // The first few things coming up after today, for an empty Today card.
  function getNextUp(days, limit) {
    const found = [];
    for (const day of days) {
      for (const entry of dayItems(day)) {
        if (found.length >= limit) return found;
        found.push(Object.assign({ day }, entry));
      }
    }
    return found;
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

  // Tasks keep their tick box in the schedule; events never get one (FIX-13).
  function createTaskItem(task) {
    const row = document.createElement("div");
    row.className = "week-row";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "preview-item__check";
    check.setAttribute("aria-label", `Complete task: ${task.title}`);
    check.dataset.todayTaskComplete = "true";
    check.dataset.taskId = task.id;
    row.append(check, createItem("task", task.title, task.dueTime, { taskOpen: "true", taskId: task.id }));
    return row;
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
    when.textContent = !event.time ? "All day" : event.endTime ? `${formatTime(event.time)} – ${formatTime(event.endTime)}` : formatTime(event.time);
    item.append(name, when);
    return item;
  }

  // The popup: every day of the week, each with its own "+ Add". The month
  // view (Ani, 2026-12-06) lists only days with something on them.
  function renderDetail(list, days, onlyBusy) {
    if (!list) return;
    const fragment = document.createDocumentFragment();
    for (const day of days) {
      if (onlyBusy && !dayItems(day).length) continue;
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
      for (const entry of dayItems(day)) {
        if (entry.kind === "event") items.appendChild(createEventItem(entry.item));
        else if (entry.kind === "reminder") items.appendChild(createItem("reminder", entry.item.title, entry.item.dueTime, { openQuadrant: "today" }));
        else items.appendChild(createTaskItem(entry.item));
      }
      if (!items.children.length) {
        const empty = document.createElement("p");
        empty.className = "week-day__empty";
        empty.textContent = "Free day.";
        items.appendChild(empty);
      }
      section.appendChild(items);
      fragment.appendChild(section);
    }
    if (!fragment.children.length) {
      const empty = document.createElement("p");
      empty.className = "week-day__empty";
      empty.textContent = "Nothing in the next 31 days. Enjoy the space.";
      fragment.appendChild(empty);
    }
    list.replaceChildren(fragment);
    list.setAttribute("aria-busy", "false");
  }

  window.CorelinkWeek = Object.freeze({ getWeek, dayItems, getNextUp, renderDetail, createEventItem });
})();
