(function () {
  "use strict";

  const PRIORITIES = ["High", "Normal", "Low"];
  const PRIORITY_RANK = new Map(PRIORITIES.map(function (priority, index) {
    return [priority.toLowerCase(), index];
  }));
  const EDITABLE_FIELDS = new Set([
    "title",
    "details",
    "priority",
    "dueDate",
    "dueTime",
    "completedAt",
    "recurrence",
    "calendarSync"
  ]);

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeTitle(value) {
    const title = typeof value === "string" ? value.trim() : "";
    if (!title) throw new TypeError("A task title is required.");
    return title;
  }

  function normalizePriority(value) {
    // A blank priority saves as Normal (FIX-23, P-023), like a missing one.
    const normalized = (String(value == null ? "" : value).trim() || "Normal").toLowerCase();
    const index = PRIORITY_RANK.get(normalized);
    if (index === undefined) {
      throw new TypeError("Task priority must be High, Normal or Low.");
    }
    return PRIORITIES[index];
  }

  function normalizeDueDate(value) {
    if (value == null || value === "") return null;
    if (typeof value !== "string") {
      throw new TypeError("A due date must use the local YYYY-MM-DD format.");
    }
    window.CorelinkState.dateFromLocalDateKey(value);
    return value;
  }

  function normalizeDueTime(value) {
    if (value == null || value === "") return null;
    if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      throw new TypeError("A due time must use the 24-hour HH:MM format.");
    }
    return value;
  }

  function normalizeCompletion(value) {
    if (value == null || value === "") return null;
    if (typeof value !== "string" || !Number.isFinite(new Date(value).getTime())) {
      throw new TypeError("Completion time must be a valid timestamp.");
    }
    return new Date(value).toISOString();
  }

  function addCalendarDays(dateKey, days) {
    const date = window.CorelinkState.dateFromLocalDateKey(dateKey);
    date.setDate(date.getDate() + days);
    return window.CorelinkState.localDateKey(date);
  }

  function calendarDayNumber(dateKey) {
    const parts = dateKey.split("-").map(Number);
    return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  }

  function nextScheduledOnOrAfter(recurrence, anchorDate, targetDate) {
    const startDate = targetDate > anchorDate ? targetDate : anchorDate;
    if (recurrence.type === "daily") return startDate;
    if (recurrence.type === "weekdays") {
      for (let offset = 0; offset < 7; offset += 1) {
        const candidate = addCalendarDays(startDate, offset);
        if (recurrence.weekdays.includes(window.CorelinkState.dateFromLocalDateKey(candidate).getDay())) {
          return candidate;
        }
      }
      throw new TypeError("Choose at least one weekday.");
    }

    const elapsedDays = calendarDayNumber(startDate) - calendarDayNumber(anchorDate);
    const intervalIndex = Math.max(0, Math.ceil(elapsedDays / recurrence.intervalDays));
    return addCalendarDays(anchorDate, intervalIndex * recurrence.intervalDays);
  }

  function currentScheduledOccurrence(recurrence, anchorDate, today) {
    if (today < anchorDate) return nextScheduledOnOrAfter(recurrence, anchorDate, anchorDate);
    if (recurrence.type === "daily") return today;
    if (recurrence.type === "weekdays") {
      for (let offset = 0; offset < 7; offset += 1) {
        const candidate = addCalendarDays(today, -offset);
        if (candidate >= anchorDate && recurrence.weekdays.includes(
          window.CorelinkState.dateFromLocalDateKey(candidate).getDay()
        )) return candidate;
      }
      return nextScheduledOnOrAfter(recurrence, anchorDate, anchorDate);
    }

    const elapsedDays = calendarDayNumber(today) - calendarDayNumber(anchorDate);
    const intervalIndex = Math.floor(elapsedDays / recurrence.intervalDays);
    return addCalendarDays(anchorDate, intervalIndex * recurrence.intervalDays);
  }

  function sameSchedule(left, right) {
    if (!left || !right || left.type !== right.type) return false;
    if (left.type === "weekdays") return left.weekdays.join(",") === right.weekdays.join(",");
    if (left.type === "interval") return left.intervalDays === right.intervalDays;
    return true;
  }

  function mostRecentCompletion(task, recurrence) {
    const values = recurrence.completionHistory.slice();
    const current = normalizeCompletion(task && task.completedAt);
    if (current) values.push(current);
    values.sort();
    return values.length ? values[values.length - 1] : null;
  }

  function nextCompletionBasedDate(recurrence, completedAt) {
    const completionDate = window.CorelinkState.localDateKey(new Date(completedAt));
    if (recurrence.type === "daily") return addCalendarDays(completionDate, 1);
    if (recurrence.type === "interval") {
      return addCalendarDays(completionDate, recurrence.intervalDays);
    }
    for (let offset = 1; offset <= 7; offset += 1) {
      const candidate = addCalendarDays(completionDate, offset);
      if (recurrence.weekdays.includes(window.CorelinkState.dateFromLocalDateKey(candidate).getDay())) {
        return candidate;
      }
    }
    throw new TypeError("Choose at least one weekday.");
  }

  function isFixedOccurrenceOn(recurrence, anchorDate, dateKey) {
    if (dateKey < anchorDate) return false;
    if (recurrence.type === "daily") return true;
    if (recurrence.type === "weekdays") {
      return recurrence.weekdays.includes(window.CorelinkState.dateFromLocalDateKey(dateKey).getDay());
    }
    return (calendarDayNumber(dateKey) - calendarDayNumber(anchorDate)) % recurrence.intervalDays === 0;
  }

  function normalizeRecurrence(value, currentTask, dueDate, createdAt) {
    if (value == null) return null;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Recurrence details must be an object.");
    }

    const recurrence = clone(value);
    if (!["daily", "weekdays", "interval"].includes(recurrence.type)) {
      throw new TypeError("Choose a supported recurrence schedule.");
    }
    recurrence.mode = recurrence.mode == null ? "fixed" : recurrence.mode;
    if (!["fixed", "completion"].includes(recurrence.mode)) {
      throw new TypeError("Recurrence timing must be fixed or after completion.");
    }

    if (recurrence.type === "weekdays") {
      if (!Array.isArray(recurrence.weekdays)) {
        throw new TypeError("Choose at least one weekday.");
      }
      const weekdays = [...new Set(recurrence.weekdays)];
      if (weekdays.length === 0 || weekdays.some(function (day) {
        return !Number.isInteger(day) || day < 0 || day > 6;
      })) {
        throw new TypeError("Choose at least one valid weekday.");
      }
      recurrence.weekdays = weekdays.sort(function (left, right) { return left - right; });
    }

    if (recurrence.type === "interval" &&
        (!Number.isInteger(recurrence.intervalDays) || recurrence.intervalDays < 1)) {
      throw new TypeError("The recurrence interval must be a positive whole number of days.");
    }

    const previous = currentTask && currentTask.recurrence;
    if (!recurrence.anchorDate && sameSchedule(recurrence, previous) && previous.anchorDate) {
      recurrence.anchorDate = previous.anchorDate;
    }
    const legacyCompletionAnchor = currentTask && previous &&
      previous.mode === "completion" && !previous.anchorDate;
    const anchorFallback = legacyCompletionAnchor
      ? window.CorelinkState.localDateKey(new Date(createdAt))
      : dueDate || window.CorelinkState.localDateKey(new Date(createdAt));
    recurrence.anchorDate = normalizeDueDate(recurrence.anchorDate || anchorFallback);

    const previousHistory = previous && Array.isArray(previous.completionHistory)
      ? previous.completionHistory
      : [];
    const incomingHistory = Array.isArray(recurrence.completionHistory)
      ? recurrence.completionHistory
      : [];
    recurrence.completionHistory = [...new Set(previousHistory.concat(incomingHistory)
      .map(normalizeCompletion).filter(Boolean))];
    return recurrence;
  }

  function buildTask(input, currentTask) {
    let dueDate = normalizeDueDate(input.dueDate);
    let dueTime = normalizeDueTime(input.dueTime);
    const clearedDueDate = Object.prototype.hasOwnProperty.call(input, "dueDate") && !input.dueDate;
    if (!dueDate && dueTime && !clearedDueDate) {
      throw new TypeError("A due time requires a due date.");
    }
    if (!dueDate) dueTime = null;

    const now = new Date().toISOString();
    const createdAt = currentTask ? currentTask.createdAt : now;
    const recurrence = normalizeRecurrence(input.recurrence, currentTask, dueDate, createdAt);
    let completedAt = normalizeCompletion(input.completedAt);
    if (recurrence) {
      const previousRecurrence = currentTask && currentTask.recurrence;
      const today = window.CorelinkState.localDateKey(new Date());
      const modeChanged = Boolean(previousRecurrence && previousRecurrence.mode !== recurrence.mode);
      const scheduleChanged = !sameSchedule(recurrence, previousRecurrence);

      if (recurrence.mode === "completion" && (modeChanged || scheduleChanged || !dueDate)) {
        const lastCompletion = mostRecentCompletion(currentTask, recurrence);
        dueDate = lastCompletion
          ? nextCompletionBasedDate(recurrence, lastCompletion)
          : nextScheduledOnOrAfter(recurrence, today, today);
        if (completedAt && dueDate <= today) completedAt = null;
      } else if (recurrence.mode === "fixed") {
        const changedDueDate = currentTask &&
          Object.prototype.hasOwnProperty.call(input, "dueDate") && input.dueDate !== currentTask.dueDate;
        const newSchedule = !previousRecurrence || previousRecurrence.mode !== "fixed" ||
          scheduleChanged || changedDueDate || !previousRecurrence.anchorDate;
        if (modeChanged) {
          dueDate = nextScheduledOnOrAfter(recurrence, recurrence.anchorDate, today);
          const completionDate = completedAt
            ? window.CorelinkState.localDateKey(new Date(completedAt))
            : null;
          if (completionDate !== today || !isFixedOccurrenceOn(recurrence, recurrence.anchorDate, today)) {
            completedAt = null;
          }
        } else if (dueDate && newSchedule) {
          dueDate = nextScheduledOnOrAfter(recurrence, recurrence.anchorDate, dueDate);
        } else if (!dueDate) {
          dueDate = currentScheduledOccurrence(recurrence, recurrence.anchorDate, today);
        }
      }
    }

    return {
      id: currentTask ? currentTask.id : window.CorelinkState.createId("task"),
      title: normalizeTitle(input.title),
      details: input.details == null ? "" : String(input.details),
      priority: normalizePriority(input.priority),
      dueDate,
      dueTime,
      completedAt,
      recurrence,
      // Show this task in Google Calendar too (NEXT-25). Off unless chosen.
      calendarSync: input.calendarSync === true,
      createdAt,
      updatedAt: now
    };
  }

  async function createTask(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("Task details must be provided as an object.");
    }
    const task = buildTask(input, null);
    await window.CorelinkState.update(function (data) {
      data.tasks.push(task);
      return task;
    });
    return clone(task);
  }

  async function updateTask(id, changes) {
    if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
      throw new TypeError("Task changes must be provided as an object.");
    }
    for (const field of Object.keys(changes)) {
      if (!EDITABLE_FIELDS.has(field)) {
        throw new TypeError(`Task field cannot be edited here: ${field}`);
      }
    }

    let updatedTask = null;
    await window.CorelinkState.update(function (data) {
      const index = data.tasks.findIndex(function (task) { return task.id === id; });
      if (index < 0) return false;

      const currentTask = data.tasks[index];
      const taskChanges = { ...changes };
      if (taskChanges.recurrence && taskChanges.dueDate &&
          taskChanges.dueDate !== currentTask.dueDate && currentTask.recurrence &&
          taskChanges.recurrence.mode === "fixed" && currentTask.recurrence.mode === "fixed") {
        taskChanges.recurrence = { ...taskChanges.recurrence, anchorDate: taskChanges.dueDate };
      }
      const nextTask = buildTask({ ...currentTask, ...taskChanges }, currentTask);
      data.tasks[index] = nextTask;
      updatedTask = clone(nextTask);
      return true;
    });
    return updatedTask;
  }

  async function completeTask(id, completedAt) {
    const timestamp = normalizeCompletion(completedAt || new Date().toISOString());
    let outcome = null;
    await window.CorelinkState.update(function (data) {
      const index = data.tasks.findIndex(function (task) { return task.id === id; });
      if (index < 0) return null;

      const currentTask = data.tasks[index];
      if (currentTask.recurrence && currentTask.completedAt) {
        outcome = { type: "already-completed", task: clone(currentTask) };
        return outcome;
      }

      const completedTask = {
        ...currentTask,
        completedAt: timestamp,
        updatedAt: timestamp
      };
      if (currentTask.recurrence) {
        completedTask.recurrence = normalizeRecurrence(
          currentTask.recurrence, currentTask, currentTask.dueDate, currentTask.createdAt
        );
        if (!completedTask.recurrence.completionHistory.includes(timestamp)) {
          completedTask.recurrence.completionHistory.push(timestamp);
        }
        if (completedTask.recurrence.mode === "completion") {
          completedTask.undoDueDate = currentTask.dueDate;
          completedTask.dueDate = nextCompletionBasedDate(completedTask.recurrence, timestamp);
        }
        data.tasks[index] = completedTask;
        outcome = { type: "occurrence", task: clone(completedTask) };
      } else {
        data.tasks.splice(index, 1);
        data.taskHistory.unshift(completedTask);
        outcome = { type: "history", task: clone(completedTask) };
      }
      return outcome;
    });
    return outcome;
  }

  // Unticks a repeating task done today (one-off tasks come back with restoreTask).
  async function uncompleteTask(id) {
    let outcome = null;
    await window.CorelinkState.update(function (data) {
      const task = data.tasks.find(function (record) { return record.id === id; });
      if (!task || !task.recurrence || !task.completedAt) return false;
      const timestamp = new Date().toISOString();
      task.recurrence = clone(task.recurrence);
      task.recurrence.completionHistory = (task.recurrence.completionHistory || []).filter(function (value) {
        return value !== task.completedAt;
      });
      if (task.undoDueDate) task.dueDate = task.undoDueDate;
      delete task.undoDueDate;
      task.completedAt = null;
      task.updatedAt = timestamp;
      outcome = clone(task);
      return true;
    });
    return outcome;
  }

  async function deleteTask(id) {
    let removed = false;
    await window.CorelinkState.update(function (data) {
      const index = data.tasks.findIndex(function (task) { return task.id === id; });
      if (index < 0) return false;
      data.tasks.splice(index, 1);
      removed = true;
      return true;
    });
    return removed;
  }

  // Moves a finished one-off task from History back to the To-do list.
  async function restoreTask(id) {
    let restored = null;
    await window.CorelinkState.update(function (data) {
      const index = data.taskHistory.findIndex(function (task) { return task.id === id; });
      if (index < 0) return false;
      const task = { ...data.taskHistory[index], completedAt: null, updatedAt: new Date().toISOString() };
      data.taskHistory.splice(index, 1);
      data.tasks.push(task);
      restored = clone(task);
      return true;
    });
    return restored;
  }

  function isActive(task) {
    return Boolean(task.recurrence) || !task.completedAt;
  }

  function priorityFor(task) {
    return normalizePriority(task.priority);
  }

  function currentLocalTime(date) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  function classifyTasks(tasks, now) {
    const source = tasks === undefined ? window.CorelinkState.getRecords("tasks") : tasks;
    if (!Array.isArray(source)) throw new TypeError("Tasks must be provided as an array.");

    const currentTime = now === undefined ? new Date() : now;
    const today = window.CorelinkState.localDateKey(currentTime);
    const time = currentLocalTime(currentTime);
    const sections = {
      overdue: { High: [], Normal: [], Low: [] },
      today: { High: [], Normal: [], Low: [] },
      upcoming: { High: [], Normal: [], Low: [] },
      noDueDate: { High: [], Normal: [], Low: [] }
    };

    for (const task of source) {
      if (!task || !isActive(task)) continue;
      const priority = priorityFor(task);
      const dueDate = normalizeDueDate(task.dueDate);
      const dueTime = normalizeDueTime(task.dueTime);
      let section;

      if (!dueDate) {
        section = "noDueDate";
      } else if (dueDate < today || (dueDate === today && dueTime && dueTime < time)) {
        section = "overdue";
      } else if (dueDate === today) {
        section = "today";
      } else {
        section = "upcoming";
      }

      sections[section][priority].push(task);
    }

    for (const priority of PRIORITIES) {
      sections.upcoming[priority] = sections.upcoming[priority]
        .map(function (task, index) { return { task, index }; })
        .sort(function (left, right) {
          const dateOrder = left.task.dueDate.localeCompare(right.task.dueDate);
          return dateOrder || left.index - right.index;
        })
        .map(function (entry) { return entry.task; });
    }

    return sections;
  }

  async function refreshFixedOccurrences(now) {
    const currentDate = now === undefined ? new Date() : now;
    const today = window.CorelinkState.localDateKey(currentDate);
    let changed = false;

    await window.CorelinkState.update(function (data) {
      for (const task of data.tasks) {
        if (!task.recurrence) continue;

        const previousDueDate = normalizeDueDate(task.dueDate);
        const hadAnchorDate = Boolean(task.recurrence.anchorDate);
        const recurrence = normalizeRecurrence(
          task.recurrence, task, previousDueDate, task.createdAt
        );
        let scheduledDate = previousDueDate;
        let completedAt = normalizeCompletion(task.completedAt);
        if (recurrence.mode === "fixed") {
          scheduledDate = hadAnchorDate && previousDueDate && previousDueDate > today
            ? previousDueDate
            : currentScheduledOccurrence(recurrence, recurrence.anchorDate, today);
          if (completedAt && (scheduledDate > previousDueDate ||
              window.CorelinkState.localDateKey(new Date(completedAt)) < scheduledDate)) {
            if (!recurrence.completionHistory.includes(completedAt)) {
              recurrence.completionHistory.push(completedAt);
            }
            completedAt = null;
          }
        } else {
          if (!scheduledDate) {
            const lastCompletion = mostRecentCompletion(task, recurrence);
            scheduledDate = lastCompletion
              ? nextCompletionBasedDate(recurrence, lastCompletion)
              : nextScheduledOnOrAfter(recurrence, today, today);
          }
          if (completedAt && scheduledDate <= today) completedAt = null;
        }

        const nextTask = { ...task, dueDate: scheduledDate, completedAt, recurrence };
        if (JSON.stringify(nextTask) !== JSON.stringify(task)) {
          Object.assign(task, nextTask);
          changed = true;
        }
      }
      return changed || false;
    });
    return changed;
  }

  function getSections(now) {
    return classifyTasks(undefined, now);
  }

  function getHistory() {
    return window.CorelinkState.getRecords("taskHistory");
  }

  // NEXT-19: is this task due on dateKey? One-off and after-completion tasks:
  // only on their due date. Fixed repeating tasks: every scheduled day from
  // their current due date on.
  function occursOn(task, dateKey) {
    if (!task || !isActive(task)) return false;
    const dueDate = normalizeDueDate(task.dueDate);
    if (!dueDate) return false;
    const recurrence = task.recurrence;
    if (!recurrence || recurrence.mode === "completion" || !recurrence.anchorDate) return dueDate === dateKey;
    return dateKey >= dueDate && isFixedOccurrenceOn(recurrence, recurrence.anchorDate, dateKey);
  }

  function getTask(id) {
    return window.CorelinkState.getRecords("tasks").find(function (task) {
      return task.id === id;
    }) || null;
  }

  window.CorelinkTasks = Object.freeze({
    occursOn,
    createTask,
    updateTask,
    completeTask,
    uncompleteTask,
    deleteTask,
    restoreTask,
    refreshFixedOccurrences,
    getTask,
    getHistory,
    classifyTasks,
    getSections
  });
})();
