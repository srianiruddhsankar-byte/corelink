(function () {
  "use strict";

  // Short item lists shown inside the four dashboard cards.
  // Each list shows as many items as fit; the rest are counted in "+N more".
  // Clicks and ticks are handled by app.js through the data-* attributes set here.

  const PRIORITIES = ["High", "Normal", "Low"];
  const CARD_NAMES = ["today", "todo", "todo-repeat", "habits", "week"];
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
      if (!items[index].classList.contains("preview-group")) hiddenCount += 1;
    }
    if (hiddenCount === 0) {
      card.more.hidden = true;
      return;
    }
    // A group label with nothing visible under it is hidden too, then any room
    // that frees up is filled again with the next rows.
    function hideTrailingLabels() {
      for (let index = items.length - 1; index >= 0; index -= 1) {
        if (items[index].hidden) continue;
        if (!items[index].classList.contains("preview-group")) break;
        items[index].hidden = true;
      }
    }
    hideTrailingLabels();
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].hidden) continue;
      // A label only comes back together with the row under it.
      const batch = items[index].classList.contains("preview-group") && items[index + 1]
        ? [items[index], items[index + 1]]
        : [items[index]];
      batch.forEach(function (item) { item.hidden = false; });
      if (card.list.scrollHeight > card.list.clientHeight + 1) {
        batch.forEach(function (item) { item.hidden = true; });
        break;
      }
      index += batch.length - 1;
    }
    hideTrailingLabels();
    hiddenCount = items.filter(function (item) { return item.hidden && !item.classList.contains("preview-group"); }).length;
    const taskCount = items.filter(function (item) { return !item.classList.contains("preview-group"); }).length;
    card.more.textContent = hiddenCount === taskCount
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
  // One chip on the right says when (Ani, 2026-12-04): Late, Today, Tmrw, a time or a date.
  function createWhenChip(text, kind) {
    const chip = document.createElement("span");
    chip.className = `when-chip when-chip--${kind}`;
    chip.textContent = text;
    return chip;
  }

  // A small grey label that splits a list into groups ("Late", "Today", "Later").
  function createGroupLabel(text) {
    const row = createRow("preview-group");
    row.textContent = text;
    row.setAttribute("aria-hidden", "true");
    return row;
  }

  // Priority shows only as the row's coloured left edge.
  function createTaskRow(task, priority, chip) {
    const completed = Boolean(task.recurrence && task.completedAt);
    const row = createRow(completed ? "preview-item--done" : "");
    row.dataset.priority = (priority || "Normal").toLowerCase();
    row.append(
      createCheckbox(completed ? `${task.title} done today, untick to undo` : `Complete task: ${task.title}`, completed, false, { todayTaskComplete: "true", taskId: task.id }),
      createOpenButton(task.title, { taskOpen: "true", taskId: task.id })
    );
    if (chip) row.appendChild(chip);
    return row;
  }

  // entries: [{ type: "task", task, status }] from app.js (overdue or due today)
  // reminders: today's active reminders; habits: { done, total } for one summary line
  function renderToday(entries, reminders, progress) {
    // Two groups so the eye lands on what slipped first (Ani, 2026-12-05):
    // "Late" (missed reminders, overdue tasks), then "Today" in time order,
    // untimed tasks after timed ones, and finished repeats last.
    const late = [];
    const today = [];
    const done = [];
    for (const reminder of reminders) {
      const row = createRow("preview-item--reminder");
      const title = document.createElement("span");
      title.className = "preview-item__text";
      title.textContent = reminder.title;
      const timing = window.CorelinkState.getReminderTiming(reminder);
      row.append(
        createCheckbox(`Complete reminder: ${reminder.title}`, false, false, { reminderComplete: reminder.id }),
        title,
        createWhenChip(reminder.dueTime ? formatTime(reminder.dueTime) : "Today", timing === "missed" ? "late" : timing === "soon" ? "soon" : "today")
      );
      (timing === "missed" ? late : today).push({ row, time: reminder.dueTime || "" });
    }
    for (const entry of entries) {
      const isLate = entry.status === "Overdue";
      const chip = isLate ? createWhenChip("Late", "late")
        : entry.task.dueTime ? createWhenChip(formatTime(entry.task.dueTime), "today") : null;
      const row = createTaskRow(entry.task, entry.task.priority, chip);
      const item = { row, time: entry.task.dueTime || "" };
      if (row.classList.contains("preview-item--done")) done.push(item);
      else (isLate ? late : today).push(item);
    }
    const byTime = function (left, right) {
      if (!left.time !== !right.time) return left.time ? -1 : 1;
      return left.time.localeCompare(right.time);
    };
    late.sort(byTime);
    today.sort(byTime);
    const rows = [];
    if (late.length) rows.push(createGroupLabel("Late"), ...late.map(function (item) { return item.row; }));
    if (today.length || done.length) {
      if (late.length) rows.push(createGroupLabel("Today"));
      rows.push(...today.concat(done).map(function (item) { return item.row; }));
    }
    if (progress && progress.total) {
      // Pinned footer: always visible, "+N more" hides other rows first.
      const row = createRow("preview-item--progress preview-item--pinned");
      const button = createOpenButton("", { openQuadrant: "today" });
      button.removeAttribute("aria-haspopup");
      button.setAttribute("aria-label", `Today: ${progress.done} of ${progress.total} done. Open Today`);
      const label = document.createElement("span");
      label.className = "today-footer__label";
      label.textContent = "Done";
      const track = document.createElement("span");
      track.className = "today-footer__track";
      const fill = document.createElement("span");
      fill.className = "today-footer__fill";
      fill.style.width = `${Math.round((progress.done / progress.total) * 100)}%`;
      track.appendChild(fill);
      const count = document.createElement("span");
      count.className = "today-footer__count";
      count.textContent = `${progress.done} of ${progress.total}`;
      button.append(label, track, count);
      row.appendChild(button);
      rows.push(row);
    }
    show("today", rows, "Nothing due today.");
  }

  // sections: CorelinkTasks.getSections() → { overdue, today, upcoming, noDueDate } by priority
  // One-off tasks and repeating tasks get their own half of the card; one-off tasks
  // are grouped under small "Late", "Today" and "Later" labels.
  function renderTodo(sections) {
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = window.CorelinkState.localDateKey(tomorrowDate);
    const entries = [];
    for (const section of ["overdue", "today", "upcoming", "noDueDate"]) {
      for (const priority of PRIORITIES) {
        for (const task of (sections[section] && sections[section][priority]) || []) {
          entries.push({ task, section, priority });
        }
      }
    }

    function chipFor(entry) {
      const task = entry.task;
      if (entry.section === "overdue") return createWhenChip("Late", "late");
      if (entry.section === "today") return createWhenChip(task.dueTime ? formatTime(task.dueTime) : "Today", "today");
      if (task.dueDate === tomorrow) return createWhenChip("Tmrw", "tomorrow");
      if (task.dueDate) return createWhenChip(formatShortDate(task.dueDate), "later");
      return null;
    }

    const groupNames = { overdue: "Late", today: "Today", upcoming: "Later", noDueDate: "Later" };
    const oneOff = [];
    let group = "";
    for (const entry of entries) {
      if (entry.task.recurrence) continue;
      if (groupNames[entry.section] !== group) {
        group = groupNames[entry.section];
        oneOff.push(createGroupLabel(group));
      }
      oneOff.push(createTaskRow(entry.task, entry.priority, chipFor(entry)));
    }
    const repeating = entries.filter(function (entry) { return entry.task.recurrence; }).map(function (entry) {
      return createTaskRow(entry.task, entry.priority, chipFor(entry));
    });
    show("todo", oneOff, "No tasks.");
    show("todo-repeat", repeating, "No repeating tasks.");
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
      if (streak > 0) row.appendChild(window.CorelinkHabitCalendar.flame(streak));
      else if (!status.scheduled) row.appendChild(createTag("Not today"));
      return row;
    });
    show("habits", rows, "No habits yet.");
  }

  // days: CorelinkWeek.getWeek() → 7 days from tomorrow, each with tasks and reminders.
  // Rows come in date order; the chip on the right names the day (as in To-do),
  // so it still reads on phones, where group labels are hidden. Times show in the popup.
  function renderWeek(days) {
    const rows = [];
    for (const day of days) {
      const kind = day.shortLabel === "Tmrw" ? "tomorrow" : "later";
      for (const reminder of day.reminders) {
        const row = createRow("preview-item--reminder");
        const button = createOpenButton(reminder.title, { openQuadrant: "today" });
        button.removeAttribute("aria-haspopup");
        row.append(button, createWhenChip(day.shortLabel, kind));
        rows.push(row);
      }
      for (const task of day.tasks) rows.push(createTaskRow(task, task.priority, createWhenChip(day.shortLabel, kind)));
    }
    show("week", rows, "Nothing in the next 7 days.");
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
    renderWeek,
    showMessage
  });
})();
