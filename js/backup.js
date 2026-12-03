(function () {
  "use strict";

  const BACKUP_FORMAT = "corelink-backup";
  const FORMAT_VERSION = 1;
  const COLLECTIONS = ["tasks", "taskHistory", "habits", "notes", "reminders"];
  const PRIORITIES = new Set(["High", "Normal", "Low"]);

  class BackupError extends Error {
    constructor(code, message, cause) {
      super(message);
      this.name = "BackupError";
      this.code = code;
      if (cause !== undefined) this.cause = cause;
    }
  }

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function fail(message, code) {
    throw new BackupError(code || "invalid_backup", message);
  }

  function requireId(record, label) {
    if (typeof record.id !== "string" || !record.id.trim()) fail(`${label} has no valid ID.`);
  }

  function requireText(value, label, allowEmpty) {
    if (typeof value !== "string" || (!allowEmpty && !value.trim())) {
      fail(`${label} must be ${allowEmpty ? "text" : "non-empty text"}.`);
    }
  }

  function validateTimestamp(value, label, nullable) {
    if (nullable && value == null) return;
    if (typeof value !== "string" || !Number.isFinite(new Date(value).getTime())) {
      fail(`${label} must be a valid timestamp.`);
    }
  }

  function validateDate(value, label, nullable) {
    if (nullable && value == null) return;
    try {
      window.CorelinkState.dateFromLocalDateKey(value);
    } catch (error) {
      fail(`${label} must be a valid local date in YYYY-MM-DD format.`);
    }
  }

  function validateTime(value, label, nullable) {
    if (nullable && value == null) return;
    if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      fail(`${label} must use 24-hour HH:mm format.`);
    }
  }

  function validateRecurrence(value, label) {
    if (value == null) return;
    if (!isRecord(value) || !["daily", "weekdays", "interval"].includes(value.type) ||
        !["fixed", "completion"].includes(value.mode)) {
      fail(`${label} has invalid recurrence settings.`);
    }
    validateDate(value.anchorDate, `${label} recurrence anchor`, false);
    if (value.type === "weekdays") {
      if (!Array.isArray(value.weekdays) || value.weekdays.length === 0 ||
          value.weekdays.some(function (day) { return !Number.isInteger(day) || day < 0 || day > 6; }) ||
          new Set(value.weekdays).size !== value.weekdays.length) {
        fail(`${label} has an invalid weekday schedule.`);
      }
    }
    if (value.type === "interval" && (!Number.isInteger(value.intervalDays) || value.intervalDays < 1)) {
      fail(`${label} has an invalid recurrence interval.`);
    }
    if (!Array.isArray(value.completionHistory)) fail(`${label} has invalid recurrence history.`);
    value.completionHistory.forEach(function (date, index) {
      validateTimestamp(date, `${label} recurrence completion ${index + 1}`, false);
    });
  }

  function validateTask(record, label, requireCompletion) {
    if (!isRecord(record)) fail(`${label} must be an object.`);
    requireId(record, label);
    requireText(record.title, `${label} title`, false);
    requireText(record.details, `${label} details`, true);
    if (!PRIORITIES.has(record.priority)) fail(`${label} has an invalid priority.`);
    validateDate(record.dueDate, `${label} due date`, true);
    validateTime(record.dueTime, `${label} due time`, true);
    if (record.dueTime != null && record.dueDate == null) fail(`${label} has a due time without a due date.`);
    validateTimestamp(record.completedAt, `${label} completion`, true);
    validateTimestamp(record.createdAt, `${label} creation time`, false);
    validateTimestamp(record.updatedAt, `${label} update time`, false);
    validateRecurrence(record.recurrence, label);
    if (record.recurrence != null && record.dueDate == null) fail(`${label} has recurrence without a due date.`);
    if (requireCompletion && record.completedAt == null) fail(`${label} must have a completion time.`);
  }

  function validateHabit(record, label) {
    if (!isRecord(record)) fail(`${label} must be an object.`);
    requireId(record, label);
    requireText(record.name, `${label} name`, false);
    if (!isRecord(record.schedule) || !["daily", "weekdays", "interval"].includes(record.schedule.type)) {
      fail(`${label} has an invalid schedule.`);
    }
    if (record.schedule.type === "weekdays" &&
        (!Array.isArray(record.schedule.weekdays) || record.schedule.weekdays.length === 0 ||
          record.schedule.weekdays.some(function (day) { return !Number.isInteger(day) || day < 0 || day > 6; }) ||
          new Set(record.schedule.weekdays).size !== record.schedule.weekdays.length)) {
      fail(`${label} has an invalid weekday schedule.`);
    }
    if (record.schedule.type === "interval" &&
        (!Number.isInteger(record.schedule.intervalDays) || record.schedule.intervalDays < 1)) {
      fail(`${label} has an invalid interval schedule.`);
    }
    validateDate(record.startDate, `${label} start date`, false);
    if (!Array.isArray(record.completionDates)) fail(`${label} has invalid completion history.`);
    const dates = new Set();
    record.completionDates.forEach(function (date, index) {
      validateDate(date, `${label} completion ${index + 1}`, false);
      if (dates.has(date)) fail(`${label} has duplicate completion dates.`);
      dates.add(date);
    });
    validateTimestamp(record.createdAt, `${label} creation time`, false);
    validateTimestamp(record.updatedAt, `${label} update time`, false);
  }

  function validateNote(record, label) {
    if (!isRecord(record)) fail(`${label} must be an object.`);
    requireId(record, label);
    if (record.title != null) requireText(record.title, `${label} title`, true);
    requireText(record.content, `${label} content`, true);
    if (record.tags != null && (!Array.isArray(record.tags) ||
        record.tags.some(function (tag) { return typeof tag !== "string"; }))) {
      fail(`${label} has invalid tags.`);
    }
    if (record.pinned != null && typeof record.pinned !== "boolean") fail(`${label} has an invalid pin state.`);
    validateTimestamp(record.createdAt, `${label} creation time`, false);
    validateTimestamp(record.updatedAt, `${label} update time`, false);
  }

  function validateReminder(record, label) {
    if (!isRecord(record)) fail(`${label} must be an object.`);
    requireId(record, label);
    requireText(record.title, `${label} title`, false);
    validateDate(record.dueDate, `${label} due date`, false);
    validateTime(record.dueTime, `${label} due time`, true);
    validateTimestamp(record.completedAt, `${label} completion`, true);
    validateTimestamp(record.dismissedAt, `${label} dismissal`, true);
    if (record.completedAt != null && record.dismissedAt != null) {
      fail(`${label} cannot be both completed and dismissed.`);
    }
    validateTimestamp(record.createdAt, `${label} creation time`, false);
    validateTimestamp(record.updatedAt, `${label} update time`, false);
  }

  function validateRecords(envelope) {
    const validators = {
      tasks: function (record, index) { validateTask(record, `Task ${index + 1}`, false); },
      taskHistory: function (record, index) { validateTask(record, `History item ${index + 1}`, true); },
      habits: function (record, index) { validateHabit(record, `Habit ${index + 1}`); },
      notes: function (record, index) { validateNote(record, `Note ${index + 1}`); },
      reminders: function (record, index) { validateReminder(record, `Reminder ${index + 1}`); }
    };
    for (const collection of COLLECTIONS) {
      const ids = new Set();
      envelope.data[collection].forEach(function (record, index) {
        validators[collection](record, index);
        if (ids.has(record.id)) fail(`${collection} contains duplicate IDs.`);
        ids.add(record.id);
      });
    }
  }

  function validateBackup(backup) {
    if (!isRecord(backup) || backup.format !== BACKUP_FORMAT) fail("This is not a Corelink backup.");
    if (backup.formatVersion !== FORMAT_VERSION) {
      fail("This Corelink backup version is not supported.", "unsupported_version");
    }
    validateTimestamp(backup.exportedAt, "Backup export time", false);
    let envelope;
    try {
      envelope = window.CorelinkStorage.validateEnvelope(backup.envelope);
    } catch (error) {
      fail(error && error.message ? error.message : "The backup data envelope is invalid.", error && error.code);
    }
    validateRecords(envelope);
    return JSON.parse(JSON.stringify(envelope));
  }

  function createBackup() {
    return {
      format: BACKUP_FORMAT,
      formatVersion: FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      envelope: window.CorelinkState.getSnapshot()
    };
  }

  function serializeBackup() {
    return JSON.stringify(createBackup(), null, 2);
  }

  function parseBackupText(serialized) {
    if (typeof serialized !== "string") fail("Backup contents must be text.");
    let backup;
    try {
      backup = JSON.parse(serialized);
    } catch (error) {
      throw new BackupError("invalid_json", "The selected file is not valid JSON.", error);
    }
    validateBackup(backup);
    return backup;
  }

  function validateBackupFile(file) {
    if (!file || typeof file.text !== "function") fail("Choose a JSON backup file.", "invalid_file");
    if (typeof file.name !== "string" || !/\.json$/i.test(file.name)) {
      fail("The selected file must have a .json extension.", "invalid_file_type");
    }
    const fileType = typeof file.type === "string" ? file.type.toLowerCase().split(";")[0].trim() : "";
    if (fileType && !["application/json", "text/json", "application/octet-stream"].includes(fileType)) {
      fail("The selected file is not a JSON file.", "invalid_file_type");
    }
  }

  async function readBackupFile(file) {
    validateBackupFile(file);
    let serialized;
    try {
      serialized = await file.text();
    } catch (error) {
      throw new BackupError("file_read_error", "Corelink could not read the selected backup file.", error);
    }
    return parseBackupText(serialized);
  }

  async function restoreBackup(backup, beforeReplace) {
    const envelope = validateBackup(backup);
    if (typeof window.confirm !== "function") {
      throw new BackupError("confirmation_unavailable", "Corelink cannot confirm replacing your current data in this browser.");
    }
    const exportReminder = window.confirm(
      "Before restoring, export a backup of your current Corelink data. Continue to the replacement confirmation?"
    );
    if (!exportReminder) return { status: "cancelled", stage: "export-reminder" };
    const replaceConfirmation = window.confirm(
      "Restore this backup and replace all current Corelink data? This cannot be undone."
    );
    if (!replaceConfirmation) return { status: "cancelled", stage: "replace-confirmation" };
    if (typeof beforeReplace === "function") await beforeReplace();
    await window.CorelinkState.replace(envelope);
    return { status: "restored" };
  }

  async function restoreBackupFile(file, beforeReplace) {
    const backup = await readBackupFile(file);
    return restoreBackup(backup, beforeReplace);
  }

  function downloadBackup() {
    if (typeof Blob !== "function" || !window.URL || typeof window.URL.createObjectURL !== "function") {
      throw new Error("This browser cannot download a Corelink backup.");
    }

    const now = new Date();
    const fileName = `corelink-backup-${window.CorelinkState.localDateKey(now)}.json`;
    const blob = new Blob([serializeBackup()], { type: "application/json;charset=utf-8" });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    link.hidden = true;
    document.body.appendChild(link);

    try {
      link.click();
      markExported(now);
    } finally {
      link.remove();
      window.setTimeout(function () { window.URL.revokeObjectURL(objectUrl); }, 1000);
    }

    return fileName;
  }

  // Backup reminder (FIX-04): a stopgap until cloud sync. The last export time is a
  // per-browser convenience, so it lives in localStorage and every access is guarded.
  const LAST_EXPORT_KEY = "corelink.lastExportAt";
  const REMINDER_DAYS = 7;

  function readLastExport() {
    try {
      const value = Number(window.localStorage.getItem(LAST_EXPORT_KEY));
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function markExported(now) {
    try {
      window.localStorage.setItem(LAST_EXPORT_KEY, String((now || new Date()).getTime()));
    } catch (error) {
      // Storage blocked: the reminder simply can't remember, which is harmless.
    }
  }

  // True when the last export is 7 or more days old. A browser that has never
  // exported starts its 7 days now, so a brand-new user isn't nagged on day one.
  function isBackupDue(now) {
    const time = (now || new Date()).getTime();
    const last = readLastExport();
    if (last === null) {
      markExported(new Date(time));
      return false;
    }
    return time - last >= REMINDER_DAYS * 24 * 60 * 60 * 1000;
  }

  window.CorelinkBackup = Object.freeze({
    markExported,
    isBackupDue,
    createBackup,
    serializeBackup,
    validateBackup,
    parseBackupText,
    readBackupFile,
    restoreBackup,
    restoreBackupFile,
    downloadBackup,
    BackupError
  });
})();
