// Dev-only unit tests for js/sync-merge.js. Run: node tests/sync-merge.test.js
"use strict";

const M = require("../js/sync-merge.js");
const { check } = require("./helpers");

let n = 0;
const createId = function (prefix) { n += 1; return `${prefix}-copy${n}`; };
const empty = function () { return { tasks: [], taskHistory: [], habits: [], notes: [], reminders: [] }; };
const note = function (id, title, updatedAt) { return { id, title, content: "x", tags: [], pinned: false, createdAt: "2026-12-01T00:00:00Z", updatedAt }; };

check(M.canonical({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: null } }) === '{"a":{"c":null,"d":[1,{"y":2,"z":1}]},"b":1}', "canonical JSON sorts keys");
check(M.hash({ a: 1, b: 2 }) === M.hash({ b: 2, a: 1 }), "hash ignores key order");

// New local records push as new; nothing pulled.
let data = empty();
let meta = M.emptyMeta("u1");
data.notes.push(note("note-1", "Hello", "2026-12-03T10:00:00Z"));
let pushes = M.collectPushes(data, meta);
check(pushes.length === 1 && pushes[0].change.base_version === 0, "new local note pushes with base 0");
meta.base["notes/note-1"] = { version: 1, hash: pushes[0].hash };
check(M.collectPushes(data, meta).length === 0, "nothing to push once confirmed");

// Unchanged locally: server edit is taken as is.
let changes = M.applyPulled(data, meta, [{ collection: "notes", id: "note-1", version: 2, deleted: false, data: note("note-1", "From phone", "2026-12-03T11:00:00Z") }], createId);
check(changes === 1 && data.notes[0].title === "From phone" && data.notes.length === 1, "server edit applies when local is unchanged");
check(M.collectPushes(data, meta).length === 0, "applied server edit is not pushed back");

// Re-pulling the same row (overlap) changes nothing.
check(M.applyPulled(data, meta, [{ collection: "notes", id: "note-1", version: 2, deleted: false, data: note("note-1", "From phone", "2026-12-03T11:00:00Z") }], createId) === 0, "re-pulled row is skipped");

// Both changed: newer keeps the id, older becomes a conflict copy.
data.notes[0] = note("note-1", "Laptop edit", "2026-12-03T12:00:00Z");
M.applyPulled(data, meta, [{ collection: "notes", id: "note-1", version: 3, deleted: false, data: note("note-1", "Phone edit", "2026-12-03T11:30:00Z") }], createId);
check(data.notes.length === 2, "conflict keeps both edits");
check(data.notes.find(function (x) { return x.id === "note-1"; }).title === "Laptop edit", "newer edit keeps the record");
check(data.notes.some(function (x) { return x.title === "Phone edit (conflict copy)"; }), "older edit saved as conflict copy");
pushes = M.collectPushes(data, meta);
check(pushes.length === 2 && pushes.some(function (p) { return p.change.id === "note-1" && p.change.base_version === 3; }), "winner pushes over server version, copy pushes as new");

// Local delete pushes a tombstone; remote delete removes an unchanged local record.
data = empty();
meta = M.emptyMeta("u1");
const t = { id: "task-1", title: "Buy milk", updatedAt: "2026-12-03T09:00:00Z" };
meta.base["tasks/task-1"] = { version: 4, hash: M.hash(t) };
pushes = M.collectPushes(data, meta);
check(pushes.length === 1 && pushes[0].change.deleted && pushes[0].change.base_version === 4, "local delete pushes a tombstone");
data.tasks.push(t);
M.applyPulled(data, meta, [{ collection: "tasks", id: "task-1", version: 5, deleted: true, data: t }], createId);
check(data.tasks.length === 0, "remote delete removes an unchanged task");

// Local edit beats a remote delete; remote edit beats a local delete.
const t2 = { id: "task-2", title: "Old", updatedAt: "2026-12-03T09:00:00Z" };
meta.base["tasks/task-2"] = { version: 1, hash: M.hash(t2) };
data.tasks.push(Object.assign({}, t2, { title: "Edited here" }));
M.applyPulled(data, meta, [{ collection: "tasks", id: "task-2", version: 2, deleted: true, data: t2 }], createId);
check(data.tasks[0].title === "Edited here", "local edit survives a delete elsewhere");
check(M.collectPushes(data, meta).some(function (p) { return p.change.id === "task-2" && p.change.base_version === 2; }), "kept edit pushes over the tombstone");
const t3 = { id: "task-3", title: "Keep me", updatedAt: "2026-12-03T09:00:00Z" };
meta.base["tasks/task-3"] = { version: 1, hash: M.hash(t3) };
M.applyPulled(data, meta, [{ collection: "tasks", id: "task-3", version: 2, deleted: false, data: Object.assign({}, t3, { title: "Edited elsewhere" }) }], createId);
check(data.tasks.some(function (x) { return x.title === "Edited elsewhere"; }), "edit elsewhere survives a local delete");

// Habits merge completion dates.
data = empty();
meta = M.emptyMeta("u1");
const h = { id: "habit-1", name: "Walk", completionDates: ["2026-12-01"], updatedAt: "2026-12-01T00:00:00Z" };
meta.base["habits/habit-1"] = { version: 1, hash: M.hash(h) };
data.habits.push(Object.assign({}, h, { completionDates: ["2026-12-01", "2026-12-03"], updatedAt: "2026-12-03T08:00:00Z" }));
M.applyPulled(data, meta, [{ collection: "habits", id: "habit-1", version: 2, deleted: false, data: Object.assign({}, h, { completionDates: ["2026-12-01", "2026-12-02"], updatedAt: "2026-12-02T08:00:00Z" }) }], createId);
check(data.habits.length === 1 && data.habits[0].completionDates.join() === "2026-12-01,2026-12-02,2026-12-03", "habit ticks from both devices are kept");

// Same content on both sides is not a conflict (two tabs racing).
data = empty();
meta = M.emptyMeta("u1");
const n5 = note("note-5", "Same", "2026-12-03T10:00:00Z");
data.notes.push(n5);
M.applyPulled(data, meta, [{ collection: "notes", id: "note-5", version: 1, deleted: false, data: JSON.parse(JSON.stringify(n5)) }], createId);
check(data.notes.length === 1 && M.collectPushes(data, meta).length === 0, "identical record is just confirmed");

console.log("sync-merge: all checks passed");
