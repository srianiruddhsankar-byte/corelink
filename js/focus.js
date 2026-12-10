(function () {
  "use strict";

  // Focus bar (NEXT-16, docs/card-roles.md): up to 3 goals for this week, each
  // with a small progress bar. Progress comes from the tasks and habits a goal
  // is linked to; a goal with no links counts as done once ticked "Done".
  // Goals are kept in the notes collection as { kind: "goal" }, so they sync and
  // export like everything else with no database change.

  // Monthly and yearly goals (NEXT-27, I-004): the same goals and links, for a month or a year.
  // A goal keeps { period: "month", month: "YYYY-MM" } or { period: "year", year: "YYYY" };
  // goals with no period are weekly ones. Tapping the ring switches the bar Week → Month → Year.
  const MAX_GOALS = 3;
  const PERIOD_KEY = "corelink.focusPeriod";
  // "day" (NEXT-28, I-005): up to 3 priorities for today only.
  const PERIODS = ["week", "month", "year", "day"];
  const NAMES = { week: "week", month: "month", year: "year", day: "day" };
  const TITLES = { week: "This week", month: "This month", year: "This year", day: "Today" };
  const ADJECTIVES = { week: "Weekly", month: "Monthly", year: "Yearly", day: "Today's" };
  let editingId = null;
  let period = PERIODS.includes(localStorage.getItem(PERIOD_KEY)) ? localStorage.getItem(PERIOD_KEY) : "week";

  const state = function () { return window.CorelinkState; };

  function weekStart(now) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    date.setDate(date.getDate() - date.getDay()); // weeks start on Sunday (I-059)
    return date;
  }

  function weekKeys(now) {
    const start = weekStart(now);
    return Array.from({ length: 7 }, function (unused, offset) {
      const day = new Date(start);
      day.setDate(start.getDate() + offset);
      return state().localDateKey(day);
    });
  }

  function pad(number) { return String(number).padStart(2, "0"); }

  function periodKey(now, which) {
    if (which === "day") return state().localDateKey(now);
    return which === "year" ? String(now.getFullYear()) : `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  }

  // Every local day of the week, month or year that now falls in.
  function periodDays(now, which) {
    if (which === "day") return [state().localDateKey(now)];
    if (which !== "month" && which !== "year") return weekKeys(now);
    const first = new Date(now.getFullYear(), which === "year" ? 0 : now.getMonth(), 1);
    const end = new Date(now.getFullYear() + (which === "year" ? 1 : 0), which === "year" ? 0 : now.getMonth() + 1, 1);
    const days = [];
    for (const day = new Date(first); day < end; day.setDate(day.getDate() + 1)) days.push(state().localDateKey(day));
    return days;
  }

  function getGoals(now, which) {
    // Goals made before weeks started on Sunday are keyed by their Monday,
    // which still falls inside the same Sunday-to-Saturday week.
    const when = now || new Date();
    const chosen = which || period;
    const week = weekKeys(when);
    const key = periodKey(when, chosen);
    return state().getRecords("notes").filter(function (note) {
      if (note.kind !== "goal") return false;
      if (chosen === "week") return (!note.period || note.period === "week") && week.includes(note.week);
      return note.period === chosen && note[chosen] === key;
    }).sort(function (left, right) { return left.createdAt.localeCompare(right.createdAt); });
  }

  function taskProgress(id, days) {
    const done = state().getRecords("taskHistory").some(function (task) { return task.id === id && task.completedAt; });
    if (done) return 1;
    const task = state().getRecords("tasks").find(function (item) { return item.id === id; });
    if (!task) return null;
    const history = (task.recurrence && task.recurrence.completionHistory) || [];
    return history.some(function (at) { return days.includes(state().localDateKey(new Date(at))); }) ? 1 : 0;
  }

  function habitProgress(id, days) {
    const habit = window.CorelinkHabits.getHabit(id);
    if (!habit) return null;
    const planned = days.filter(function (day) { return window.CorelinkHabits.isScheduled(habit, day); }).length;
    const ticked = days.filter(function (day) { return habit.completionDates.includes(day); }).length;
    return planned ? Math.min(1, ticked / planned) : (ticked ? 1 : 0);
  }

  // 0..1: the average over linked items that still exist.
  function getProgress(goal, now) {
    if (goal.done) return 1;
    const days = periodDays(now || new Date(), goal.period || "week");
    const parts = (goal.taskIds || []).map(function (id) { return taskProgress(id, days); })
      .concat((goal.habitIds || []).map(function (id) { return habitProgress(id, days); }))
      .filter(function (part) { return part !== null; });
    return parts.length ? parts.reduce(function (sum, part) { return sum + part; }, 0) / parts.length : 0;
  }

  function saveGoal(input, id) {
    const title = String(input.title || "").trim();
    if (!title) return Promise.reject(new Error("Give the goal a name."));
    const now = new Date().toISOString();
    return state().update(function (data) {
      const current = id && data.notes.find(function (note) { return note.id === id; });
      if (current) {
        Object.assign(current, { title, taskIds: input.taskIds, habitIds: input.habitIds, done: input.done, updatedAt: now });
        return current;
      }
      const which = PERIODS.includes(input.period) ? input.period : period;
      const today = new Date();
      const placement = which === "week" ? { week: weekKeys(today)[0] } : { period: which, [which]: periodKey(today, which) };
      const goal = {
        id: state().createId("goal"), kind: "goal", ...placement,
        title, content: "", tags: [], pinned: false,
        taskIds: input.taskIds || [], habitIds: input.habitIds || [], done: Boolean(input.done),
        createdAt: now, updatedAt: now
      };
      data.notes.push(goal);
      return goal;
    });
  }

  function deleteGoal(id) {
    return state().update(function (data) {
      const index = data.notes.findIndex(function (note) { return note.id === id && note.kind === "goal"; });
      if (index < 0) return false;
      data.notes.splice(index, 1);
      return true;
    });
  }

  function render() {
    const bar = document.getElementById("focus-goals");
    if (!bar) return;
    const goals = getGoals();
    // Each goal is a pill that fills left to right as it progresses
    // (Ani, 2026-12-06); the ring beside them is the whole week's average.
    const percents = goals.map(function (goal) { return Math.round(getProgress(goal) * 100); });
    const items = goals.map(function (goal, index) {
      const percent = percents[index];
      const complete = goal.done || percent === 100;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `focus-goal${complete ? " focus-goal--done" : ""}`;
      button.dataset.goalId = goal.id;
      button.style.setProperty("--goal-progress", `${complete ? 100 : percent}%`);
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", `${goal.title}, ${complete ? "done" : `${percent}% done`}`);
      const name = document.createElement("span");
      name.className = "focus-goal__title";
      name.textContent = goal.title;
      const amount = document.createElement("span");
      amount.className = "focus-goal__percent";
      amount.textContent = complete ? "✓" : `${percent}%`;
      button.append(name, amount);
      return button;
    });
    renderRing(goals.length ? Math.round(percents.reduce(function (sum, value, index) {
      return sum + (goals[index].done ? 100 : value);
    }, 0) / goals.length) : null);
    bar.replaceChildren(...items);
    const title = document.getElementById("focus-title");
    if (title) title.textContent = TITLES[period];
    const next = PERIODS[(PERIODS.indexOf(period) + 1) % PERIODS.length];
    const switcher = document.getElementById("focus-period");
    if (switcher) switcher.setAttribute("aria-label", `Showing goals for ${TITLES[period].toLowerCase()}. Switch to ${TITLES[next].toLowerCase()}`);
    const ring = document.getElementById("focus-ring");
    if (ring) ring.dataset.period = period.charAt(0).toUpperCase();
    const bar2 = document.querySelector(".focus-bar");
    if (bar2) bar2.setAttribute("aria-label", `Goals for ${TITLES[period].toLowerCase()}`);
    const dates = document.getElementById("focus-dates");
    if (dates && period !== "week") {
      const now = new Date();
      dates.textContent = period === "year" ? String(now.getFullYear())
        : period === "day" ? now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })
          : now.toLocaleDateString([], { month: "long" });
    } else if (dates) {
      const start = weekStart(new Date());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const short = function (date, withMonth) { return date.toLocaleDateString([], withMonth ? { month: "short", day: "numeric" } : { day: "numeric" }); };
      dates.textContent = `${short(start, true)} – ${short(end, end.getMonth() !== start.getMonth())}`;
    }
    const empty = document.getElementById("focus-empty");
    if (empty) {
      empty.hidden = goals.length > 0;
      empty.textContent = period === "day" ? "Up to 3 priorities for today." : `Up to 3 goals for the ${NAMES[period]}.`;
    }
    const add = document.getElementById("focus-add");
    add.hidden = goals.length >= MAX_GOALS;
    // A drawn plus, so it sits exactly in the middle of the button.
    const plus = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    plus.setAttribute("viewBox", "0 0 16 16");
    plus.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 2.5v11M2.5 8h11");
    plus.appendChild(path);
    add.replaceChildren(plus);
    if (!goals.length) add.append("Add goal");
    add.classList.toggle("focus-bar__add--icon", goals.length > 0);
    add.setAttribute("aria-label", `Add a goal for ${TITLES[period].toLowerCase()}`);
    if (bar.parentElement) bar.parentElement.dataset.ready = "true";
  }

  function renderRing(percent) {
    const holder = document.getElementById("focus-ring");
    if (!holder) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 36 36");
    svg.setAttribute("aria-hidden", "true");
    const circumference = 2 * Math.PI * 15;
    for (const kind of ["track", "fill"]) {
      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("class", `focus-ring__${kind}`);
      circle.setAttribute("cx", "18");
      circle.setAttribute("cy", "18");
      circle.setAttribute("r", "15");
      if (kind === "fill") {
        circle.setAttribute("stroke-dasharray", `${circumference}`);
        circle.setAttribute("stroke-dashoffset", `${circumference * (1 - (percent || 0) / 100)}`);
      }
      svg.appendChild(circle);
    }
    const label = document.createElement("span");
    label.className = "focus-ring__value";
    label.textContent = percent === null ? "–" : `${percent}`;
    holder.replaceChildren(svg, label);
    const name = TITLES[period];
    holder.setAttribute("aria-label", percent === null ? `${name}: no goals yet` : `${name}: ${percent}% of goals done`);
  }

  function fillChoices(listId, items, chosen, label) {
    const list = document.getElementById(listId);
    const rows = items.map(function (item) {
      const row = document.createElement("label");
      row.className = "goal-choice";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = item.id;
      box.checked = chosen.includes(item.id);
      const text = document.createElement("span");
      text.textContent = label(item);
      row.append(box, text);
      return row;
    });
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "goal-choice__empty";
      empty.textContent = "None yet.";
      rows.push(empty);
    }
    list.replaceChildren(...rows);
  }

  function checked(listId) {
    return [...document.querySelectorAll(`#${listId} input:checked`)].map(function (box) { return box.value; });
  }

  function open(id) {
    const dialog = document.getElementById("goal-dialog");
    const goal = id ? getGoals().find(function (item) { return item.id === id; }) : null;
    editingId = goal ? goal.id : null;
    const taskIds = goal ? goal.taskIds || [] : [];
    const doneLinked = state().getRecords("taskHistory").filter(function (task) { return taskIds.includes(task.id); });
    fillChoices("goal-tasks", state().getRecords("tasks").concat(doneLinked), taskIds, function (task) {
      return task.completedAt && !task.recurrence ? `${task.title} (done)` : task.title;
    });
    fillChoices("goal-habits", window.CorelinkHabits.getHabits(), goal ? goal.habitIds || [] : [], function (habit) { return habit.name; });
    const adjective = ADJECTIVES[goal ? goal.period || "week" : period];
    const which = goal ? goal.period || "week" : period;
    document.getElementById("goal-dialog-title").textContent = which === "day"
      ? (goal ? "Today's priority" : "New priority for today")
      : goal ? `${adjective} goal` : `New ${adjective.toLowerCase()} goal`;
    document.getElementById("goal-title").value = goal ? goal.title : "";
    document.getElementById("goal-done").checked = Boolean(goal && goal.done);
    document.getElementById("goal-delete").hidden = !goal;
    document.getElementById("goal-status").textContent = "";
    dialog.showModal();
    document.getElementById("goal-title").focus();
  }

  async function submit(event) {
    event.preventDefault();
    const status = document.getElementById("goal-status");
    try {
      await saveGoal({
        title: document.getElementById("goal-title").value,
        taskIds: checked("goal-tasks"),
        habitIds: checked("goal-habits"),
        done: document.getElementById("goal-done").checked
      }, editingId);
      document.getElementById("goal-dialog").close();
      render();
    } catch (error) {
      status.textContent = error && error.message ? error.message : "The goal was not saved.";
    }
  }

  function setPeriod(which) {
    if (!PERIODS.includes(which)) return;
    period = which;
    localStorage.setItem(PERIOD_KEY, which);
    render();
  }

  function initialize() {
    const dialog = document.getElementById("goal-dialog");
    if (!dialog) return;
    document.getElementById("focus-add").addEventListener("click", function () { open(null); });
    document.getElementById("focus-goals").addEventListener("click", function (event) {
      const button = event.target.closest("[data-goal-id]");
      if (button) open(button.dataset.goalId);
    });
    document.getElementById("focus-period").addEventListener("click", function () { setPeriod(PERIODS[(PERIODS.indexOf(period) + 1) % PERIODS.length]); });
    document.getElementById("goal-form").addEventListener("submit", submit);
    document.getElementById("goal-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    document.getElementById("goal-delete").addEventListener("click", async function () {
      if (!editingId) return;
      const sure = await window.CorelinkApp.askConfirm({ title: "Delete goal?", message: "This goal will be deleted. Its tasks and habits stay.", kind: "focus" });
      if (!sure) return;
      await deleteGoal(editingId);
      dialog.close();
      render();
    });
    window.addEventListener("corelink:local-change", render);
    render();
  }

  window.CorelinkFocus = Object.freeze({ initialize, render, getGoals, getProgress, saveGoal, deleteGoal, setPeriod });
})();
