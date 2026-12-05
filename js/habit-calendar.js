// Habit popup calendar with three views: this week, a month you can page through, and a year grid.
(function () {
  "use strict";

  const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
  let view = "week";
  let monthOffset = 0;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function addDays(date, amount) {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
  }

  // Status for any day: completed, scheduled (missed), unscheduled, or none (future or before start).
  function statusFor(entries, date, todayKey) {
    const key = window.CorelinkState.localDateKey(date);
    const entry = entries.get(key);
    if (!entry || key > todayKey) return { key, status: "none" };
    return { key, status: entry.status };
  }

  function dayBox(entries, date, todayKey, showNumber) {
    const info = statusFor(entries, date, todayKey);
    const box = el("li", `habit-cal__box habit-cal__box--${info.status}`, showNumber ? String(date.getDate()) : undefined);
    if (info.key === todayKey) box.classList.add("habit-cal__box--today");
    const label = `${date.toLocaleDateString([], { dateStyle: "medium" })}: ${info.status === "completed" ? "done" : info.status === "scheduled" ? "missed" : "not scheduled"}`;
    box.title = label;
    box.setAttribute("aria-label", label);
    return box;
  }

  function weekdayRow() {
    const row = el("div", "habit-cal__weekdays");
    row.setAttribute("aria-hidden", "true");
    for (const name of WEEKDAYS) row.appendChild(el("span", "", name));
    return row;
  }

  function renderWeek(entries, today, todayKey) {
    const grid = el("ol", "habit-cal__grid habit-cal__grid--week");
    grid.setAttribute("aria-label", "This week");
    const start = addDays(today, -today.getDay());
    for (let i = 0; i < 7; i += 1) grid.appendChild(dayBox(entries, addDays(start, i), todayKey, true));
    return [weekdayRow(), grid];
  }

  function renderMonth(entries, today, todayKey, habit) {
    const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const startMonth = window.CorelinkState.dateFromLocalDateKey(habit.startDate);
    const nav = el("div", "habit-cal__nav");
    const prev = el("button", "habit-cal__step", "‹");
    prev.type = "button";
    prev.dataset.habitCalStep = "-1";
    prev.setAttribute("aria-label", "Previous month");
    prev.disabled = first <= new Date(startMonth.getFullYear(), startMonth.getMonth(), 1);
    const next = el("button", "habit-cal__step", "›");
    next.type = "button";
    next.dataset.habitCalStep = "1";
    next.setAttribute("aria-label", "Next month");
    next.disabled = monthOffset >= 0;
    nav.append(prev, el("span", "habit-cal__title", first.toLocaleDateString([], { month: "long", year: "numeric" })), next);

    const grid = el("ol", "habit-cal__grid habit-cal__grid--month");
    grid.setAttribute("aria-label", "Month");
    for (let blank = 0; blank < first.getDay(); blank += 1) {
      const gap = el("li", "habit-cal__blank");
      gap.setAttribute("aria-hidden", "true");
      grid.appendChild(gap);
    }
    for (let day = first; day.getMonth() === first.getMonth(); day = addDays(day, 1)) {
      grid.appendChild(dayBox(entries, day, todayKey, true));
    }
    return [nav, weekdayRow(), grid];
  }

  function renderYear(entries, today, todayKey) {
    const weeks = 53;
    const start = addDays(today, -today.getDay() - (weeks - 1) * 7);
    const months = el("div", "habit-cal__months");
    months.setAttribute("aria-hidden", "true");
    const grid = el("ol", "habit-cal__grid habit-cal__grid--year");
    grid.setAttribute("aria-label", "Past year");
    let done = 0;
    for (let week = 0; week < weeks; week += 1) {
      const weekStart = addDays(start, week * 7);
      const label = el("span", "", "");
      const firstOfMonth = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(weekStart, i); })
        .find(function (d) { return d.getDate() === 1; });
      if (firstOfMonth && week < weeks - 1) label.textContent = firstOfMonth.toLocaleDateString([], { month: "short" });
      months.appendChild(label);
      for (let i = 0; i < 7; i += 1) {
        const box = dayBox(entries, addDays(weekStart, i), todayKey, false);
        if (box.classList.contains("habit-cal__box--completed")) done += 1;
        grid.appendChild(box);
      }
    }
    return [el("p", "habit-cal__title", `${done} ${done === 1 ? "day" : "days"} done in the past year`), months, grid];
  }

  function render(container, habit) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = window.CorelinkState.localDateKey(today);
    const entries = new Map((window.CorelinkHabits.getCalendar(habit.id) || []).map(function (entry) {
      return [entry.date, entry];
    }));
    const tabs = el("div", "habit-cal__tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Calendar view");
    for (const name of ["week", "month", "year"]) {
      const tab = el("button", "habit-cal__tab", name[0].toUpperCase() + name.slice(1));
      tab.type = "button";
      tab.dataset.habitCalView = name;
      tab.setAttribute("aria-pressed", String(view === name));
      tabs.appendChild(tab);
    }
    const body = view === "month" ? renderMonth(entries, today, todayKey, habit)
      : view === "year" ? renderYear(entries, today, todayKey)
        : renderWeek(entries, today, todayKey);
    container.dataset.view = view;
    container.replaceChildren(tabs, ...body);
    container.onclick = function (event) {
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      if (button.dataset.habitCalView) {
        view = button.dataset.habitCalView;
        monthOffset = 0;
      } else if (button.dataset.habitCalStep) {
        monthOffset += Number(button.dataset.habitCalStep);
      } else return;
      render(container, habit);
      const again = container.querySelector(button.dataset.habitCalView
        ? `[data-habit-cal-view="${view}"]` : `[data-habit-cal-step="${button.dataset.habitCalStep}"]`);
      if (again && !again.disabled) again.focus();
    };
  }

  // Streak badge: a drawn flame with the day count inside. Grey when the streak is 0.
  // Three layers, outside in: deep orange, orange, yellow core (the count sits on the core).
  const FLAME_LAYERS = [
    ["outer", "M12 .8c.6 4.3 8.6 7.6 8.6 15a8.6 8.6 0 0 1-17.2 0c0-3.7 1.9-6.3 4-8 0 2.5 1.1 4.1 2.6 4.8C9.6 8 10.6 4 12 .8Z"],
    ["middle", "M12 6.3c.5 3.2 6.3 5.6 6.3 10.5a6.3 6.3 0 0 1-12.6 0c0-2.7 1.4-4.6 3-5.8 0 1.9.8 3 2 3.5-.6-3.4 0-6.1 1.3-8.2Z"],
    ["core", "M12 11c.4 2.2 4.4 3.8 4.4 7a4.4 4.4 0 0 1-8.8 0c0-3.2 4-4.8 4.4-7Z"]
  ];
  function flame(count) {
    const badge = el("span", `habit-flame${count > 0 ? "" : " habit-flame--cold"}`);
    badge.title = `${count}-day streak`;
    badge.setAttribute("aria-label", `${count}-day streak`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const [name, d] of FLAME_LAYERS) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", `habit-flame__${name}`);
      path.setAttribute("d", d);
      svg.appendChild(path);
    }
    const number = el("span", "habit-flame__count", String(count));
    number.setAttribute("aria-hidden", "true");
    badge.append(svg, number);
    return badge;
  }

  window.CorelinkHabitCalendar = Object.freeze({ render, flame });
})();
