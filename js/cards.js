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

  // Today's event rows by id, so a tap can open the mark popup (NEXT-24).
  const eventRows = new Map();
  document.addEventListener("click", function (click) {
    const button = click.target.closest("[data-event-mark-open]");
    const found = button && eventRows.get(button.dataset.eventMarkOpen);
    if (found) window.CorelinkEventMarks.open(found.event, button.dataset.eventDate, found.chip);
  });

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
    // A card with only a few rows gives them more room (NEXT-22, Ani picked "roomier rows").
    const rowCount = items.filter(function (item) { return !item.classList.contains("preview-group") && !item.classList.contains("preview-now"); }).length;
    card.list.classList.toggle("card-preview--roomy", rowCount > 0 && rowCount <= 4);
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
    card.list.classList.remove("week-grid");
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

  function createMarkableEventRow(event, chip, dateKey) {
    const mark = window.CorelinkEventMarks.getMark(event.id, dateKey);
    const row = createRow(`preview-item--event${mark ? ` preview-item--event-${mark}` : ""}`);
    const name = createOpenButton(event.title, { eventMarkOpen: event.id, eventDate: dateKey });
    name.classList.add("preview-item__event");
    name.setAttribute("aria-label", `${event.title}${mark ? `, marked ${mark}` : ""}. Mark done or missed`);
    row.append(name);
    if (mark === "missed") row.appendChild(createTag("Missed", "preview-item__tag--alert preview-item__tag--missed"));
    row.appendChild(chip);
    eventRows.set(event.id, { event, chip: chip.textContent });
    return row;
  }

  // entries: [{ type: "task", task, status }] from app.js (overdue or due today)
  // reminders: today's active reminders; habits: { done, total } for one summary line
  // One chip on the right says when (Ani, 2026-12-04): Late, Today, Tmrw, a time or a date.
  function createWhenChip(text, kind) {
    const chip = document.createElement("span");
    chip.className = `when-chip when-chip--${kind}`;
    // "10:00 AM": the AM/PM part gets its own span so phones can set it smaller (FIX-10).
    const parts = /^(.*\d)\s+(AM|PM)$/i.exec(text);
    chip.textContent = parts ? parts[1] : text;
    if (parts) {
      const ampm = document.createElement("span");
      ampm.className = "when-chip__ampm";
      ampm.textContent = ` ${parts[2]}`;
      chip.appendChild(ampm);
    }
    return chip;
  }

  // A small grey label that splits a list into groups ("Late", "Today", "Later").
  function createGroupLabel(text, className) {
    const row = createRow(`preview-group${className ? ` ${className}` : ""}`);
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

  // A Google Calendar event (NEXT-07). With a dateKey (Today) it opens a small
  // popup to mark it done or missed (NEXT-24); otherwise it opens in Google Calendar.
  function createEventRow(event, chip, dateKey) {
    if (dateKey && window.CorelinkEventMarks) return createMarkableEventRow(event, chip, dateKey);
    const row = createRow("preview-item--event");
    const name = document.createElement(event.link ? "a" : "span");
    name.className = "preview-item__open preview-item__event";
    name.textContent = event.title;
    if (event.link) {
      name.href = event.link;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
      name.setAttribute("aria-label", `${event.title}, opens in Google Calendar`);
    }
    row.append(name, chip);
    return row;
  }

  // entries: [{ type: "task", task, status }] from app.js (overdue or due today)
  // reminders: today's active reminders; habits: { done, total } for one summary line
  // events: CorelinkCalendar.eventsOn(today), all-day ones (time "") first
  // A Week ahead entry ({ kind, time, item } from CorelinkWeek.dayItems) as a card row.
  function createWeekRow(entry, chip) {
    if (entry.kind === "event") return createEventRow(entry.item, chip);
    if (entry.kind === "task") return createTaskRow(entry.item, entry.item.priority, chip);
    const row = createRow("preview-item--reminder");
    const button = createOpenButton(entry.item.title, { openQuadrant: "today" });
    button.removeAttribute("aria-haspopup");
    row.append(button);
    if (chip) row.appendChild(chip);
    return row;
  }

  // nextUp: CorelinkWeek.getNextUp(), shown only when today has nothing.
  function renderToday(entries, reminders, habits, now, events, nextUp) {
    // Today is a timeline (Ani, 2026-12-06): what slipped sits on top under "Late",
    // then everything with a time in order with a "Now" line, then tasks with no
    // time under "Any time". All-day calendar events sit on top; timed ones join the timeline.
    now = now || new Date();
    const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const late = [];
    const timed = [];
    const untimed = [];
    const allDay = [];
    const todayKey = window.CorelinkState.localDateKey(now);
    eventRows.clear();
    for (const event of events || []) {
      if (!event.time) allDay.push(createEventRow(event, createWhenChip("All day", "event"), todayKey));
      else timed.push({ row: createEventRow(event, createWhenChip(formatTime(event.time), "event"), todayKey), time: event.time });
    }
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
      (timing === "missed" ? late : timed).push({ row, time: reminder.dueTime || "" });
    }
    for (const entry of entries) {
      const isLate = entry.status === "Overdue";
      const done = Boolean(entry.task.recurrence && entry.task.completedAt);
      if (!isLate && !entry.task.dueTime) {
        untimed.push({ row: createTaskRow(entry.task, entry.task.priority, null), done });
        continue;
      }
      const chip = isLate ? createWhenChip("Late", "late") : createWhenChip(formatTime(entry.task.dueTime), "today");
      const row = createTaskRow(entry.task, entry.task.priority, chip);
      (isLate ? late : timed).push({ row, time: entry.task.dueTime || "" });
    }
    const byTime = function (left, right) {
      if (!left.time !== !right.time) return left.time ? -1 : 1;
      return left.time.localeCompare(right.time);
    };
    late.sort(byTime);
    timed.sort(byTime);
    const rows = [...allDay];
    if (late.length) rows.push(createGroupLabel("Late", "preview-group--late"), ...late.map(function (item) { return item.row; }));
    const nowLine = createRow("preview-group preview-now");
    nowLine.setAttribute("aria-hidden", "true");
    nowLine.textContent = "Now";
    let placed = false;
    for (const item of timed) {
      if (!placed && item.time && item.time > nowTime) {
        rows.push(nowLine);
        placed = true;
      }
      rows.push(item.row);
    }
    if (!placed && timed.length) rows.push(nowLine);
    if (untimed.length) {
      // Tasks due today with no time follow the timeline, open ones first.
      if (rows.length) rows.push(createGroupLabel("Any time"));
      untimed.sort(function (left, right) { return Number(left.done) - Number(right.done); });
      rows.push(...untimed.map(function (item) { return item.row; }));
    }
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.className = "preview-empty";
      empty.textContent = nextUp && nextUp.length ? "A clear day so far." : "A clear day. Tap + to add something.";
      rows.push(empty);
      if (nextUp && nextUp.length) {
        // An empty Today still says what is coming (Ani, 2026-12-06).
        rows.push(createGroupLabel("Next up", "preview-group--next"));
        for (const entry of nextUp) {
          // The time part steps aside on phones, leaving the day.
          const chip = createWhenChip(entry.day.weekday, entry.day.shortLabel === "Tmrw" ? "tomorrow" : "later");
          if (entry.time) {
            const time = document.createElement("span");
            time.className = "when-chip__time";
            time.textContent = ` ${formatTime(entry.time)}`;
            chip.appendChild(time);
          }
          rows.push(createWeekRow(entry, chip));
        }
      }
    }
    show("today", rows, "All caught up for today.");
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
    show("todo", oneOff, "All caught up. Tap + to plan ahead.");
    show("todo-repeat", repeating, "No repeating tasks yet.");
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
    show("habits", rows, "Start a habit with +. Small and daily works best.");
    renderHabitsProgress(habits, today);
  }

  // "2 of 3" with a small bar in the Habits card header (I-056; it used to sit in Today).
  function renderHabitsProgress(habits, today) {
    const box = document.getElementById("habits-progress");
    if (!box) return;
    let done = 0;
    let total = 0;
    for (const habit of habits) {
      const status = window.CorelinkHabits.getDayStatus(habit.id, today);
      if (status.scheduled || status.completed) total += 1;
      if (status.completed) done += 1;
    }
    box.hidden = total === 0;
    box.setAttribute("aria-label", `${done} of ${total} habits done today`);
    box.querySelector(".habits-progress__fill").style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
    box.querySelector(".habits-progress__count").textContent = `${done} of ${total}`;
  }

  // days: CorelinkWeek.getWeek() → 7 days from tomorrow, each with events, tasks and reminders.
  // Week ahead is a week, not a second list (Ani, 2026-12-06): seven day
  // columns side by side when the card is wide, seven slim rows on phones.
  // Each day lists all its things and scrolls inside itself (Ani, 2026-12-06);
  // tapping a day opens that day's plan alone.
  function renderWeek(days) {
    const card = getCard("week");
    if (!card) return;
    const columns = days.map(function (day, index) {
      const entries = window.CorelinkWeek.dayItems(day);
      const column = document.createElement("li");
      column.className = "week-col";
      column.dataset.weekDay = day.dateKey;
      if (!entries.length) column.classList.add("week-col--free");
      if (index === 0) column.classList.add("week-col--next");
      const date = window.CorelinkState.dateFromLocalDateKey(day.dateKey);
      const weekday = date.getDay();
      if (weekday === 0 || weekday === 6) column.classList.add("week-col--weekend");

      const head = document.createElement("button");
      head.type = "button";
      head.className = "week-col__head";
      head.setAttribute("aria-haspopup", "dialog");
      const name = document.createElement("span");
      name.className = "week-col__day";
      name.textContent = index === 0 ? "Tmrw" : date.toLocaleDateString([], { weekday: "short" });
      const number = document.createElement("span");
      number.className = "week-col__date";
      number.textContent = String(date.getDate());
      head.append(name, number);
      column.appendChild(head);

      const items = document.createElement("div");
      items.className = "week-col__items";
      for (const entry of entries) {
        const item = document.createElement("span");
        item.className = `week-chip week-chip--${entry.kind}`;
        if (entry.time) {
          const time = document.createElement("span");
          time.className = "week-chip__time";
          time.textContent = formatTime(entry.time);
          item.appendChild(time);
        }
        const title = document.createElement("span");
        title.className = "week-chip__title";
        title.textContent = entry.item.title;
        item.appendChild(title);
        items.appendChild(item);
      }
      column.appendChild(items);
      head.setAttribute("aria-label", `${day.label}: ${entries.length
        ? entries.map(function (entry) { return entry.time ? `${entry.item.title} at ${formatTime(entry.time)}` : entry.item.title; }).join(", ")
        : "nothing planned"}`);
      return column;
    });
    columns.forEach(function (column, index) { column.style.setProperty("--i", index); });
    card.list.replaceChildren(...columns);
    card.list.classList.add("week-grid");
    // Columns rise in one after another the first time only, not on each refresh (I-057).
    if (!card.list.dataset.shown) {
      card.list.dataset.shown = "true";
      card.list.classList.add("week-grid--intro");
      setTimeout(function () { card.list.classList.remove("week-grid--intro"); }, 1000);
    }
    const range = document.getElementById("week-dates");
    if (range && days.length) {
      const first = window.CorelinkState.dateFromLocalDateKey(days[0].dateKey);
      const last = window.CorelinkState.dateFromLocalDateKey(days[days.length - 1].dateKey);
      range.textContent = `${formatShortDate(days[0].dateKey)} – ${last.getMonth() === first.getMonth() ? last.getDate() : formatShortDate(days[days.length - 1].dateKey)}`;
    }
    card.list.setAttribute("aria-busy", "false");
    card.more.hidden = true;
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
