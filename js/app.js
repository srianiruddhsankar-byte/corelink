(function () {
  "use strict";

  const PRIORITIES = ["High", "Normal", "Low"];
  const TASK_SECTIONS = ["overdue", "today", "upcoming", "noDueDate"];

  let detailDialog;
  let detailTitle;
  let detailText;
  let detailCloseButton;
  let taskDetailForm;
  let taskDetailTitle;
  let taskDetailStatus;
  let taskCompleteButton;
  let taskDeleteButton;
  let repeatType;
  let repeatWeekdays;
  let repeatIntervalField;
  let repeatInterval;
  let repeatMode;
  let repeatModeField;
  let taskHistoryContent;
  let habitDetailView;
  let habitDetailSchedule;
  let habitDetailStreaks;
  let habitDetailCalendar;
  let habitDetailHistory;
  let habitDetailComplete;
  let habitDetailTodayStatus;
  let appStatus;
  let backupExportButton;
  let backupImportButton;
  let backupFileInput;
  let todayList;
  let reminderForm;
  let reminderTitleInput;
  let reminderDateInput;
  let reminderTimeInput;
  let reminderStatus;
  let reminderList;
  let upcomingReminderList;
  let reminderExpiryTimer = null;
  let taskForm;
  let taskTitleInput;
  let taskEntryStatus;
  let habitForm;
  let habitNameInput;
  let habitEntryStatus;
  let habitList;
  let habitSchedule;
  let habitWeekdays;
  let habitIntervalField;
  let habitInterval;
  let notesList;
  let notesSearchInput;
  let noteTitleInput;
  let noteTagsInput;
  let noteContentInput;
  let notePreview;
  let noteFormatToolbar;
  let noteAddChecklistButton;
  let noteSaveStatus;
  let noteDeleteButton;
  let notePinButton;
  let activeNoteId = null;
  let noteSaveTimer = null;
  let noteSaveQueue = Promise.resolve();
  let noteSaveError = null;
  let activeTaskId = null;
  let activeHabitId = null;
  let returnFocusElement = null;
  let createDialog;
  let createDialogTitle;
  let createDialogCloseButton;
  let createDialogPanels = {};
  let createDialogMode = null;
  let createDialogTrigger = null;
  let dashboardClockInterval = null;
  let dashboardClockDate;
  let dashboardDigitalTime;
  let quadrantDialog;
  let detailPages = {};
  let quadrantTrigger = null;
  let noteDialog;
  let newTaskDueDate = null;
  let noteDialogTitle;
  let noteDialogTrigger = null;
  let taskRefreshPromise = null;
  let shownDateKey = window.CorelinkState.localDateKey(new Date());

  function updateDashboardClock() {
    const now = new Date();
    checkForNewDay(now);
    if (dashboardClockDate) {
      dashboardClockDate.textContent = now.toLocaleDateString([], {
        weekday: "long",
        month: "short",
        day: "numeric"
      });
      dashboardClockDate.dateTime = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
      dashboardClockDate.setAttribute("aria-label", now.toLocaleDateString([], {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      }));
    }
    if (dashboardDigitalTime) {
      dashboardDigitalTime.textContent = now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
      dashboardDigitalTime.dateTime = now.toISOString();
    }
    setClockHand("clock-hour", (now.getHours() % 12) * 30 + now.getMinutes() / 2);
    setClockHand("clock-minute", now.getMinutes() * 6 + now.getSeconds() / 10);
    setClockHand("clock-second", now.getSeconds() * 6);
  }

  function setClockHand(id, degrees) {
    const hand = document.getElementById(id);
    if (hand) hand.setAttribute("transform", "rotate(" + degrees + " 20 20)");
  }

  function initializeDashboardClock() {
    dashboardClockDate = document.getElementById("header-date");
    dashboardDigitalTime = document.getElementById("header-digital-time");
    if (!dashboardClockDate || !dashboardDigitalTime) return;
    updateDashboardClock();
    if (!dashboardClockInterval) dashboardClockInterval = window.setInterval(updateDashboardClock, 1000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) updateDashboardClock();
    });
  }

  // Clicking a card (or its heading) opens that card's full list in a popup.
  function showQuadrantDetail(name, trigger) {
    const page = detailPages[name];
    if (!quadrantDialog || !page || typeof quadrantDialog.showModal !== "function") return;
    if (quadrantDialog.open && quadrantDialog.dataset.activePage === name) return;
    if (!quadrantDialog.open) quadrantTrigger = trigger || document.activeElement;
    Object.values(detailPages).forEach(function (detailPage) { detailPage.hidden = detailPage !== page; });
    quadrantDialog.dataset.activePage = name;
    quadrantDialog.setAttribute("aria-label", `${page.querySelector("h2").textContent} details`);
    if (!quadrantDialog.open) quadrantDialog.showModal();
    quadrantDialog.scrollTop = 0;
    const closeButton = page.querySelector("[data-quadrant-close]");
    if (closeButton) closeButton.focus();
  }

  function returnToDashboard() {
    if (quadrantDialog && quadrantDialog.open) quadrantDialog.close();
  }

  // A click on a control inside a card is handled by that control, not by the card.
  // (A control may already be re-rendered and detached by the time this runs.)
  function isInteractive(target, container) {
    if (!container.contains(target)) return true;
    return Boolean(target.closest("button, a, input, select, textarea, label, summary"));
  }

  function initializeDashboardNavigation() {
    quadrantDialog = document.getElementById("quadrant-dialog");
    detailPages = Object.fromEntries([...document.querySelectorAll("[data-detail-page]")].map(function (page) {
      return [page.dataset.detailPage, page];
    }));
    document.addEventListener("click", function (event) {
      const button = event.target instanceof Element && event.target.closest("[data-open-quadrant]");
      if (button) showQuadrantDetail(button.dataset.openQuadrant, button);
    });
    document.querySelectorAll("[data-card]").forEach(function (card) {
      card.addEventListener("click", function (event) {
        if (!(event.target instanceof Element) || isInteractive(event.target, card)) return;
        showQuadrantDetail(card.dataset.card, card.querySelector("[data-open-quadrant]"));
      });
    });
    document.querySelectorAll("[data-quadrant-close]").forEach(function (button) {
      button.addEventListener("click", returnToDashboard);
    });
    if (quadrantDialog) {
      quadrantDialog.addEventListener("click", function (event) {
        if (event.target === quadrantDialog) returnToDashboard();
      });
      quadrantDialog.addEventListener("close", function () {
        quadrantDialog.dataset.activePage = "";
        const trigger = quadrantTrigger;
        quadrantTrigger = null;
        if (trigger && trigger.isConnected && typeof trigger.focus === "function") trigger.focus();
      });
    }

    window.CorelinkCards.initialize();
    const todayPreview = document.getElementById("today-preview");
    const habitsPreview = document.getElementById("habits-preview");
    if (todayPreview) {
      todayPreview.addEventListener("change", handleTodayCompletion);
      todayPreview.addEventListener("click", handleReminderAction);
    }
    if (habitsPreview) habitsPreview.addEventListener("change", handleHabitCompletion);
    ["todo-preview", "todo-repeat-preview", "week-preview"].forEach(function (id) {
      const list = document.getElementById(id);
      if (list) list.addEventListener("change", handleTodayCompletion);
    });

    // "+ Add" on a day in the Week ahead popup: a new task due that day.
    document.addEventListener("click", function (event) {
      const button = event.target instanceof Element && event.target.closest("[data-week-add]");
      if (!button) return;
      resetCreateForm("task");
      openCreateDialog("task", button);
      newTaskDueDate = button.dataset.weekAdd;
      createDialogTitle.textContent = button.getAttribute("aria-label");
    });
  }

  // A short "Done · Undo" bar after ticking a one-off task, which leaves the list.
  let undoTimer = null;
  function showUndo(message, undo) {
    const bar = document.getElementById("undo-bar");
    if (!bar) return;
    // An open popup makes the rest of the page unclickable, so the bar goes inside it.
    const openDialogs = document.querySelectorAll("dialog[open]");
    (openDialogs[openDialogs.length - 1] || document.body).appendChild(bar);
    bar.querySelector(".undo-bar__text").textContent = message;
    const button = bar.querySelector("button");
    button.onclick = function () {
      bar.hidden = true;
      undo().catch(function () { showStatus("Corelink could not undo this. The task is in History."); });
    };
    bar.hidden = false;
    window.clearTimeout(undoTimer);
    undoTimer = window.setTimeout(function () { bar.hidden = true; }, 6000);
  }

  function showStatus(message) {
    if (!appStatus) return;
    appStatus.textContent = message;
    appStatus.hidden = !message;
  }

  function setBackupControlsDisabled(disabled) {
    if (backupExportButton) backupExportButton.disabled = disabled;
    if (backupImportButton) backupImportButton.disabled = disabled;
  }

  function setNoteEditorDisabled(disabled) {
    [
      noteTitleInput,
      noteTagsInput,
      noteContentInput,
      noteDeleteButton,
      notePinButton,
      ...document.querySelectorAll("[data-create-dialog]"),
      noteFormatToolbar,
      notesSearchInput
    ].forEach(function (control) {
      if (control) control.disabled = disabled;
    });
    if (noteFormatToolbar) {
      noteFormatToolbar.querySelectorAll("button").forEach(function (button) {
        button.disabled = disabled;
      });
    }
    if (notesList) notesList.inert = disabled;
  }

  function resetNoteEditorAfterRestore() {
    activeNoteId = null;
    noteTitleInput.value = "";
    noteTagsInput.value = "";
    noteContentInput.value = "";
    renderNotePreview();
    notePinButton.setAttribute("aria-pressed", "false");
    notePinButton.textContent = "Pin note";
    noteDeleteButton.hidden = true;
    showNoteStatus("Backup restored");
  }

  function updateBackupReminder() {
    if (!backupExportButton) return;
    // Signed in, cloud sync is the backup, so no export reminder.
    const syncing = window.CorelinkSync && window.CorelinkSync.isActive();
    const due = !syncing && window.CorelinkBackup.isBackupDue(new Date());
    backupExportButton.classList.toggle("is-due", due);
    backupExportButton.title = due ? "No backup in the last 7 days. Export one to keep your data safe." : "";
    const hint = document.getElementById("backup-due-hint");
    if (hint) hint.hidden = !due;
  }

  function initializeBackupControls() {
    backupExportButton = document.getElementById("backup-export");
    backupImportButton = document.getElementById("backup-import");
    backupFileInput = document.getElementById("backup-file-input");
    setBackupControlsDisabled(true);
    if (!backupExportButton || !backupImportButton || !backupFileInput) return;

    backupExportButton.addEventListener("click", function () {
      try {
        const fileName = window.CorelinkBackup.downloadBackup();
        showStatus("Backup downloaded: " + fileName);
        updateBackupReminder();
      } catch (error) {
        showStatus(error && error.message ? error.message : "Corelink could not export a backup.");
      }
    });

    backupImportButton.addEventListener("click", function () {
      backupFileInput.click();
    });

    backupFileInput.addEventListener("change", async function () {
      const file = backupFileInput.files && backupFileInput.files[0];
      if (!file) return;
      setBackupControlsDisabled(true);
      setNoteEditorDisabled(true);
      try {
        const result = await window.CorelinkBackup.restoreBackupFile(file, flushNoteSave);
        if (result.status === "cancelled") {
          showStatus("Import cancelled. Current data was not changed.");
          return;
        }
        if (noteSaveTimer) {
          window.clearTimeout(noteSaveTimer);
          noteSaveTimer = null;
        }
        resetNoteEditorAfterRestore();
        renderTodo();
        renderHistory();
        renderHabits();
        renderNotes();
        showStatus("Backup restored successfully.");
      } catch (error) {
        showStatus(operationFailure(error, "Corelink could not restore this backup.", "The backup was not applied; your current data remains available. Choose a valid backup and try again, or resolve the browser storage issue."));
      } finally {
        backupFileInput.value = "";
        setNoteEditorDisabled(false);
        setBackupControlsDisabled(document.documentElement.dataset.appState !== "ready");
        backupImportButton.focus();
      }
    });
  }

  function operationFailure(error, fallback, nextStep) {
    const detail = error && error.message ? error.message : fallback;
    return `${detail} ${nextStep}`;
  }

  function showTaskStatus(message) {
    if (!taskEntryStatus) return;
    taskEntryStatus.textContent = message;
    taskEntryStatus.hidden = !message;
  }

  function showHabitStatus(message) {
    if (!habitEntryStatus) return;
    habitEntryStatus.textContent = message;
    habitEntryStatus.hidden = !message;
  }

  function showTaskDetailStatus(message) {
    if (!taskDetailStatus) return;
    taskDetailStatus.textContent = message;
    taskDetailStatus.hidden = !message;
  }

  function openDetails(options) {
    const settings = options || {};
    if (!detailDialog || typeof detailDialog.showModal !== "function") {
      showStatus("Details are unavailable in this browser.");
      return false;
    }

    activeTaskId = null;
    activeHabitId = null;
    // The popup takes the colour of the card its item belongs to.
    detailDialog.dataset.kind = settings.kind || "";
    taskDetailForm.hidden = true;
    habitDetailView.hidden = true;
    detailText.hidden = false;
    const title = settings.title == null ? "Details" : String(settings.title);
    detailText.textContent = settings.text == null ? "" : String(settings.text);
    returnFocusElement = settings.trigger && typeof settings.trigger.focus === "function"
      ? settings.trigger
      : document.activeElement;
    detailTitle.textContent = title || "Details";

    if (!detailDialog.open) detailDialog.showModal();
    detailCloseButton.focus();
    return true;
  }

  function closeDetails() {
    if (detailDialog && detailDialog.open) detailDialog.close();
  }

  function openTaskDetails(id, trigger) {
    const task = window.CorelinkTasks.getTask(id);
    if (!task) return;
    if (!openDetails({ title: task.title, text: "", trigger, kind: "todo" })) return;

    activeTaskId = task.id;
    taskDetailForm.hidden = false;
    detailText.hidden = true;
    taskDetailTitle.value = task.title;
    document.getElementById("detail-task-details").value = task.details || "";
    document.getElementById("detail-task-priority").value = task.priority || "Normal";
    document.getElementById("detail-task-due-date").value = task.dueDate || "";
    document.getElementById("detail-task-due-time").value = task.dueTime || "";
    repeatType.value = task.recurrence ? task.recurrence.type : "none";
    repeatMode.value = task.recurrence ? task.recurrence.mode || "fixed" : "fixed";
    repeatInterval.value = task.recurrence && task.recurrence.intervalDays
      ? String(task.recurrence.intervalDays)
      : "2";
    const selectedWeekdays = task.recurrence && Array.isArray(task.recurrence.weekdays)
      ? task.recurrence.weekdays
      : [];
    for (const checkbox of taskDetailForm.querySelectorAll("input[name=weekday]")) {
      checkbox.checked = selectedWeekdays.includes(Number(checkbox.value));
    }
    taskCompleteButton.disabled = Boolean(task.recurrence && task.completedAt);
    taskCompleteButton.textContent = taskCompleteButton.disabled
      ? "Completed this occurrence"
      : "Complete";
    showTaskDetailStatus("");
    syncRepeatControls();
    taskDetailTitle.focus();
  }

  function openHabitDetails(id, trigger) {
    const habit = window.CorelinkHabits.getHabit(id);
    if (!habit || !openDetails({ title: habit.name, text: "", trigger, kind: "habits" })) return;
    activeHabitId = habit.id;
    detailText.hidden = true;
    habitDetailView.hidden = false;
    renderHabitDetails(habit);
    if (!habitDetailComplete.disabled) habitDetailComplete.focus();
  }

  function handleDetailTrigger(event) {
    if (!(event.target instanceof Element)) return;
    const habitTrigger = event.target.closest("[data-habit-open]");
    if (habitTrigger) {
      event.preventDefault();
      openHabitDetails(habitTrigger.dataset.habitId, habitTrigger);
      return;
    }
    const taskTrigger = event.target.closest("[data-task-open]");
    if (taskTrigger) {
      event.preventDefault();
      openTaskDetails(taskTrigger.dataset.taskId, taskTrigger);
      return;
    }

    const trigger = event.target.closest("[data-detail-trigger]");
    if (!trigger) return;
    event.preventDefault();
    openDetails({
      title: trigger.dataset.detailTitle || trigger.getAttribute("aria-label") || trigger.textContent.trim(),
      text: trigger.dataset.detailContent || "",
      trigger
    });
  }

  function getCreateDialogForm(mode) {
    if (mode === "reminder") return reminderForm;
    if (mode === "task") return taskForm;
    if (mode === "habit") return habitForm;
    return null;
  }

  function openCreateDialog(mode, trigger) {
    if (!createDialog || !createDialogPanels[mode]) return;
    createDialogMode = mode;
    createDialogTrigger = trigger || document.activeElement;
    Object.entries(createDialogPanels).forEach(function ([key, panel]) {
      panel.hidden = key !== mode;
    });
    const labels = { reminder: "Add reminder", task: "Add task", habit: "Add habit" };
    createDialogTitle.textContent = labels[mode];
    createDialog.dataset.kind = { reminder: "today", task: "todo", habit: "habits" }[mode];
    if (!createDialog.open) createDialog.showModal();
    const focusTarget = {
      reminder: reminderTitleInput,
      task: taskTitleInput,
      habit: habitNameInput
    }[mode];
    if (focusTarget) focusTarget.focus();
  }

  function resetCreateForm(mode) {
    const form = getCreateDialogForm(mode);
    if (form) form.reset();
    if (mode === "reminder") {
      if (reminderStatus) reminderStatus.textContent = "";
      syncReminderDateInput();
    } else if (mode === "task") {
      if (taskEntryStatus) {
        taskEntryStatus.textContent = "";
        taskEntryStatus.hidden = true;
      }
      if (taskTitleInput) taskTitleInput.setCustomValidity("");
    } else if (mode === "habit") {
      if (habitEntryStatus) {
        habitEntryStatus.textContent = "";
        habitEntryStatus.hidden = true;
      }
      if (habitNameInput) habitNameInput.setCustomValidity("");
      syncHabitScheduleControls();
    }
  }

  async function requestCloseCreateDialog() {
    if (!createDialog || !createDialog.open) return;
    // No "discard?" prompt: closing keeps what you typed, ready for the next Add.
    createDialog.close();
  }

  function initializeCreateDialog() {
    createDialog = document.getElementById("create-dialog");
    createDialogTitle = document.getElementById("create-dialog-title");
    createDialogCloseButton = document.getElementById("create-dialog-close");
    createDialogPanels = {
      reminder: document.getElementById("create-reminder-panel"),
      task: document.getElementById("create-task-panel"),
      habit: document.getElementById("create-habit-panel"),
    };
    if (!createDialog || !createDialogTitle || !createDialogCloseButton) return;
    document.querySelectorAll("[data-create-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        const mode = button.dataset.createDialog;
        if (mode === "note") {
          createNewNote(button).catch(function () {});
          return;
        }
        resetCreateForm(mode);
        openCreateDialog(mode, button);
      });
    });
    createDialogCloseButton.addEventListener("click", requestCloseCreateDialog);
    createDialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      requestCloseCreateDialog();
    });
    createDialog.addEventListener("click", function (event) {
      if (event.target === createDialog) requestCloseCreateDialog();
    });
    createDialog.addEventListener("close", function () {
      const trigger = createDialogTrigger;
      createDialogMode = null;
      newTaskDueDate = null;
      createDialogTrigger = null;
      if (trigger && trigger.isConnected && typeof trigger.focus === "function") trigger.focus();
    });
  }

  function initializeDetailDialog() {
    detailDialog = document.getElementById("detail-dialog");
    detailTitle = document.getElementById("detail-title");
    detailText = document.getElementById("detail-text");
    detailCloseButton = document.getElementById("detail-close");
    taskDetailForm = document.getElementById("task-detail-form");
    taskDetailTitle = document.getElementById("detail-task-title");
    taskDetailStatus = document.getElementById("task-detail-status");
    taskCompleteButton = document.getElementById("task-complete");
    taskDeleteButton = document.getElementById("task-delete");
    repeatType = document.getElementById("detail-task-repeat");
    repeatWeekdays = document.getElementById("detail-task-weekdays");
    repeatIntervalField = document.getElementById("detail-task-interval-field");
    repeatInterval = document.getElementById("detail-task-interval");
    repeatMode = document.getElementById("detail-task-mode");
    repeatModeField = document.getElementById("detail-task-mode-field");
    taskHistoryContent = document.getElementById("task-history-content");
    habitDetailView = document.getElementById("habit-detail-view");
    habitDetailSchedule = document.getElementById("habit-detail-schedule");
    habitDetailStreaks = document.getElementById("habit-detail-streaks");
    habitDetailCalendar = document.getElementById("habit-detail-calendar");
    habitDetailHistory = document.getElementById("habit-detail-history");
    habitDetailComplete = document.getElementById("habit-detail-complete");
    habitDetailTodayStatus = document.getElementById("habit-detail-today-status");

    if (!detailDialog || !detailCloseButton) return;
    detailCloseButton.addEventListener("click", closeDetails);
    detailDialog.addEventListener("close", function () {
      activeTaskId = null;
      activeHabitId = null;
      const trigger = returnFocusElement;
      returnFocusElement = null;
      if (trigger && trigger.isConnected && typeof trigger.focus === "function") trigger.focus();
    });
    detailDialog.addEventListener("click", function (event) {
      if (event.target === detailDialog) closeDetails();
    });
    document.addEventListener("click", handleDetailTrigger);
    if (taskDetailForm) taskDetailForm.addEventListener("submit", saveTaskDetails);
    if (taskCompleteButton) taskCompleteButton.addEventListener("click", completeCurrentTask);
    if (taskDeleteButton) taskDeleteButton.addEventListener("click", deleteCurrentTask);
    if (habitDetailComplete) habitDetailComplete.addEventListener("click", completeHabitFromDetails);
    const habitDeleteButton = document.getElementById("habit-detail-delete");
    if (habitDeleteButton) habitDeleteButton.addEventListener("click", deleteHabitFromDetails);
    if (taskHistoryContent) taskHistoryContent.addEventListener("click", restoreTaskFromHistory);
    if (repeatType) repeatType.addEventListener("change", syncRepeatControls);
    if (taskDetailForm) taskDetailForm.addEventListener("input", function () {
      showTaskDetailStatus("");
    });
  }

  function syncRepeatControls() {
    const type = repeatType.value;
    repeatWeekdays.hidden = type !== "weekdays";
    repeatIntervalField.hidden = type !== "interval";
    repeatModeField.hidden = type === "none";
  }

  function readRecurrence() {
    const type = repeatType.value;
    if (type === "none") return null;
    const recurrence = { type, mode: repeatMode.value };
    if (type === "weekdays") {
      recurrence.weekdays = [...taskDetailForm.querySelectorAll("input[name=weekday]:checked")]
        .map(function (checkbox) { return Number(checkbox.value); });
      if (recurrence.weekdays.length === 0) throw new Error("Choose at least one weekday.");
    }
    if (type === "interval") {
      recurrence.intervalDays = Number(repeatInterval.value);
      if (!Number.isInteger(recurrence.intervalDays) || recurrence.intervalDays < 1) {
        throw new Error("Enter a whole number of days greater than zero.");
      }
    }
    return recurrence;
  }

  async function saveTaskDetails(event) {
    event.preventDefault();
    const title = taskDetailTitle.value.trim();
    if (!title) {
      taskDetailTitle.setCustomValidity("Enter a task title.");
      taskDetailTitle.reportValidity();
      return;
    }
    taskDetailTitle.setCustomValidity("");

    const dueDate = document.getElementById("detail-task-due-date").value || null;
    const dueTime = document.getElementById("detail-task-due-time").value || null;
    if (dueTime && !dueDate) {
      showTaskDetailStatus("Choose a due date before adding a due time.");
      return;
    }

    try {
      const updated = await window.CorelinkTasks.updateTask(activeTaskId, {
        title,
        details: document.getElementById("detail-task-details").value,
        priority: document.getElementById("detail-task-priority").value,
        dueDate,
        dueTime,
        recurrence: readRecurrence()
      });
      if (!updated) {
        showTaskDetailStatus("This task is no longer available.");
        return;
      }
      const id = activeTaskId;
      closeDetails();
      renderTodo();
      renderHistory();
      focusTask(id);
    } catch (error) {
      showTaskDetailStatus(operationFailure(error, "Corelink could not save this task.", "The task was not changed. Check browser storage and try again."));
    }
  }

  async function completeCurrentTask() {
    if (!activeTaskId) return;
    try {
      const id = activeTaskId;
      const outcome = await window.CorelinkTasks.completeTask(id);
      if (!outcome) {
        showTaskDetailStatus("This task is no longer available.");
        return;
      }
      closeDetails();
      renderTodo();
      renderHistory();
      focusTask(outcome.type === "occurrence" ? id : null);
    } catch (error) {
      showTaskDetailStatus(operationFailure(error, "Corelink could not complete this task.", "The task was not changed. Check browser storage and try again."));
    }
  }

  // Corelink's own "Are you sure?" popup, in the colour of the card (no browser box).
  function askConfirm(options) {
    const dialog = document.getElementById("confirm-dialog");
    if (!dialog || typeof dialog.showModal !== "function") return Promise.resolve(window.confirm(options.message));
    dialog.dataset.kind = options.kind || "";
    document.getElementById("confirm-dialog-title").textContent = options.title || "Are you sure?";
    document.getElementById("confirm-dialog-message").textContent = options.message || "";
    const ok = document.getElementById("confirm-dialog-ok");
    const cancel = document.getElementById("confirm-dialog-cancel");
    ok.textContent = options.confirmLabel || "Delete";
    return new Promise(function (resolve) {
      let answer = false;
      ok.onclick = function () { answer = true; dialog.close(); };
      cancel.onclick = function () { dialog.close(); };
      dialog.onclick = function (event) { if (event.target === dialog) dialog.close(); };
      dialog.addEventListener("close", function () { resolve(answer); }, { once: true });
      dialog.showModal();
      cancel.focus();
    });
  }

  async function deleteCurrentTask() {
    if (!activeTaskId) return;
    const task = window.CorelinkTasks.getTask(activeTaskId);
    const sure = await askConfirm({ title: "Delete task?", message: `"${task ? task.title : "This task"}" will be deleted. This can't be undone.`, kind: "todo" });
    if (!sure) return;
    try {
      await window.CorelinkTasks.deleteTask(activeTaskId);
      closeDetails();
      renderTodo();
      renderHistory();
      focusTask(null);
    } catch (error) {
      showTaskDetailStatus(operationFailure(error, "Corelink could not delete this task.", "The task was not deleted. Check browser storage and try again."));
    }
  }

  function focusTask(id) {
    const taskButtons = document.querySelectorAll("[data-task-open]");
    const trigger = id && [...taskButtons].find(function (button) {
      return button.dataset.taskId === id;
    });
    if (trigger) trigger.focus();
    else if (createDialog && createDialog.open && taskTitleInput) taskTitleInput.focus();
    else {
      const activeTaskAdd = document.querySelector('#detail-view:not([hidden]) [data-create-dialog="task"]')
        || document.querySelector('#dashboard-view [data-create-dialog="task"]');
      if (activeTaskAdd) activeTaskAdd.focus();
    }
  }

  function syncReminderDateInput() {
    if (!reminderDateInput) return;
    const today = window.CorelinkState.localDateKey(new Date());
    reminderDateInput.min = today;
    if (!reminderDateInput.value || reminderDateInput.value < today) reminderDateInput.value = today;
  }

  function renderWeek() {
    const days = window.CorelinkWeek.getWeek(new Date());
    window.CorelinkCards.renderWeek(days);
    if (window.CorelinkFocus) window.CorelinkFocus.render();
    window.CorelinkWeek.renderDetail(document.getElementById("week-list"), days);
  }

  function renderToday() {
    if (!todayList) return;
    renderWeek();
    const now = new Date();
    const today = window.CorelinkState.localDateKey(now);
    syncReminderDateInput();
    const sections = window.CorelinkTasks.getSections(now);
    const items = [];

    for (const priority of PRIORITIES) {
      for (const task of sections.overdue[priority] || []) {
        if (!task.completedAt) items.push({ type: "task", task, status: "Overdue" });
      }
    }
    for (const priority of PRIORITIES) {
      for (const task of sections.today[priority] || []) {
        items.push({
          type: "task",
          task,
          status: task.recurrence && task.completedAt ? "Completed today" : "Due today"
        });
      }
    }
    // Habits show as one summary line, never as rows (docs/card-roles.md).
    const habits = { done: 0, total: 0 };
    for (const habit of window.CorelinkHabits.getHabits()) {
      const status = window.CorelinkHabits.getDayStatus(habit.id, today);
      if (status && status.scheduled) {
        habits.total += 1;
        if (status.completed) habits.done += 1;
      }
    }
    const habitsLine = document.getElementById("today-habits-summary");
    if (habitsLine) {
      habitsLine.textContent = habits.total ? `Habits: ${habits.done} of ${habits.total} done today` : "No habits scheduled today";
    }

    const todayReminders = window.CorelinkState.getActiveReminders(now).filter(function (reminder) {
      return reminder.dueDate <= today;
    });
    window.CorelinkCards.renderToday(items, todayReminders, habits);

    const fragment = document.createDocumentFragment();
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No tasks due today.";
      fragment.appendChild(empty);
    } else {
      let group = "";
      for (const entry of items) {
        const entryGroup = entry.status === "Overdue" ? "Overdue" : "Due today";
        if (entryGroup !== group) {
          group = entryGroup;
          const heading = document.createElement("h4");
          heading.className = `today-group today-group--${entryGroup === "Overdue" ? "overdue" : "today"}`;
          heading.textContent = entryGroup;
          fragment.appendChild(heading);
        }
        const item = document.createElement("article");
        item.className = `today-item today-item--${entry.type}`;
        if (entry.task.recurrence && entry.task.completedAt) {
          item.classList.add("today-item--completed");
        }
        if (entry.status === "Overdue") item.classList.add("today-item--overdue");
        const body = document.createElement("div");
        body.className = "today-item__body";
        const open = document.createElement("button");
        open.type = "button";
        open.className = "today-item__open";
        open.setAttribute("aria-haspopup", "dialog");
        open.setAttribute("aria-controls", "detail-dialog");
        const name = entry.task.title;
        const completed = Boolean(entry.task.recurrence && entry.task.completedAt);
        open.dataset.taskOpen = "true";
        open.dataset.taskId = entry.task.id;
        if (completed) open.classList.add("task-item__open--completed");
        open.textContent = name;
        body.appendChild(open);

        const labels = document.createElement("div");
        labels.className = "today-item__labels";
        const priority = entry.task.priority || "Normal";
        const pill = document.createElement("span");
        pill.className = `today-pill today-pill--${priority.toLowerCase()}`;
        pill.textContent = `${priority} priority`;
        labels.append(pill);
        if (entry.task.recurrence) {
          const repeat = document.createElement("span");
          repeat.className = "today-pill";
          repeat.textContent = "Repeats";
          labels.append(repeat);
        }
        if (entry.status === "Completed today") {
          const status = document.createElement("span");
          status.className = "today-item__status";
          status.textContent = entry.status;
          labels.append(status);
        }
        body.appendChild(labels);
        item.appendChild(body);

        const action = document.createElement("label");
        action.className = "today-item__completion";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = completed;
        checkbox.dataset.todayTaskComplete = "true";
        checkbox.dataset.taskId = entry.task.id;
        checkbox.setAttribute("aria-label", completed ? `${name} done today, untick to undo` : `Complete task: ${name}`);
        const actionText = document.createElement("span");
        actionText.textContent = completed ? "Done" : "Complete";
        action.append(checkbox, actionText);
        item.appendChild(action);
        fragment.appendChild(item);
      }
    }
    todayList.replaceChildren(fragment);
    todayList.setAttribute("aria-busy", "false");
    renderReminders();
  }

  function showReminderStatus(message) {
    if (reminderStatus) reminderStatus.textContent = message;
  }

  function formatReminderDue(reminder, now) {
    const reminderDate = window.CorelinkState.dateFromLocalDateKey(reminder.dueDate);
    const today = window.CorelinkState.localDateKey(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = window.CorelinkState.localDateKey(tomorrowDate);
    let dateLabel = reminder.dueDate === today
      ? "Today"
      : reminder.dueDate === tomorrow
        ? "Tomorrow"
        : reminderDate.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
    if (!reminder.dueTime) return `${dateLabel} · All day`;
    const [hour, minute] = reminder.dueTime.split(":").map(Number);
    const time = new Date(reminderDate.getFullYear(), reminderDate.getMonth(), reminderDate.getDate(), hour, minute);
    dateLabel += ` · ${time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    return dateLabel;
  }

  function renderReminderList(list, reminders, emptyText, now) {
    if (!list) return;
    const fragment = document.createDocumentFragment();
    if (reminders.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = emptyText;
      fragment.appendChild(empty);
    } else {
      for (const reminder of reminders) {
        const item = document.createElement("article");
        item.className = `today-reminder today-reminder--${window.CorelinkState.getReminderTiming(reminder, now)}`;
        const information = document.createElement("div");
        information.className = "today-reminder__information";
        const title = document.createElement("p");
        title.className = "today-reminder__title";
        title.textContent = reminder.title;
        const details = document.createElement("p");
        details.className = "today-reminder__details";
        const kind = document.createElement("span");
        kind.className = "today-reminder__type";
        kind.textContent = { missed: "Missed", soon: "Soon" }[window.CorelinkState.getReminderTiming(reminder, now)] || "Reminder";
        const due = document.createElement("span");
        due.textContent = formatReminderDue(reminder, now);
        details.append(kind, due);
        information.append(title, details);
        const actions = document.createElement("div");
        actions.className = "today-reminder__actions";
        const complete = document.createElement("button");
        complete.type = "button";
        complete.dataset.reminderComplete = reminder.id;
        complete.setAttribute("aria-label", `Complete reminder: ${reminder.title}`);
        complete.textContent = "Done";
        actions.append(complete);
        item.append(information, actions);
        fragment.appendChild(item);
      }
    }
    list.replaceChildren(fragment);
    list.setAttribute("aria-busy", "false");
  }

  function renderReminders() {
    if (!reminderList) return;
    const now = new Date();
    const today = window.CorelinkState.localDateKey(now);
    const reminders = window.CorelinkState.getActiveReminders(now);
    renderReminderList(reminderList, reminders.filter(function (reminder) { return reminder.dueDate <= today; }), "No reminders today.", now);
    renderReminderList(upcomingReminderList, reminders.filter(function (reminder) { return reminder.dueDate > today; }), "No upcoming reminders.", now);
    scheduleReminderExpiry();
  }

  function scheduleReminderExpiry() {
    if (reminderExpiryTimer) window.clearTimeout(reminderExpiryTimer);
    reminderExpiryTimer = null;
    const now = new Date();
    const reminders = window.CorelinkState.getActiveReminders(now);
    if (reminders.length === 0) return;
    const changes = [];
    for (const reminder of reminders) {
      const time = window.CorelinkState.getReminderExpiry(reminder).getTime();
      changes.push(time - 60 * 60 * 1000, time);
    }
    const future = changes.filter(function (time) { return time > now.getTime(); });
    if (future.length === 0) return;
    const nearestExpiry = Math.min(...future);
    const maxDelay = 2147483647;
    const delay = Math.min(maxDelay, Math.max(0, nearestExpiry - now.getTime() + 20));
    reminderExpiryTimer = window.setTimeout(function () {
      reminderExpiryTimer = null;
      renderToday();
    }, delay);
  }

  async function handleReminderSubmit(event) {
    event.preventDefault();
    const title = reminderTitleInput.value.trim();
    if (!title) {
      reminderTitleInput.setCustomValidity("Enter a reminder.");
      reminderTitleInput.reportValidity();
      return;
    }
    reminderTitleInput.setCustomValidity("");
    const reminder = {
      dueDate: reminderDateInput.value,
      dueTime: reminderTimeInput.value || null
    };
    try {
      if (window.CorelinkState.getReminderExpiry(reminder) <= new Date()) {
        showReminderStatus("Choose a future time for this reminder.");
        return;
      }
      await window.CorelinkState.createReminder({
        title,
        dueDate: reminder.dueDate,
        dueTime: reminder.dueTime
      });
      reminderTitleInput.value = "";
      reminderTimeInput.value = "";
      showReminderStatus("Reminder saved.");
      renderToday();
      if (createDialog && createDialog.open) createDialog.close();
    } catch (error) {
      showReminderStatus(operationFailure(error, "Corelink could not save this reminder.", "Nothing was saved. Check browser storage and try again."));
    }
  }

  async function handleReminderAction(event) {
    if (!(event.target instanceof Element)) return;
    const complete = event.target.closest("[data-reminder-complete]");
    const dismiss = event.target.closest("[data-reminder-dismiss]");
    const button = complete || dismiss;
    if (!button) return;
    button.disabled = true;
    try {
      const outcome = complete
        ? await window.CorelinkState.completeReminder(complete.dataset.reminderComplete)
        : await window.CorelinkState.dismissReminder(dismiss.dataset.reminderDismiss);
      if (!outcome) throw new Error("This reminder is no longer available.");
      showReminderStatus(complete ? "Reminder completed." : "Reminder dismissed.");
      renderToday();
    } catch (error) {
      showReminderStatus(operationFailure(error, "Corelink could not update this reminder.", "Nothing was saved. Check browser storage and try again."));
      renderToday();
    }
  }

  async function handleTodayCompletion(event) {
    if (!(event.target instanceof HTMLInputElement)) return;
    const checkbox = event.target;
    try {
      if (!checkbox.checked) {
        if (!checkbox.matches("[data-today-task-complete]")) return;
        await window.CorelinkTasks.uncompleteTask(checkbox.dataset.taskId);
        renderTodo();
        showStatus("");
        return;
      } else if (checkbox.matches("[data-today-task-complete]")) {
        const outcome = await window.CorelinkTasks.completeTask(checkbox.dataset.taskId);
        if (!outcome) throw new Error("This task is no longer available.");
        renderTodo();
        renderHistory();
        if (outcome.type === "history") {
          showUndo(`Done: ${outcome.task.title}`, async function () {
            await window.CorelinkTasks.restoreTask(outcome.task.id);
            renderTodo();
            renderHistory();
          });
          return;
        }
      } else {
        return;
      }
      showStatus("");
    } catch (error) {
      showStatus(operationFailure(error, "Corelink could not update this item.", "Nothing was saved. Check browser storage and try again."));
      renderToday();
    }
  }

  function initializeToday() {
    todayList = document.getElementById("today-list");
    reminderForm = document.getElementById("today-reminder-form");
    reminderTitleInput = document.getElementById("today-reminder-title");
    reminderDateInput = document.getElementById("today-reminder-date");
    reminderTimeInput = document.getElementById("today-reminder-time");
    reminderStatus = document.getElementById("today-reminder-status");
    reminderList = document.getElementById("today-reminder-list");
    upcomingReminderList = document.getElementById("upcoming-reminder-list");
    if (todayList) todayList.addEventListener("change", handleTodayCompletion);
    const todoSections = document.querySelector(".todo-sections");
    if (todoSections) todoSections.addEventListener("change", handleTodayCompletion);
    syncReminderDateInput();
    if (reminderForm) reminderForm.addEventListener("submit", handleReminderSubmit);
    if (reminderList) reminderList.addEventListener("click", handleReminderAction);
    if (upcomingReminderList) upcomingReminderList.addEventListener("click", handleReminderAction);
  }

  function renderTodayUnavailable() {
    window.CorelinkCards.showMessage("today", "Today could not be loaded.");
    if (todayList) {
      todayList.textContent = "Today could not be loaded. Refresh to try again.";
      todayList.setAttribute("aria-busy", "false");
    }
    if (reminderList) {
      reminderList.textContent = "Reminders could not be loaded. Refresh to try again.";
      reminderList.setAttribute("aria-busy", "false");
    }
  }

  function renderTaskSection(section, groups) {
    const container = document.querySelector(`[data-task-section="${section}"]`);
    if (!container) return false;
    const sectionElement = container.closest(".todo-section");
    const fragment = document.createDocumentFragment();
    let hasTasks = false;

    for (const priority of PRIORITIES) {
      const tasks = groups[priority] || [];
      if (tasks.length === 0) continue;
      hasTasks = true;
      const priorityGroup = document.createElement("div");
      priorityGroup.className = `task-priority-group task-priority-group--${priority.toLowerCase()}`;
      const heading = document.createElement("h4");
      heading.id = `${container.id}-${priority.toLowerCase()}`;
      heading.textContent = `${priority} priority`;
      priorityGroup.appendChild(heading);

      const list = document.createElement("ul");
      list.className = "task-list";
      list.setAttribute("aria-labelledby", heading.id);
      for (const task of tasks) {
        const item = document.createElement("li");
        item.className = "task-item";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "task-item__open";
        button.dataset.taskOpen = "true";
        button.dataset.taskId = task.id;
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-controls", "detail-dialog");
        button.textContent = task.title;
        if (task.recurrence && task.completedAt) {
          button.classList.add("task-item__open--completed");
          button.setAttribute("aria-label", `${task.title}, current occurrence completed`);
        }
        // Tick box completes the task here, same as in Today.
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "preview-item__check";
        checkbox.checked = Boolean(task.recurrence && task.completedAt);
        checkbox.dataset.todayTaskComplete = "true";
        checkbox.dataset.taskId = task.id;
        checkbox.setAttribute("aria-label", checkbox.checked ? `${task.title} completed today` : `Complete task: ${task.title}`);
        item.append(checkbox, button);
        list.appendChild(item);
      }
      priorityGroup.appendChild(list);
      fragment.appendChild(priorityGroup);
    }

    container.replaceChildren(fragment);
    container.setAttribute("aria-busy", "false");
    if (sectionElement) sectionElement.hidden = !hasTasks;
    return hasTasks;
  }

  function renderTodo() {
    const sections = window.CorelinkTasks.getSections();
    let hasTasks = false;
    for (const section of TASK_SECTIONS) {
      hasTasks = renderTaskSection(section, sections[section] || {}) || hasTasks;
    }
    const emptyState = document.getElementById("todo-empty-state");
    if (emptyState) emptyState.hidden = hasTasks;
    window.CorelinkCards.renderTodo(sections);
    renderToday();
    scheduleOverdueRefresh(sections);
  }

  // A task due today at a set time moves to Overdue the moment that time passes.
  let overdueTimer = null;
  function scheduleOverdueRefresh(sections) {
    if (overdueTimer) window.clearTimeout(overdueTimer);
    overdueTimer = null;
    const now = new Date();
    let next = Infinity;
    for (const priority of PRIORITIES) {
      for (const task of sections.today[priority] || []) {
        if (!task.dueTime) continue;
        const [hour, minute] = task.dueTime.split(":").map(Number);
        const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute + 1).getTime();
        if (due > now.getTime()) next = Math.min(next, due);
      }
    }
    if (next !== Infinity) overdueTimer = window.setTimeout(renderTodo, next - now.getTime() + 50);
  }

  function renderHistory() {
    if (!taskHistoryContent) return;
    const history = window.CorelinkTasks.getHistory();
    const fragment = document.createDocumentFragment();
    if (history.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "empty-state";
      emptyState.textContent = "No completed tasks yet.";
      fragment.appendChild(emptyState);
    } else {
      const list = document.createElement("ul");
      list.className = "task-history-list";
      list.setAttribute("aria-label", "Completed tasks");
      for (const task of history) {
        const item = document.createElement("li");
        item.className = "task-history-item";
        const title = document.createElement("span");
        title.textContent = task.title;
        const restore = document.createElement("button");
        restore.type = "button";
        restore.className = "task-history-item__restore";
        restore.dataset.restoreTask = task.id;
        restore.textContent = "Restore";
        restore.setAttribute("aria-label", `Restore ${task.title} to To-do`);
        item.append(title, restore);
        if (task.completedAt) {
          const time = document.createElement("time");
          time.dateTime = task.completedAt;
          const completedDate = new Date(task.completedAt);
          time.textContent = Number.isNaN(completedDate.getTime())
            ? "Completed"
            : `Completed ${completedDate.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`;
          item.appendChild(time);
        }
        list.appendChild(item);
      }
      fragment.appendChild(list);
    }
    taskHistoryContent.replaceChildren(fragment);
  }

  async function restoreTaskFromHistory(event) {
    const button = event.target instanceof Element && event.target.closest("[data-restore-task]");
    if (!button) return;
    try {
      const task = await window.CorelinkTasks.restoreTask(button.dataset.restoreTask);
      renderTodo();
      renderHistory();
      if (!task) showStatus("This task is no longer in History.");
    } catch (error) {
      showStatus(operationFailure(error, "Corelink could not restore this task.", "Nothing was changed. Check browser storage and try again."));
    }
  }

  function formatHabitSchedule(schedule) {
    if (schedule.type === "daily") return "Daily";
    if (schedule.type === "weekdays") {
      const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return `Selected weekdays: ${schedule.weekdays.map(function (day) { return names[day]; }).join(", ")}`;
    }
    return `Every ${schedule.intervalDays} days`;
  }

  function appendHabitCalendarDay(grid, entry) {
    const day = document.createElement("li");
    day.className = `habit-calendar__day habit-calendar__day--${entry.status}`;
    day.setAttribute("aria-label", `${entry.date}: ${entry.status}`);
    const date = window.CorelinkState.dateFromLocalDateKey(entry.date);
    const number = document.createElement("time");
    number.dateTime = entry.date;
    number.textContent = String(date.getDate());
    const mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = entry.completed ? "✓" : entry.scheduled ? "○" : "–";
    day.append(number, mark);
    grid.appendChild(day);
  }

  function renderHabitCalendar(habit) {
    const calendar = window.CorelinkHabits.getCalendar(habit.id);
    const fragment = document.createDocumentFragment();
    if (!calendar || calendar.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Calendar starts on the habit start date.";
      fragment.appendChild(empty);
      habitDetailCalendar.replaceChildren(fragment);
      return;
    }

    let monthGrid = null;
    let monthKey = "";
    for (const entry of calendar) {
      const date = window.CorelinkState.dateFromLocalDateKey(entry.date);
      const nextMonthKey = `${date.getFullYear()}-${date.getMonth()}`;
      if (nextMonthKey !== monthKey) {
        monthKey = nextMonthKey;
        const month = document.createElement("section");
        month.className = "habit-calendar__month";
        const heading = document.createElement("h4");
        heading.textContent = date.toLocaleDateString([], { month: "long", year: "numeric" });
        month.appendChild(heading);
        const weekdays = document.createElement("div");
        weekdays.className = "habit-calendar__weekdays";
        weekdays.setAttribute("aria-hidden", "true");
        for (const weekday of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
          const label = document.createElement("span");
          label.textContent = weekday;
          weekdays.appendChild(label);
        }
        month.appendChild(weekdays);
        monthGrid = document.createElement("ol");
        monthGrid.className = "habit-calendar__days";
        monthGrid.setAttribute("aria-label", `Dates for ${heading.textContent}`);
        const firstOfMonth = window.CorelinkState.dateFromLocalDateKey(
          `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`
        );
        for (let blank = 0; blank < firstOfMonth.getDay(); blank += 1) {
          const placeholder = document.createElement("li");
          placeholder.setAttribute("aria-hidden", "true");
          monthGrid.appendChild(placeholder);
        }
        month.appendChild(monthGrid);
        fragment.appendChild(month);
      }
      appendHabitCalendarDay(monthGrid, entry);
    }
    habitDetailCalendar.replaceChildren(fragment);
  }

  function renderHabitHistory(habit) {
    const history = window.CorelinkHabits.getCompletionHistory(habit.id);
    const fragment = document.createDocumentFragment();
    if (history.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No completions yet.";
      fragment.appendChild(empty);
    } else {
      const list = document.createElement("ul");
      list.className = "habit-detail-history__list";
      for (const dateKey of history.slice().reverse()) {
        const item = document.createElement("li");
        const time = document.createElement("time");
        time.dateTime = dateKey;
        time.textContent = window.CorelinkState.dateFromLocalDateKey(dateKey)
          .toLocaleDateString([], { dateStyle: "medium" });
        item.appendChild(time);
        list.appendChild(item);
      }
      fragment.appendChild(list);
    }
    habitDetailHistory.replaceChildren(fragment);
  }

  function renderHabitDetails(habit) {
    const startDate = window.CorelinkState.dateFromLocalDateKey(habit.startDate)
      .toLocaleDateString([], { dateStyle: "medium" });
    habitDetailSchedule.textContent = `${formatHabitSchedule(habit.schedule)} · Started ${startDate}`;
    const streaks = window.CorelinkHabits.getStreaks(habit.id);
    habitDetailStreaks.textContent = `Current streak: ${streaks.current} · Best streak: ${streaks.best}`;
    const today = window.CorelinkState.localDateKey(new Date());
    const status = window.CorelinkHabits.getDayStatus(habit.id, today);
    habitDetailComplete.disabled = !status.scheduled && !status.completed;
    habitDetailComplete.textContent = status.completed
      ? "Undo today"
      : status.scheduled ? "Complete today" : "Not scheduled today";
    habitDetailTodayStatus.textContent = status.completed
      ? "This habit is complete for today."
      : status.scheduled ? "This habit is scheduled today." : "This habit is not scheduled today.";
    renderHabitCalendar(habit);
    renderHabitHistory(habit);
  }

  async function completeHabitFromDetails() {
    if (!activeHabitId) return;
    try {
      const id = activeHabitId;
      const status = window.CorelinkHabits.getDayStatus(id);
      if (status && status.completed) await window.CorelinkHabits.uncompleteHabit(id);
      else await window.CorelinkHabits.completeHabit(id);
      renderHabits();
      const updatedHabit = window.CorelinkHabits.getHabit(id);
      if (updatedHabit) renderHabitDetails(updatedHabit);
      returnFocusElement = [...document.querySelectorAll("[data-habit-open]")]
        .find(function (trigger) { return trigger.dataset.habitId === id; }) || returnFocusElement;
      detailCloseButton.focus();
    } catch (error) {
      habitDetailTodayStatus.textContent = operationFailure(
        error,
        "Corelink could not update this habit.",
        "The habit was not changed. Check browser storage and try again."
      );
    }
  }

  async function deleteHabitFromDetails() {
    if (!activeHabitId) return;
    const habit = window.CorelinkHabits.getHabit(activeHabitId);
    if (!habit) return;
    const sure = await askConfirm({ title: "Delete habit?", message: `"${habit.name}" and its whole history will be deleted. This can't be undone.`, kind: "habits" });
    if (!sure) return;
    try {
      await window.CorelinkHabits.deleteHabit(habit.id);
      closeDetails();
      renderHabits();
    } catch (error) {
      habitDetailTodayStatus.textContent = operationFailure(
        error,
        "Corelink could not delete this habit.",
        "The habit was not deleted. Check browser storage and try again."
      );
    }
  }

  function renderHabit(habit, today) {
    const article = document.createElement("article");
    article.className = "habit-item";

    const header = document.createElement("div");
    header.className = "habit-item__header";
    const information = document.createElement("div");
    const name = document.createElement("h3");
    name.className = "habit-item__name";
    const detailTrigger = document.createElement("button");
    detailTrigger.type = "button";
    detailTrigger.className = "habit-item__open";
    detailTrigger.dataset.habitOpen = "true";
    detailTrigger.dataset.habitId = habit.id;
    detailTrigger.setAttribute("aria-haspopup", "dialog");
    detailTrigger.setAttribute("aria-controls", "detail-dialog");
    detailTrigger.textContent = habit.name;
    name.appendChild(detailTrigger);
    information.appendChild(name);

    const schedule = document.createElement("p");
    schedule.className = "habit-item__streak";
    schedule.textContent = formatHabitSchedule(habit.schedule);
    information.appendChild(schedule);

    const streaks = window.CorelinkHabits.getStreaks(habit.id);
    const streak = document.createElement("p");
    streak.className = "habit-item__streak";
    streak.textContent = `Current streak: ${streaks.current} ${streaks.current === 1 ? "day" : "days"}`;
    information.appendChild(streak);
    header.appendChild(information);

    const status = window.CorelinkHabits.getDayStatus(habit.id, today);
    if (status.completed) article.classList.add("habit-item--completed");
    const completionLabel = document.createElement("label");
    completionLabel.className = "habit-completion";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = status.completed;
    checkbox.disabled = !status.scheduled && !status.completed;
    checkbox.dataset.habitComplete = "true";
    checkbox.dataset.habitId = habit.id;
    checkbox.setAttribute("aria-label", status.completed
      ? `${habit.name} completed today, uncheck to undo`
      : status.scheduled ? `Mark ${habit.name} complete today` : `${habit.name} is not scheduled today`);
    const completionText = document.createElement("span");
    completionText.textContent = status.completed
      ? "Done today"
      : status.scheduled ? "Complete today" : "Not scheduled";
    completionLabel.append(checkbox, completionText);
    header.appendChild(completionLabel);
    article.appendChild(header);

    const weekLabel = document.createElement("p");
    weekLabel.className = "habit-item__week-label";
    weekLabel.textContent = "Past seven days";
    article.appendChild(weekLabel);

    const week = document.createElement("ol");
    week.className = "habit-week";
    week.setAttribute("aria-label", `Past seven days for ${habit.name}`);
    const todayDate = window.CorelinkState.dateFromLocalDateKey(today);
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(todayDate);
      date.setDate(date.getDate() - offset);
      const dateKey = window.CorelinkState.localDateKey(date);
      const dayStatus = window.CorelinkHabits.getDayStatus(habit.id, dateKey);
      const day = document.createElement("li");
      day.className = `habit-week__day habit-week__day--${dayStatus.status}`;
      day.setAttribute("aria-label", `${dateKey}: ${dayStatus.status}`);
      const dayName = document.createElement("time");
      dayName.dateTime = dateKey;
      dayName.textContent = date.toLocaleDateString([], { weekday: "short" });
      const mark = document.createElement("span");
      mark.className = "habit-week__mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = dayStatus.completed ? "✓" : dayStatus.scheduled ? "○" : "–";
      day.append(dayName, mark);
      week.appendChild(day);
    }
    article.appendChild(week);
    return article;
  }

  function renderHabits() {
    if (!habitList) return;
    const habits = window.CorelinkHabits.getHabits();
    const fragment = document.createDocumentFragment();
    if (habits.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "empty-state";
      emptyState.textContent = "No habits yet.";
      fragment.appendChild(emptyState);
    } else {
      for (const habit of habits) {
        fragment.appendChild(renderHabit(habit, window.CorelinkState.localDateKey(new Date())));
      }
    }
    habitList.replaceChildren(fragment);
    habitList.setAttribute("aria-busy", "false");
    window.CorelinkCards.renderHabits(habits, window.CorelinkState.localDateKey(new Date()));
    renderToday();
  }

  function renderHabitsUnavailable() {
    window.CorelinkCards.showMessage("habits", "Habits could not be loaded.");
    if (!habitList) return;
    habitList.textContent = "Habits could not be loaded. Refresh to try again.";
    habitList.setAttribute("aria-busy", "false");
  }

  async function handleHabitSubmit(event) {
    event.preventDefault();
    const name = habitNameInput.value.trim();
    if (!name) {
      habitNameInput.setCustomValidity("Enter a habit name.");
      habitNameInput.reportValidity();
      return;
    }
    habitNameInput.setCustomValidity("");

    const schedule = { type: habitSchedule.value };
    if (schedule.type === "weekdays") {
      schedule.weekdays = [...habitForm.querySelectorAll("input[name=habit-weekday]:checked")]
        .map(function (checkbox) { return Number(checkbox.value); });
      if (schedule.weekdays.length === 0) {
        showHabitStatus("Choose at least one weekday.");
        return;
      }
    }
    if (schedule.type === "interval") {
      schedule.intervalDays = Number(habitInterval.value);
      if (!Number.isInteger(schedule.intervalDays) || schedule.intervalDays < 1) {
        showHabitStatus("Enter a whole number of days greater than zero.");
        return;
      }
    }

    try {
      await window.CorelinkHabits.createHabit({ name, schedule });
      habitForm.reset();
      syncHabitScheduleControls();
      showHabitStatus("");
      renderHabits();
      if (createDialog && createDialog.open) createDialog.close();
    } catch (error) {
      showHabitStatus(operationFailure(error, "Corelink could not save this habit.", "Nothing was saved. Check browser storage and try again."));
    }
  }

  async function handleHabitCompletion(event) {
    if (!(event.target instanceof HTMLInputElement) || !event.target.matches("[data-habit-complete]")) return;
    const checkbox = event.target;
    try {
      if (checkbox.checked) await window.CorelinkHabits.completeHabit(checkbox.dataset.habitId);
      else await window.CorelinkHabits.uncompleteHabit(checkbox.dataset.habitId);
      showHabitStatus("");
      renderHabits();
    } catch (error) {
      showHabitStatus(operationFailure(error, "Corelink could not update this habit.", "Nothing was saved. Check browser storage and try again."));
      renderHabits();
    }
  }

  function syncHabitScheduleControls() {
    if (!habitSchedule) return;
    habitWeekdays.hidden = habitSchedule.value !== "weekdays";
    habitIntervalField.hidden = habitSchedule.value !== "interval";
  }

  function showNoteStatus(message) {
    if (noteSaveStatus) noteSaveStatus.textContent = message;
  }

  function formatNoteDate(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const key = window.CorelinkState.localDateKey(date);
    const today = window.CorelinkState.localDateKey(new Date());
    if (key === today) return `Edited ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return `Edited ${date.toLocaleDateString([], sameYear ? { month: "short", day: "numeric" } : { dateStyle: "medium" })}`;
  }

  function renderNotes() {
    if (!notesList) return;
    const allNotes = window.CorelinkNotes.getNotes();
    const query = notesSearchInput ? notesSearchInput.value.trim() : "";
    const notes = window.CorelinkNotes.searchNotes(query);
    const fragment = document.createDocumentFragment();
    if (allNotes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No notes yet.";
      fragment.appendChild(empty);
    } else if (notes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = `No notes match “${query}”.`;
      fragment.appendChild(empty);
    } else {
      for (const note of notes) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "note-list-item";
        button.dataset.noteId = note.id;
        button.setAttribute("aria-pressed", note.id === activeNoteId ? "true" : "false");
        const title = document.createElement("span");
        title.className = "note-list-item__title";
        title.textContent = window.CorelinkNotes.getDisplayTitle(note);
        const preview = document.createElement("span");
        preview.className = "note-list-item__preview";
        preview.textContent = window.CorelinkNotes.getSnippet(note);
        preview.hidden = !preview.textContent;
        const metadata = document.createElement("span");
        metadata.className = "note-list-item__meta";
        const labels = [formatNoteDate(note.updatedAt)];
        if (note.pinned) labels.unshift("Pinned");
        if (Array.isArray(note.tags) && note.tags.length) labels.push(note.tags.map(function (tag) { return `#${tag}`; }).join(" "));
        metadata.textContent = labels.filter(Boolean).join(" · ");
        button.append(title, preview, metadata);
        fragment.appendChild(button);
      }
    }
    notesList.replaceChildren(fragment);
    notesList.setAttribute("aria-busy", "false");
  }

  function appendInlineFormatting(parent, text) {
    const pattern = /(\*\*.+?\*\*|~~.+?~~|`[^`]+`|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const token = match[0];
      let element;
      let value;
      if (token.startsWith("**")) {
        element = document.createElement("strong");
        value = token.slice(2, -2);
      } else if (token.startsWith("~~")) {
        element = document.createElement("del");
        value = token.slice(2, -2);
      } else if (token.startsWith("`")) {
        element = document.createElement("code");
        value = token.slice(1, -1);
      } else {
        element = document.createElement("em");
        value = token.slice(1, -1);
      }
      element.textContent = value;
      parent.appendChild(element);
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < text.length || text.length === 0) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderNotePreview() {
    if (!notePreview) return;
    const fragment = document.createDocumentFragment();
    const lines = noteContentInput.value.split(/\r?\n/);
    lines.forEach(function (line, index) {
      if (!line.trim()) {
        const spacer = document.createElement("div");
        spacer.className = "note-preview__spacer";
        spacer.setAttribute("aria-hidden", "true");
        fragment.appendChild(spacer);
        return;
      }
      const heading = line.match(/^#{1,3}\s+(.*)$/);
      const checklist = line.match(/^(\s*-\s+\[)([ xX])(\]\s*)(.*)$/);
      const bullet = line.match(/^\s*[-*]\s+(.*)$/);
      if (checklist) {
        const label = document.createElement("label");
        label.className = "note-preview__checklist-item";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = checklist[2].toLowerCase() === "x";
        checkbox.dataset.checklistLine = String(index);
        checkbox.setAttribute("aria-label", `Toggle checklist item ${index + 1}`);
        const itemText = document.createElement("span");
        appendInlineFormatting(itemText, checklist[4]);
        label.append(checkbox, itemText);
        fragment.appendChild(label);
      } else if (heading) {
        const element = document.createElement("h4");
        element.className = "note-preview__heading";
        appendInlineFormatting(element, heading[1]);
        fragment.appendChild(element);
      } else {
        const paragraph = document.createElement("p");
        if (bullet) {
          paragraph.className = "note-preview__bullet";
          paragraph.appendChild(document.createTextNode("• "));
          appendInlineFormatting(paragraph, bullet[1]);
        } else {
          appendInlineFormatting(paragraph, line);
        }
        fragment.appendChild(paragraph);
      }
    });
    notePreview.replaceChildren(fragment);
  }

  function applyNoteFormat(format) {
    const value = noteContentInput.value;
    const start = noteContentInput.selectionStart;
    const end = noteContentInput.selectionEnd;
    if (format === "heading") {
      const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const lineEndIndex = value.indexOf("\n", end);
      const lineEnd = lineEndIndex < 0 ? value.length : lineEndIndex;
      const line = value.slice(lineStart, lineEnd).replace(/^#{1,3}\s+/, "");
      const replacement = `## ${line}`;
      noteContentInput.value = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
      noteContentInput.setSelectionRange(lineStart + replacement.length, lineStart + replacement.length);
    } else {
      const markers = { bold: "**", italic: "*", strike: "~~", code: "`" };
      const marker = markers[format];
      if (!marker) return;
      const selected = value.slice(start, end) || "text";
      const replacement = `${marker}${selected}${marker}`;
      noteContentInput.value = value.slice(0, start) + replacement + value.slice(end);
      noteContentInput.setSelectionRange(start + marker.length, start + marker.length + selected.length);
    }
    noteContentInput.focus();
    noteContentInput.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function addChecklistItem() {
    const value = noteContentInput.value;
    const start = noteContentInput.selectionStart;
    const end = noteContentInput.selectionEnd;
    const prefix = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const insertion = `${prefix}- [ ] `;
    noteContentInput.value = value.slice(0, start) + insertion + value.slice(end);
    const cursor = start + insertion.length;
    noteContentInput.setSelectionRange(cursor, cursor);
    noteContentInput.focus();
    noteContentInput.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function handleChecklistToggle(event) {
    if (!(event.target instanceof HTMLInputElement) || !event.target.matches("[data-checklist-line]")) return;
    const index = Number(event.target.dataset.checklistLine);
    const lines = noteContentInput.value.split(/\r?\n/);
    const checklist = lines[index] && lines[index].match(/^(\s*-\s+\[)([ xX])(\])(\s*.*)$/);
    if (!checklist) {
      renderNotePreview();
      return;
    }
    lines[index] = `${checklist[1]}${event.target.checked ? "x" : " "}${checklist[3]}${checklist[4]}`;
    noteContentInput.value = lines.join("\n");
    scheduleNoteSave(true);
  }

  function queueNoteSave() {
    const title = noteTitleInput.value;
    const tags = noteTagsInput.value.split(",").map(function (tag) { return tag.trim(); }).filter(Boolean);
    const content = noteContentInput.value;
    const pinned = notePinButton.getAttribute("aria-pressed") === "true";
    if (!activeNoteId && !title.trim() && !content.trim() && tags.length === 0 && !pinned) {
      showNoteStatus("Your note will save as you type.");
      return Promise.resolve();
    }

    const save = function () {
      showNoteStatus("Saving…");
      const operation = activeNoteId
        ? window.CorelinkNotes.updateNote(activeNoteId, { title, content, tags, pinned })
        : window.CorelinkNotes.createNote({ title, content, tags, pinned });
      return operation.then(function (note) {
        if (!note) throw new Error("This note could not be found.");
        activeNoteId = note.id;
        noteDeleteButton.hidden = false;
        renderNotes();
        showNoteStatus("Saved");
      });
    };

    const pending = noteSaveQueue.then(save).then(function (note) {
      noteSaveError = null;
      return note;
    }).catch(function (error) {
      noteSaveError = error;
      showNoteStatus(operationFailure(error, "Corelink could not save this note.", "Your previous saved note is unchanged. Check browser storage and try again."));
      throw error;
    });
    noteSaveQueue = pending.catch(function () {});
    return pending;
  }

  function scheduleNoteSave(skipPreview) {
    if (noteSaveTimer) window.clearTimeout(noteSaveTimer);
    if (!skipPreview) renderNotePreview();
    showNoteStatus("Unsaved changes");
    noteSaveTimer = window.setTimeout(function () {
      noteSaveTimer = null;
      queueNoteSave().catch(function () {});
    }, 350);
  }

  async function flushNoteSave() {
    if (noteSaveTimer) {
      window.clearTimeout(noteSaveTimer);
      noteSaveTimer = null;
      await queueNoteSave();
    } else {
      await noteSaveQueue;
    }
    if (noteSaveError) throw noteSaveError;
  }

  async function openNote(id, trigger) {
    await flushNoteSave();
    const note = window.CorelinkNotes.getNote(id);
    if (!note) {
      renderNotes();
      return;
    }
    activeNoteId = note.id;
    noteTitleInput.value = note.title || "";
    noteTagsInput.value = Array.isArray(note.tags) ? note.tags.join(", ") : "";
    noteContentInput.value = note.content;
    renderNotePreview();
    notePinButton.setAttribute("aria-pressed", note.pinned ? "true" : "false");
    notePinButton.textContent = note.pinned ? "Unpin note" : "Pin note";
    noteDeleteButton.hidden = false;
    showNoteStatus("Saved");
    renderNotes();
    openNoteDialog("Edit note", trigger);
    noteContentInput.focus();
  }

  async function createNewNote(trigger) {
    try {
      await flushNoteSave();
    } catch (error) {
      showNoteStatus(operationFailure(error, "This note could not be saved.", "Your unsaved changes are still in the editor. Check browser storage and try again."));
      return;
    }
    activeNoteId = null;
    noteTitleInput.value = "";
    noteTagsInput.value = "";
    noteContentInput.value = "";
    renderNotePreview();
    notePinButton.setAttribute("aria-pressed", "false");
    notePinButton.textContent = "Pin note";
    noteDeleteButton.hidden = true;
    showNoteStatus("Your note will save as you type.");
    renderNotes();
    openNoteDialog("New note", trigger);
    noteContentInput.focus();
  }

  function openNoteDialog(title, trigger) {
    if (!noteDialog || typeof noteDialog.showModal !== "function") return;
    noteDialogTitle.textContent = title;
    if (!noteDialog.open) {
      noteDialogTrigger = trigger || document.activeElement;
      noteDialog.showModal();
    }
    noteDialog.scrollTop = 0;
  }

  // Closing the note popup saves first; on failure the popup stays open with the text intact.
  async function requestCloseNoteDialog() {
    if (!noteDialog || !noteDialog.open) return;
    try {
      await flushNoteSave();
    } catch (error) {
      showNoteStatus(operationFailure(error, "This note could not be saved.", "Your unsaved changes are still in the editor. Check browser storage and try again."));
      return;
    }
    noteDialog.close();
  }

  async function deleteCurrentNote() {
    if (!activeNoteId) return;
    const sure = await askConfirm({ title: "Delete note?", message: "This note will be deleted. This can't be undone.", kind: "notes" });
    if (!sure) return;
    try {
      await flushNoteSave();
      await window.CorelinkNotes.deleteNote(activeNoteId);
      activeNoteId = null;
      noteTitleInput.value = "";
      noteTagsInput.value = "";
      noteContentInput.value = "";
      renderNotePreview();
      notePinButton.setAttribute("aria-pressed", "false");
      notePinButton.textContent = "Pin note";
      noteDeleteButton.hidden = true;
      showNoteStatus("Note deleted");
      renderNotes();
      if (noteDialog && noteDialog.open) noteDialog.close();
    } catch (error) {
      showNoteStatus(operationFailure(error, "Corelink could not delete this note.", "The note was not deleted. Check browser storage and try again."));
    }
  }

  function initializeNotes() {
    notesList = document.getElementById("notes-list");
    notesSearchInput = document.getElementById("notes-search");
    noteTitleInput = document.getElementById("note-title");
    noteTagsInput = document.getElementById("note-tags");
    noteContentInput = document.getElementById("note-content");
    notePreview = document.getElementById("note-preview");
    noteFormatToolbar = document.querySelector(".note-format-toolbar");
    noteAddChecklistButton = document.getElementById("note-add-checklist");
    noteSaveStatus = document.getElementById("note-save-status");
    noteDeleteButton = document.getElementById("note-delete");
    notePinButton = document.getElementById("note-pin");
    noteDialog = document.getElementById("note-dialog");
    noteDialogTitle = document.getElementById("note-dialog-title");
    if (!notesList || !noteTitleInput || !noteContentInput || !noteDeleteButton) return;
    if (noteDialog) {
      document.getElementById("note-dialog-close").addEventListener("click", requestCloseNoteDialog);
      noteDialog.addEventListener("cancel", function (event) {
        event.preventDefault();
        requestCloseNoteDialog();
      });
      noteDialog.addEventListener("click", function (event) {
        if (event.target === noteDialog) requestCloseNoteDialog();
      });
      noteDialog.addEventListener("close", function () {
        const trigger = noteDialogTrigger;
        noteDialogTrigger = null;
        if (trigger && trigger.isConnected && typeof trigger.focus === "function") trigger.focus();
      });
    }
    notesSearchInput.addEventListener("input", renderNotes);
    notesList.addEventListener("click", function (event) {
      const button = event.target.closest("[data-note-id]");
      if (button) openNote(button.dataset.noteId, button).catch(function (error) {
        showNoteStatus(operationFailure(error, "This note could not be saved.", "Your unsaved changes are still in the editor. Check browser storage and try again."));
      });
    });
    noteTitleInput.addEventListener("input", scheduleNoteSave);
    noteTagsInput.addEventListener("input", scheduleNoteSave);
    noteContentInput.addEventListener("input", scheduleNoteSave);
    noteFormatToolbar.addEventListener("click", function (event) {
      const button = event.target.closest("[data-note-format]");
      if (button) applyNoteFormat(button.dataset.noteFormat);
    });
    noteAddChecklistButton.addEventListener("click", addChecklistItem);
    notePreview.addEventListener("change", handleChecklistToggle);
    renderNotePreview();
    notePinButton.addEventListener("click", function () {
      const pinned = notePinButton.getAttribute("aria-pressed") !== "true";
      notePinButton.setAttribute("aria-pressed", pinned ? "true" : "false");
      notePinButton.textContent = pinned ? "Unpin note" : "Pin note";
      scheduleNoteSave();
    });
    noteDeleteButton.addEventListener("click", deleteCurrentNote);
    window.addEventListener("pagehide", function () {
      if (noteSaveTimer) {
        window.clearTimeout(noteSaveTimer);
        noteSaveTimer = null;
        queueNoteSave().catch(function () {});
      }
    });
  }

  function renderNotesUnavailable() {
    window.CorelinkCards.showMessage("week", "Week ahead could not be loaded.");
    if (!notesList) return;
    notesList.textContent = "Notes could not be loaded. Refresh to try again.";
    notesList.setAttribute("aria-busy", "false");
    showNoteStatus("Saved notes could not be loaded. Refresh to try again.");
  }

  function initializeHabits() {
    habitForm = document.getElementById("habit-quick-entry");
    habitNameInput = document.getElementById("habit-name");
    habitEntryStatus = document.getElementById("habit-entry-status");
    habitList = document.getElementById("habit-list");
    habitSchedule = document.getElementById("habit-schedule");
    habitWeekdays = document.getElementById("habit-weekdays");
    habitIntervalField = document.getElementById("habit-interval-field");
    habitInterval = document.getElementById("habit-interval");
    if (!habitForm || !habitNameInput || !habitList) return;
    habitForm.addEventListener("submit", handleHabitSubmit);
    habitSchedule.addEventListener("change", syncHabitScheduleControls);
    habitNameInput.addEventListener("input", function () {
      habitNameInput.setCustomValidity("");
      showHabitStatus("");
    });
    habitList.addEventListener("change", handleHabitCompletion);
    syncHabitScheduleControls();
  }

  function renderTodoUnavailable() {
    window.CorelinkCards.showMessage("todo", "Tasks could not be loaded.");
    for (const section of TASK_SECTIONS) {
      const container = document.querySelector(`[data-task-section="${section}"]`);
      if (!container) continue;
      const group = container.closest(".todo-section");
      if (group) group.hidden = true;
      container.replaceChildren();
      container.setAttribute("aria-busy", "false");
    }
    const emptyState = document.getElementById("todo-empty-state");
    if (emptyState) {
      emptyState.textContent = "Tasks could not be loaded. Refresh to try again.";
      emptyState.hidden = false;
    }
    if (taskHistoryContent) taskHistoryContent.textContent = "History could not be loaded. Refresh to try again.";
  }

  async function handleTaskSubmit(event) {
    event.preventDefault();
    const title = taskTitleInput.value.trim();
    if (!title) {
      taskTitleInput.setCustomValidity("Enter a task title.");
      taskTitleInput.reportValidity();
      return;
    }
    taskTitleInput.setCustomValidity("");
    try {
      await window.CorelinkTasks.createTask(newTaskDueDate ? { title, dueDate: newTaskDueDate } : { title });
      taskForm.reset();
      showTaskStatus("");
      renderTodo();
      if (createDialog && createDialog.open) createDialog.close();
    } catch (error) {
      showTaskStatus(operationFailure(error, "Corelink could not save this task.", "Nothing was saved. Check browser storage and try again."));
    }
  }

  function initializeTaskEntry() {
    taskForm = document.getElementById("task-quick-entry");
    taskTitleInput = document.getElementById("task-title");
    taskEntryStatus = document.getElementById("task-entry-status");
    if (!taskForm || !taskTitleInput) return;
    taskForm.addEventListener("submit", handleTaskSubmit);
    taskTitleInput.addEventListener("input", function () {
      taskTitleInput.setCustomValidity("");
    });
  }

  function refreshFixedTasks() {
    if (!taskRefreshPromise) {
      taskRefreshPromise = window.CorelinkTasks.refreshFixedOccurrences()
        .finally(function () { taskRefreshPromise = null; });
    }
    return taskRefreshPromise;
  }

  async function refreshTasksOnResume() {
    if (document.documentElement.dataset.appState !== "ready") return;
    try {
      const tasksChanged = await refreshFixedTasks();
      if (tasksChanged) renderTodo();
      syncReminderDateInput();
      renderHabits();
    } catch (error) {
      showStatus(operationFailure(error, "Corelink could not refresh recurring tasks.", "Saved data is still available. Check browser storage and refresh to retry."));
    }
  }

  // The date changed while the page was open (midnight, or waking from sleep):
  // refresh recurring tasks and redraw every card that depends on "today".
  function checkForNewDay(now) {
    const dateKey = window.CorelinkState.localDateKey(now);
    if (dateKey === shownDateKey) return;
    if (document.documentElement.dataset.appState !== "ready") return;
    shownDateKey = dateKey;
    refreshForNewDay();
  }

  async function refreshForNewDay() {
    try {
      await refreshFixedTasks();
    } catch (error) {
      showStatus(operationFailure(error, "Corelink could not refresh recurring tasks.", "Saved data is still available. Check browser storage and refresh to retry."));
    }
    syncReminderDateInput();
    renderTodo();
    renderHistory();
    renderHabits();
  }

  // Another tab saved: show the newest data. Open editors keep what you typed.
  function renderAfterExternalChange() {
    if (document.documentElement.dataset.appState !== "ready") return;
    renderTodo();
    renderHistory();
    renderHabits();
    renderNotes();
  }

  async function startApp() {
    appStatus = document.getElementById("app-status");
    initializeDashboardNavigation();
    initializeDashboardClock();
    initializeCreateDialog();
    initializeDetailDialog();
    initializeToday();
    initializeTaskEntry();
    initializeHabits();
    initializeNotes();
    initializeBackupControls();
    document.documentElement.dataset.appState = "loading";
    showStatus("Loading your saved data…");
    try {
      await window.CorelinkState.initialize();
    } catch (error) {
      document.documentElement.dataset.appState = "error";
      showStatus(operationFailure(
        error,
        "Corelink could not load saved data.",
        "Your existing browser data was left unchanged. Refresh to retry; if this continues, close other Corelink tabs."
      ));
      renderTodoUnavailable();
      renderHabitsUnavailable();
      renderTodayUnavailable();
      renderNotesUnavailable();
      return;
    }

    renderTodo();
    renderHistory();
    renderHabits();
    renderNotes();
    window.CorelinkFocus.initialize();
    shownDateKey = window.CorelinkState.localDateKey(new Date());
    document.documentElement.dataset.appState = "ready";
    window.CorelinkState.onExternalChange(renderAfterExternalChange);
    setBackupControlsDisabled(false);
    updateBackupReminder();

    try {
      const tasksChanged = await refreshFixedTasks();
      if (tasksChanged) {
        renderTodo();
        renderHistory();
      }
      showStatus("");
    } catch (error) {
      showStatus(operationFailure(
        error,
        "Saved data loaded, but recurring tasks could not be refreshed.",
        "Your saved data is still available. Check browser storage and refresh to retry."
      ));
    }
  }

  window.addEventListener("pageshow", refreshTasksOnResume);
  document.addEventListener("corelink:sync-status", updateBackupReminder);
  window.addEventListener("focus", updateDashboardClock);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    window.CorelinkState.reload();
    refreshTasksOnResume();
    updateBackupReminder();
  });

  window.CorelinkApp = Object.freeze({ openDetails, closeDetails, askConfirm });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startApp, { once: true });
  } else {
    startApp();
  }
})();
