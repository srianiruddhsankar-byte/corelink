(function () {
  "use strict";

  const DATABASE_NAME = "corelink";
  const DATABASE_VERSION = 1;
  const STORE_NAME = "state";
  const ENVELOPE_KEY = "current";
  const CURRENT_VERSION = 1;
  const REQUIRED_COLLECTIONS = ["tasks", "taskHistory", "habits", "notes", "reminders"];

  class StorageError extends Error {
    constructor(code, message, cause) {
      super(message);
      this.name = "StorageError";
      this.code = code;
      if (cause !== undefined) this.cause = cause;
    }
  }

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // Tasks saved by other tools (for example Jarvis) may carry "normal" or no
  // priority. Fix them to High, Normal or Low (missing or unknown becomes
  // Normal) and return how many records changed.
  const PRIORITY_NAMES = { high: "High", normal: "Normal", low: "Low" };

  function fixTaskPriorities(data) {
    let fixed = 0;
    for (const collection of ["tasks", "taskHistory"]) {
      for (const task of (data && data[collection]) || []) {
        if (!isRecord(task)) continue;
        const key = String(task.priority == null ? "" : task.priority).trim().toLowerCase();
        const priority = PRIORITY_NAMES[key] || "Normal";
        if (task.priority !== priority) {
          task.priority = priority;
          fixed += 1;
        }
      }
    }
    return fixed;
  }

  function createEmptyEnvelope() {
    return {
      version: CURRENT_VERSION,
      data: {
        tasks: [],
        taskHistory: [],
        habits: [],
        notes: [],
        reminders: []
      }
    };
  }

  function validateEnvelope(envelope) {
    if (!isRecord(envelope) || !Number.isInteger(envelope.version)) {
      throw new StorageError(
        "corrupt_data",
        "Corelink data is missing a valid versioned envelope."
      );
    }

    if (envelope.version !== CURRENT_VERSION) {
      throw new StorageError(
        "unsupported_version",
        "This Corelink data version is not supported by this app."
      );
    }

    if (!isRecord(envelope.data)) {
      throw new StorageError(
        "corrupt_data",
        "Corelink data is missing its records."
      );
    }

    for (const collection of REQUIRED_COLLECTIONS) {
      if (!Array.isArray(envelope.data[collection])) {
        throw new StorageError(
          "corrupt_data",
          `Corelink data has an invalid ${collection} collection.`
        );
      }
    }

    return envelope;
  }

  function asStorageError(cause, fallbackCode, fallbackMessage) {
    if (cause instanceof StorageError) return cause;
    if (cause && cause.name === "QuotaExceededError") {
      return new StorageError(
        "quota_exceeded",
        "Browser storage is full. Free some space before saving Corelink data.",
        cause
      );
    }
    if (cause && cause.name === "VersionError") {
      return new StorageError(
        "unsupported_version",
        "This Corelink database version is newer than this app supports.",
        cause
      );
    }
    if (cause && cause.name === "SecurityError") {
      return new StorageError(
        "unavailable",
        "Corelink cannot access this browser's local database.",
        cause
      );
    }
    return new StorageError(fallbackCode, fallbackMessage, cause);
  }

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      let request;
      try {
        if (!window.indexedDB) {
          throw new StorageError(
            "unavailable",
            "IndexedDB is unavailable in this browser."
          );
        }
        request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      } catch (cause) {
        reject(asStorageError(
          cause,
          "unavailable",
          "Corelink could not open browser storage."
        ));
        return;
      }

      let settled = false;
      request.onupgradeneeded = function () {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME);
        }
      };
      request.onblocked = function () {
        if (settled) return;
        settled = true;
        reject(new StorageError(
          "blocked",
          "Corelink storage is blocked by another open app tab. Close other Corelink tabs and try again."
        ));
      };
      request.onerror = function () {
        if (settled) return;
        settled = true;
        reject(asStorageError(
          request.error,
          "open_failed",
          "Corelink could not open browser storage."
        ));
      };
      request.onsuccess = function () {
        const database = request.result;
        if (settled) {
          database.close();
          return;
        }
        settled = true;
        database.onversionchange = function () {
          database.close();
        };
        resolve(database);
      };
    });
  }

  function runTransaction(mode, schedule) {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        let transaction;
        let result;
        let operationError = null;
        let settled = false;

        function fail(cause, code, message) {
          if (settled) return;
          settled = true;
          database.close();
          reject(asStorageError(cause, code, message));
        }

        try {
          transaction = database.transaction(STORE_NAME, mode);
          schedule(
            transaction.objectStore(STORE_NAME),
            function (value) { result = value; },
            function (error) { operationError = error; }
          );
        } catch (cause) {
          fail(cause, "transaction_failed", "Corelink could not access browser storage.");
          return;
        }

        transaction.oncomplete = function () {
          if (settled) return;
          settled = true;
          database.close();
          if (operationError) {
            reject(operationError);
          } else {
            resolve(result);
          }
        };
        transaction.onabort = function () {
          fail(
            transaction.error || operationError,
            "transaction_failed",
            "Corelink could not complete a browser storage operation."
          );
        };
      });
    });
  }

  function load() {
    return runTransaction("readwrite", function (store, setResult, setError) {
      const request = store.get(ENVELOPE_KEY);
      request.onsuccess = function () {
        try {
          const needsInitialization = request.result === undefined;
          const storedEnvelope = needsInitialization
            ? createEmptyEnvelope()
            : request.result;
          const validatedEnvelope = validateEnvelope(storedEnvelope);
          const fixed = fixTaskPriorities(validatedEnvelope.data);
          if (needsInitialization || fixed > 0) store.put(validatedEnvelope, ENVELOPE_KEY);
          setResult(validatedEnvelope);
        } catch (error) {
          setError(error);
        }
      };
    });
  }

  function writeEnvelope(envelope) {
    validateEnvelope(envelope);
    return runTransaction("readwrite", function (store, setResult) {
      const request = store.put(envelope, ENVELOPE_KEY);
      request.onsuccess = function () {
        setResult(envelope);
      };
    });
  }

  // Reads the newest saved data, applies the change and writes it back in one
  // IndexedDB transaction. Browsers run readwrite transactions on the same
  // store one at a time, even across tabs, so another tab's save can never be
  // overwritten by a stale copy here.
  function update(mutator) {
    return runTransaction("readwrite", function (store, setResult, setError) {
      const request = store.get(ENVELOPE_KEY);
      request.onsuccess = function () {
        try {
          const envelope = validateEnvelope(request.result);
          const result = mutator(envelope.data);
          const changed = result !== false;
          if (changed) {
            validateEnvelope(envelope);
            store.put(envelope, ENVELOPE_KEY);
          }
          setResult({ envelope, result, changed });
        } catch (error) {
          setError(error);
        }
      };
    });
  }

  function replace(envelope) {
    return writeEnvelope(envelope);
  }

  window.CorelinkStorage = Object.freeze({
    version: CURRENT_VERSION,
    createEmptyEnvelope,
    validateEnvelope,
    fixTaskPriorities,
    load,
    update,
    replace,
    StorageError
  });
})();
