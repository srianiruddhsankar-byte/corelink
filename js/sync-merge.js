// Pure merge rules for cloud sync (NEXT-05c). No network, no storage: easy to
// test. The rule everywhere: never silently drop a change. When the same record
// changed on two devices, the newer edit keeps the record and the older one is
// kept as a "(conflict copy)"; habits merge their completion dates instead.
(function (root) {
  "use strict";

  const COLLECTIONS = ["tasks", "taskHistory", "habits", "notes", "reminders"];

  // JSON with sorted keys, so the same record always gives the same text
  // (the server stores JSON with its own key order).
  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).sort().filter(function (key) {
        return value[key] !== undefined;
      }).map(function (key) {
        return JSON.stringify(key) + ":" + canonical(value[key]);
      }).join(",") + "}";
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  // Short FNV-1a fingerprint of a record, to notice local edits cheaply.
  function hash(record) {
    const text = canonical(record);
    let value = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
      value ^= text.charCodeAt(index);
      value = Math.imul(value, 0x01000193) >>> 0;
    }
    return value.toString(36) + "." + text.length.toString(36);
  }

  function keyOf(collection, id) {
    return collection + "/" + id;
  }

  function emptyMeta(owner) {
    return { owner: owner || null, cursor: null, base: {} };
  }

  function copyWithNewId(record, createId, prefix) {
    const copy = JSON.parse(JSON.stringify(record));
    copy.id = createId(prefix);
    if ("title" in copy) copy.title = (copy.title || "Untitled") + " (conflict copy)";
    else if ("name" in copy) copy.name = (copy.name || "Untitled") + " (conflict copy)";
    return copy;
  }

  function mergeHabits(local, remote) {
    const newer = String(local.updatedAt || "") >= String(remote.updatedAt || "") ? local : remote;
    const dates = new Set([].concat(local.completionDates || [], remote.completionDates || []));
    return Object.assign({}, newer, { completionDates: Array.from(dates).sort() });
  }

  const PREFIX = { tasks: "task", taskHistory: "task", habits: "habit", notes: "note", reminders: "reminder" };

  // Applies pulled server rows to local data (mutating `data` and `meta.base`).
  // Returns the number of local changes made.
  function applyPulled(data, meta, rows, createId) {
    let changes = 0;
    for (const row of rows) {
      if (!COLLECTIONS.includes(row.collection)) continue;
      const list = data[row.collection];
      const key = keyOf(row.collection, row.id);
      const base = meta.base[key];
      if (base && base.version >= row.version) continue;

      const index = list.findIndex(function (record) { return record && record.id === row.id; });
      const local = index >= 0 ? list[index] : null;
      const serverHash = row.deleted ? null : hash(row.data);
      const localHash = local ? hash(local) : null;
      const localChanged = base ? localHash !== base.hash : Boolean(local);

      if (!localChanged || localHash === serverHash) {
        // Take the server's version as is.
        if (row.deleted && index >= 0) { list.splice(index, 1); changes += 1; }
        if (!row.deleted && localHash !== serverHash) {
          if (index >= 0) list[index] = row.data; else list.unshift(row.data);
          changes += 1;
        }
        meta.base[key] = { version: row.version, hash: serverHash };
        continue;
      }

      // Both sides changed. Remember the server version so our next push
      // updates it, and keep both edits.
      meta.base[key] = { version: row.version, hash: serverHash };
      if (row.deleted) continue; // Local edit beats a delete elsewhere: keep it.
      if (!local) { list.unshift(row.data); changes += 1; continue; } // Edit elsewhere beats a local delete.
      if (row.collection === "habits") {
        list[index] = mergeHabits(local, row.data);
        changes += 1;
        continue;
      }
      const localIsNewer = String(local.updatedAt || "") >= String(row.data.updatedAt || "");
      const older = localIsNewer ? row.data : local;
      if (!localIsNewer) list[index] = row.data;
      list.splice(index + 1, 0, copyWithNewId(older, createId, PREFIX[row.collection]));
      changes += 1;
    }
    return changes;
  }

  // Everything that differs from what the server last confirmed.
  function collectPushes(data, meta) {
    const pushes = [];
    const seen = new Set();
    for (const collection of COLLECTIONS) {
      for (const record of data[collection] || []) {
        if (!record || typeof record.id !== "string") continue;
        const key = keyOf(collection, record.id);
        seen.add(key);
        const base = meta.base[key];
        const recordHash = hash(record);
        if (base && base.hash === recordHash) continue;
        pushes.push({
          change: { collection, id: record.id, data: record, deleted: false, base_version: base ? base.version : 0 },
          hash: recordHash
        });
      }
    }
    for (const key of Object.keys(meta.base)) {
      const base = meta.base[key];
      if (seen.has(key) || base.hash === null) continue;
      const slash = key.indexOf("/");
      pushes.push({
        change: { collection: key.slice(0, slash), id: key.slice(slash + 1), deleted: true, base_version: base.version },
        hash: null
      });
    }
    return pushes;
  }

  const api = Object.freeze({ COLLECTIONS, canonical, hash, keyOf, emptyMeta, applyPulled, collectPushes });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CorelinkSyncMerge = api;
})(typeof window === "undefined" ? globalThis : window);
