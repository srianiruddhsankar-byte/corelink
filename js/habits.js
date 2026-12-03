(function () {
  "use strict";

  const EDITABLE_FIELDS = new Set(["name", "schedule", "startDate"]);

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeName(value) {
    const name = typeof value === "string" ? value.trim() : "";
    if (!name) throw new TypeError("A habit name is required.");
    return name;
  }

  function normalizeDate(value) {
    if (typeof value !== "string") {
      throw new TypeError("A habit date must use the local YYYY-MM-DD format.");
    }
    window.CorelinkState.dateFromLocalDateKey(value);
    return value;
  }

  function normalizeSchedule(value) {
    if (value == null) return { type: "daily" };
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Habit schedule details must be an object.");
    }

    const schedule = { type: value.type };
    if (!["daily", "weekdays", "interval"].includes(schedule.type)) {
      throw new TypeError("Choose a supported habit schedule.");
    }
    if (schedule.type === "weekdays") {
      if (!Array.isArray(value.weekdays)) {
        throw new TypeError("Choose at least one habit weekday.");
      }
      schedule.weekdays = [...new Set(value.weekdays)];
      if (schedule.weekdays.length === 0 || schedule.weekdays.some(function (day) {
        return !Number.isInteger(day) || day < 0 || day > 6;
      })) {
        throw new TypeError("Choose at least one valid habit weekday.");
      }
      schedule.weekdays.sort(function (left, right) { return left - right; });
    }
    if (schedule.type === "interval") {
      if (!Number.isInteger(value.intervalDays) || value.intervalDays < 1) {
        throw new TypeError("Habit interval must be a positive whole number of days.");
      }
      schedule.intervalDays = value.intervalDays;
    }
    return schedule;
  }

  function normalizeCompletionDates(values) {
    if (!Array.isArray(values)) {
      throw new TypeError("Habit completion history must be a list of local dates.");
    }
    return [...new Set(values.map(normalizeDate))].sort();
  }

  function buildHabit(input, currentHabit) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("Habit details must be provided as an object.");
    }
    const now = new Date().toISOString();
    const createdAt = currentHabit ? currentHabit.createdAt : now;
    const startDate = normalizeDate(input.startDate ||
      (currentHabit && currentHabit.startDate) ||
      window.CorelinkState.localDateKey(new Date(createdAt)));
    return {
      id: currentHabit ? currentHabit.id : window.CorelinkState.createId("habit"),
      name: normalizeName(input.name),
      schedule: normalizeSchedule(input.schedule || (currentHabit && currentHabit.schedule)),
      startDate,
      completionDates: currentHabit
        ? normalizeCompletionDates(currentHabit.completionDates)
        : [],
      createdAt,
      updatedAt: now
    };
  }

  function createHabit(input) {
    const habit = buildHabit(input, null);
    return window.CorelinkState.update(function (data) {
      data.habits.push(habit);
      return habit;
    }).then(function () {
      return clone(habit);
    });
  }

  async function updateHabit(id, changes) {
    if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
      throw new TypeError("Habit changes must be provided as an object.");
    }
    for (const field of Object.keys(changes)) {
      if (!EDITABLE_FIELDS.has(field)) {
        throw new TypeError(`Habit field cannot be edited here: ${field}`);
      }
    }

    let updatedHabit = null;
    await window.CorelinkState.update(function (data) {
      const index = data.habits.findIndex(function (habit) { return habit.id === id; });
      if (index < 0) return false;
      updatedHabit = buildHabit({ ...data.habits[index], ...changes }, data.habits[index]);
      data.habits[index] = updatedHabit;
      return true;
    });
    return updatedHabit ? clone(updatedHabit) : null;
  }

  async function completeHabit(id, date) {
    const today = window.CorelinkState.localDateKey(new Date());
    const dateKey = date instanceof Date
      ? window.CorelinkState.localDateKey(date)
      : normalizeDate(date || today);
    if (dateKey > today) throw new RangeError("A future habit date cannot be completed.");

    let outcome = null;
    await window.CorelinkState.update(function (data) {
      const habit = data.habits.find(function (record) { return record.id === id; });
      if (!habit) return false;
      const completionDates = normalizeCompletionDates(habit.completionDates);
      if (completionDates.includes(dateKey)) {
        outcome = { status: "already-completed", habit: clone(habit) };
        return false;
      }
      if (!isScheduled(habit, dateKey)) {
        throw new RangeError("This habit is not scheduled for that date.");
      }

      habit.completionDates = completionDates.concat(dateKey).sort();
      habit.updatedAt = new Date().toISOString();
      outcome = { status: "completed", habit: clone(habit) };
      return true;
    });
    return outcome;
  }

  async function uncompleteHabit(id, date) {
    const dateKey = date instanceof Date
      ? window.CorelinkState.localDateKey(date)
      : normalizeDate(date || window.CorelinkState.localDateKey(new Date()));
    let outcome = null;
    await window.CorelinkState.update(function (data) {
      const habit = data.habits.find(function (record) { return record.id === id; });
      if (!habit) return false;
      const completionDates = normalizeCompletionDates(habit.completionDates);
      if (!completionDates.includes(dateKey)) {
        outcome = { status: "not-completed", habit: clone(habit) };
        return false;
      }
      habit.completionDates = completionDates.filter(function (day) { return day !== dateKey; });
      habit.updatedAt = new Date().toISOString();
      outcome = { status: "uncompleted", habit: clone(habit) };
      return true;
    });
    return outcome;
  }

  async function deleteHabit(id) {
    let removed = false;
    await window.CorelinkState.update(function (data) {
      const index = data.habits.findIndex(function (habit) { return habit.id === id; });
      if (index < 0) return false;
      data.habits.splice(index, 1);
      removed = true;
      return true;
    });
    return removed;
  }

  function addDays(dateKey, amount) {
    const date = window.CorelinkState.dateFromLocalDateKey(dateKey);
    date.setDate(date.getDate() + amount);
    return window.CorelinkState.localDateKey(date);
  }

  function dayNumber(dateKey) {
    const [year, month, day] = dateKey.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  }

  function isScheduled(habit, dateKey) {
    const day = normalizeDate(dateKey);
    if (day < habit.startDate) return false;
    if (habit.schedule.type === "daily") return true;
    if (habit.schedule.type === "weekdays") {
      return habit.schedule.weekdays.includes(
        window.CorelinkState.dateFromLocalDateKey(day).getDay()
      );
    }
    return (dayNumber(day) - dayNumber(habit.startDate)) % habit.schedule.intervalDays === 0;
  }

  function previousScheduledDate(habit, fromDate, strict) {
    let candidate = strict ? addDays(fromDate, -1) : fromDate;
    if (habit.schedule.type === "daily") {
      return candidate >= habit.startDate ? candidate : null;
    }
    if (habit.schedule.type === "interval") {
      const elapsed = dayNumber(candidate) - dayNumber(habit.startDate);
      if (elapsed < 0) return null;
      const occurrence = Math.floor(elapsed / habit.schedule.intervalDays);
      return addDays(habit.startDate, occurrence * habit.schedule.intervalDays);
    }
    for (let offset = 0; offset < 7 && candidate >= habit.startDate; offset += 1) {
      const check = addDays(candidate, -offset);
      if (check >= habit.startDate && isScheduled(habit, check)) return check;
    }
    return null;
  }

  function nextScheduledDate(habit, fromDate, strict) {
    let candidate = strict ? addDays(fromDate, 1) : fromDate;
    if (candidate < habit.startDate) candidate = habit.startDate;
    if (habit.schedule.type === "daily") return candidate;
    if (habit.schedule.type === "interval") {
      const elapsed = dayNumber(candidate) - dayNumber(habit.startDate);
      const occurrence = Math.max(0, Math.ceil(elapsed / habit.schedule.intervalDays));
      return addDays(habit.startDate, occurrence * habit.schedule.intervalDays);
    }
    for (let offset = 0; offset < 7; offset += 1) {
      const check = addDays(candidate, offset);
      if (isScheduled(habit, check)) return check;
    }
    return null;
  }

  function getHabits() {
    return window.CorelinkState.getRecords("habits");
  }

  function getHabit(id) {
    return window.CorelinkState.getRecord("habits", id);
  }

  function getDayStatus(id, date) {
    const habit = getHabit(id);
    if (!habit) return null;
    const dateKey = date instanceof Date
      ? window.CorelinkState.localDateKey(date)
      : normalizeDate(date || window.CorelinkState.localDateKey(new Date()));
    const completed = normalizeCompletionDates(habit.completionDates).includes(dateKey);
    const scheduled = isScheduled(habit, dateKey);
    return {
      date: dateKey,
      scheduled,
      completed,
      status: completed ? "completed" : scheduled ? "scheduled" : "unscheduled"
    };
  }

  function getCalendar(id, throughDate) {
    const habit = getHabit(id);
    if (!habit) return null;
    const endDate = normalizeDate(throughDate || window.CorelinkState.localDateKey(new Date()));
    const completionDates = new Set(normalizeCompletionDates(habit.completionDates));
    const calendar = [];
    const cursor = window.CorelinkState.dateFromLocalDateKey(habit.startDate);
    while (window.CorelinkState.localDateKey(cursor) <= endDate) {
      const date = window.CorelinkState.localDateKey(cursor);
      const scheduled = isScheduled(habit, date);
      const completed = completionDates.has(date);
      calendar.push({
        date,
        scheduled,
        completed,
        status: completed ? "completed" : scheduled ? "scheduled" : "unscheduled"
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return calendar;
  }

  function getCompletionHistory(id) {
    const habit = getHabit(id);
    return habit ? normalizeCompletionDates(habit.completionDates) : null;
  }

  function getStreaks(id, now) {
    const habit = getHabit(id);
    if (!habit) return null;
    const today = window.CorelinkState.localDateKey(now === undefined ? new Date() : now);
    const completed = new Set(normalizeCompletionDates(habit.completionDates));
    const completedScheduled = [...completed]
      .filter(function (date) { return date <= today && isScheduled(habit, date); })
      .sort();

    let best = 0;
    let run = 0;
    let previous = null;
    for (const date of completedScheduled) {
      run = previous && nextScheduledDate(habit, previous, true) === date ? run + 1 : 1;
      best = Math.max(best, run);
      previous = date;
    }

    let endpoint = isScheduled(habit, today) && completed.has(today)
      ? today
      : previousScheduledDate(habit, today, isScheduled(habit, today));
    let current = 0;
    while (endpoint && completed.has(endpoint)) {
      current += 1;
      endpoint = previousScheduledDate(habit, endpoint, true);
    }
    return { current, best };
  }

  window.CorelinkHabits = Object.freeze({
    createHabit,
    updateHabit,
    completeHabit,
    uncompleteHabit,
    deleteHabit,
    getHabits,
    getHabit,
    getDayStatus,
    getCalendar,
    getCompletionHistory,
    getStreaks,
    isScheduled
  });
})();
