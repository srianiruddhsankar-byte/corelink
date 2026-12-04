(function () {
  "use strict";

  // Short item lists shown inside the four dashboard cards.
  // Each list shows as many items as fit; the rest are counted in "+N more".
  // Clicks and ticks are handled by app.js through the data-* attributes set here.

  const PRIORITIES = ["High", "Normal", "Low"];
  const CARD_NAMES = ["today", "todo", "todo-repeat", "habits", "notes"];
  const cards = {};
  let resizeObserver = null;

  function getCard(name) {
    if (!cards[name]) {
      const list = document.getElementById(`${name}-preview`);
      const more = document.querySelector(`[data-card-more="${name}"]`);
      if (!list || !more) return null;
      cards[name] = { list, more };
      if (resizeObserver) resizeObserver.observe(list);
    }
    return cards[name];
  }

  function createRow(className) {
    const row = document.createElement("li");
    row.className = `preview-item${className ? ` ${className}` : ""}`;
    return row;
  }

  function createCheckbox(label, checked, disabled, data) {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "preview-item__check";
    checkbox.checked = checked;
    checkbox.disabled = disabled;
    checkbox.setAttribute("aria-label", label);
    Object.assign(checkbox.dataset, data);
    return checkbox;
  }

  function createOpenButton(text, data) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preview-item__open";
    button.setAttribute("aria-haspopup", "dialog");
    button.textContent = text;
    Object.assign(button.dataset, data);
    return button;
  }

  function createTag(text, className) {
    const tag = document.createElement("span");
    tag.className = `preview-item__tag${className ? ` ${className}` : ""}`;
    tag.textContent = text;
    return tag;
  }

  // Priority mark that stays visible at every width (text tags hide on phones):
  // High = red "!", Normal = amber dot, Low = grey ring.
  function createPriorityBadge(priority) {
    const level = PRIORITIES.includes(priority) ? priority : "Normal";
    const badge = document.createElement("span");
    badge.className = `priority-badge priority-badge--${level.toLowerCase()}`;
    badge.textContent = level === "High" ? "!" : "";
    badge.title = `${level} priority`;
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", `${level} priority`);
    return badge;
  }

  function fit(name) {
    const card = getCard(name);
    if (!card) return;
    const items = [...card.list.querySelectorAll(":scope > .preview-item:not(.preview-item--pinned)")];
    items.forEach(function (item) { item.hidden = false; });
    card.more.hidden = true;
    if (card.list.clientHeight === 0 || card.list.scrollHeight <= card.list.clientHeight + 1) return;

    card.more.hidden = false;
    let hiddenCount = 0;
    for (let index = items.length - 1; index >= 0; index -= 1) {
      if (card.list.scrollHeight <= card.list.clientHeight + 1) break;
      items[index].hidden = true;
      hiddenCount += 1;
    }
    if (hiddenCount === 0) {
      card.more.hidden = true;
      return;
    }
    card.more.textContent = hiddenCount === items.length
      ? `Show ${hiddenCount} ${hiddenCount === 1 ? "item" : "items"}`
      : `+${hiddenCount} more`;
  }

  function show(name, rows, emptyText) {
    const card = getCard(name);
    if (!card) return;
    if (rows.length === 0) {
      const empty = document.createElement("li");
      empty.className = "preview-empty";
      empty.textContent = emptyText;
      rows = [empty];
    }
    card.list.replaceChildren(...rows);
    card.list.setAttribute("aria-busy", "false");
    fit(name);
  }

  function showMessage(name, message) {
    show(name, [], message);
  }

  function formatShortDate(dateKey) {
    const date = window.CorelinkState.dateFromLocalDateKey(dateKey);
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function formatTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  // entries: [{ type: "task", task, status }] from app.js (overdue or due today)
  // reminders: today's active reminders; habits: { done, total } for one summary line
  function renderToday(entries, reminders, habits) {
    const open = [];
    const done = [];
    for (const reminder of reminders) {
      const row = createRow("preview-item--reminder");
      const title = document.createElement("span");
      title.className = "preview-item__text";
      title.textContent = reminder.title;
      row.append(
        createCheckbox(`Complete reminder: ${reminder.title}`, false, false, { reminderComplete: reminder.id }),
        title,
        createTag(reminder.dueTime ? formatTime(reminder.dueTime) : "Reminder", `preview-item__tag--${window.CorelinkState.getReminderTiming(reminder)}`)
      );
      open.push(row);
    }
    for (const entry of entries) {
      const name = entry.task.title;
      const completed = Boolean(entry.task.recurrence && entry.task.completedAt);
      const row = createRow(`${completed ? "preview-item--done" : ""}${entry.status === "Overdue" ? " preview-item--overdue" : ""}`);
      row.append(
        createCheckbox(completed ? `${name} done today, untick to undo` : `Complete task: ${name}`, completed, false, { todayTaskComplete: "true", taskId: entry.task.id }),
        createOpenButton(name, { taskOpen: "true", taskId: entry.task.id })
      );
      row.appendChild(createPriorityBadge(entry.task.priority));
      row.dataset.priority = (entry.task.priority || "Normal").toLowerCase();
      if (entry.status === "Overdue") row.appendChild(createTag("Overdue", "preview-item__tag--alert"));
      (completed ? done : open).push(row);
    }
    const rows = open.concat(done);
    if (habits && habits.total) {
      // Pinned: always visible, "+N more" hides other rows first.
      const row = createRow("preview-item--habits preview-item--pinned");
      const button = createOpenButton(`Habits: ${habits.done} of ${habits.total} done`, { openQuadrant: "habits" });
      button.removeAttribute("aria-haspopup");
      row.appendChild(button);
      rows.push(row);
    }
    show("today", rows, "Nothing due today.");
  }

  // sections: CorelinkTasks.getSections() → { overdue, today, upcoming, noDueDate } by priority
  // filter: all | overdue | today | tomorrow | upcoming | priority (Ani, 2026-12-04)
  // One-off tasks fill the top half of the card, repeating tasks the bottom half.
  function renderTodo(sections, filter) {
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = window.CorelinkState.localDateKey(tomorrowDate);
    let entries = [];
    for (const section of ["overdue", "today", "upcoming", "noDueDate"]) {
      for (const priority of PRIORITIES) {
        for (const task of (sections[section] && sections[section][priority]) || []) {
          entries.push({ task, section, priority });
        }
      }
    }
    const keep = {
      overdue: function (entry) { return entry.section === "overdue"; },
      today: function (entry) { return entry.section === "today"; },
      tomorrow: function (entry) { return entry.task.dueDate === tomorrow; },
      upcoming: function (entry) { return entry.section === "upcoming"; }
    }[filter];
    if (keep) entries = entries.filter(keep);
    if (filter === "priority") {
      entries.sort(function (left, right) { return PRIORITIES.indexOf(left.priority) - PRIORITIES.indexOf(right.priority); });
    }

    function toRow(entry) {
      const task = entry.task;
      const completed = Boolean(task.recurrence && task.completedAt);
      const row = createRow(`${completed ? "preview-item--done" : ""}${entry.section === "overdue" ? " preview-item--overdue" : ""}`);
      row.append(
        createCheckbox(completed ? `${task.title} done today, untick to undo` : `Complete task: ${task.title}`, completed, false, { todayTaskComplete: "true", taskId: task.id }),
        createOpenButton(task.title, { taskOpen: "true", taskId: task.id }),
        createPriorityBadge(entry.priority)
      );
      row.dataset.priority = entry.priority.toLowerCase();
      let due = "";
      if (entry.section === "overdue") due = "Overdue";
      else if (entry.section === "today") due = task.dueTime ? formatTime(task.dueTime) : "Today";
      else if (task.dueDate === tomorrow) due = "Tomorrow";
      else if (task.dueDate) due = formatShortDate(task.dueDate);
      if (due) row.appendChild(createTag(due, entry.section === "overdue" ? "preview-item__tag--alert" : ""));
      return row;
    }
    const emptyText = { all: "No tasks.", overdue: "Nothing overdue.", today: "Nothing due today.", tomorrow: "Nothing due tomorrow.", upcoming: "Nothing upcoming.", priority: "No tasks." }[filter] || "No tasks.";
    show("todo", entries.filter(function (entry) { return !entry.task.recurrence; }).map(toRow), emptyText);
    show("todo-repeat", entries.filter(function (entry) { return entry.task.recurrence; }).map(toRow), "No repeating tasks.");
  }

  function renderHabits(habits, today) {
    const rows = habits.map(function (habit) {
      const status = window.CorelinkHabits.getDayStatus(habit.id, today);
      const row = createRow(status.completed ? "preview-item--done" : "");
      row.append(
        createCheckbox(
          status.completed ? `${habit.name} done today, uncheck to undo` : status.scheduled ? `Complete habit: ${habit.name}` : `${habit.name} is not scheduled today`,
          status.completed,
          !status.scheduled && !status.completed,
          { habitComplete: "true", habitId: habit.id }
        ),
        createOpenButton(habit.name, { habitOpen: "true", habitId: habit.id })
      );
      const streak = window.CorelinkHabits.getStreaks(habit.id).current;
      if (streak > 0) row.appendChild(createTag(`${streak}-day streak`));
      else if (!status.scheduled) row.appendChild(createTag("Not today"));
      return row;
    });
    show("habits", rows, "No habits yet.");
  }

  function renderNotes(notes) {
    const rows = notes.map(function (note) {
      const row = createRow("preview-item--note");
      const button = createOpenButton("", { noteId: note.id });
      const title = document.createElement("span");
      title.className = "preview-item__title";
      title.textContent = window.CorelinkNotes.getDisplayTitle(note);
      button.appendChild(title);
      if (note.title && note.title.trim()) {
        const snippet = document.createElement("span");
        snippet.className = "preview-item__snippet";
        snippet.textContent = note.content.replace(/\s+/g, " ").trim();
        button.appendChild(snippet);
      }
      row.appendChild(button);
      if (note.pinned) row.appendChild(createTag("Pinned", "preview-item__tag--accent"));
      return row;
    });
    show("notes", rows, "No notes yet.");
  }

  function initialize() {
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(function (entries) {
        for (const entry of entries) {
          const name = CARD_NAMES.find(function (key) { return cards[key] && cards[key].list === entry.target; });
          if (name) fit(name);
        }
      });
    } else {
      window.addEventListener("resize", function () { CARD_NAMES.forEach(fit); });
    }
    CARD_NAMES.forEach(getCard);
  }

  window.CorelinkCards = Object.freeze({
    initialize,
    renderToday,
    renderTodo,
    renderHabits,
    renderNotes,
    showMessage
  });
})();
