// Dev-only check of the alert rules in supabase/functions/send-push/index.ts (time zones, once only).
// Run from the repo root: node --experimental-strip-types tests/send-push.test.js
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { check } = require("./helpers");

const source = fs.readFileSync(path.join(__dirname, "../supabase/functions/send-push/index.ts"), "utf8");
const rules = source.slice(source.indexOf("type Rec"), source.indexOf("const db = ")) +
  source.slice(source.indexOf("// Local date"), source.indexOf("async function loadData"));
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "send-push-")), "rules.ts");
fs.writeFileSync(file, rules + "\nmodule.exports = { collectAlerts };\n");
const { collectAlerts } = require(file);

const data = {
  reminders: [{ id: "r1", title: "Call mum", dueDate: "2026-12-05", dueTime: "09:00" }],
  tasks: [
    { id: "t1", title: "Pay rent", dueDate: "2026-12-05", dueTime: "09:10", completedAt: null },
    { id: "t2", title: "Gym", dueDate: "2026-12-05", dueTime: "09:05", recurrence: { type: "daily" }, completedAt: "2026-12-05T03:00:00Z" }
  ],
  habits: [{ id: "h1", name: "Read", startDate: "2026-12-01", schedule: { type: "daily" }, completionDates: [] }]
};
const defaults = { reminders: true, dueTasks: true, morning: false, evening: false };
const keys = (result) => result.alerts.map((a) => a.key).join(",");

// 09:12 in India is 03:42 UTC.
const india = collectAlerts(data, new Date("2026-12-05T03:42:00Z"), "Asia/Kolkata", defaults, {});
check(keys(india) === "reminder:r1:2026-12-05,task:t1:2026-12-05", `India 09:12: reminder and due task, not the one done today (${keys(india)})`);
check(keys(collectAlerts(data, new Date("2026-12-05T03:42:00Z"), "UTC", defaults, {})) === "", "same instant in UTC: nothing due yet");
check(keys(collectAlerts(data, new Date("2026-12-05T03:42:00Z"), "Asia/Kolkata", defaults, { "reminder:r1:2026-12-05": true })) === "task:t1:2026-12-05", "a sent alert is not sent again");
check(keys(collectAlerts(data, new Date("2026-12-05T04:00:00Z"), "Asia/Kolkata", defaults, {})) === "", "more than 15 minutes late: skipped");
const all = { reminders: false, dueTasks: false, morning: true, evening: true };
check(keys(collectAlerts(data, new Date("2026-12-05T02:31:00Z"), "Asia/Kolkata", all, {})) === "morning:2026-12-05", "morning summary at 8:01 AM local");
check(keys(collectAlerts(data, new Date("2026-12-05T14:45:00Z"), "Asia/Kolkata", all, {})) === "evening:2026-12-05", "evening nudge at 8:15 PM local for an open habit");
const follow = collectAlerts(data, new Date("2026-12-05T04:12:00Z"), "Asia/Kolkata", { followUps: true }, {});
check(keys(follow) === "followup:t1:2026-12-05" && follow.alerts[0].taskId === "t1" && follow.alerts[0].actions.length === 2,
  `"Done?" follow-up 32 minutes after due, with Done and Tomorrow (${keys(follow)})`);
const night = collectAlerts(data, new Date("2026-12-05T15:40:00Z"), "Asia/Kolkata", { openTasks: true }, {});
check(keys(night) === "opentasks:2026-12-05" && night.alerts[0].allOpen === true, `9:10 PM local: open tasks nudge (${keys(night)})`);

// Task reminders (NEXT-32): 9 AM local by default, 7:30 AM with wake-up 6:30; grouped; no time-due or done tasks.
const nudgeData = { reminders: [], habits: [], tasks: [
  { id: "n1", title: "Pay rent", dueDate: "2026-12-05" },
  { id: "n2", title: "Someday" },
  { id: "n3", title: "Timed", dueDate: "2026-12-05", dueTime: "11:00" },
  { id: "n4", title: "Finished", dueDate: "2026-12-05", completedAt: "2026-12-04T10:00:00Z" }
] };
const nine = collectAlerts(nudgeData, new Date("2026-12-05T03:32:00Z"), "Asia/Kolkata", { taskNudges: true }, {});
check(keys(nine) === "nudge:0:2026-12-05" && nine.alerts[0].title === "2 tasks to do" && nine.alerts[0].todo === true,
  `9:02 AM local: one grouped task reminder (${keys(nine)})`);
const wake = collectAlerts(nudgeData, new Date("2026-12-05T02:02:00Z"), "Asia/Kolkata", { taskNudges: true, wakeTime: "06:30" }, {});
check(keys(wake) === "nudge:0:2026-12-05", `wake-up 6:30: first reminder at 7:30 AM (${keys(wake)})`);
const eight = collectAlerts(nudgeData, new Date("2026-12-05T14:32:00Z"), "Asia/Kolkata", { taskNudges: true }, {});
check(keys(eight) === "nudge:2:2026-12-05" && eight.alerts[0].taskId === "n1", `8:02 PM: only the dated task, tap opens it (${keys(eight)})`);

// Daily check-in (NEXT-33) at the wake-up time; pushes go out with high urgency so Android doesn't hold them (FIX-21).
const checkin = collectAlerts({ reminders: [], habits: [], tasks: [] }, new Date("2026-12-05T02:35:00Z"), "Asia/Kolkata", { checkIn: true, wakeTime: "08:00" }, {});
check(keys(checkin) === "checkin:2026-12-05" && checkin.alerts[0].checkIn === true, `8:05 AM: check-in alert (${keys(checkin)})`);
check(/urgency: "high"/.test(source), "pushes are sent with high urgency");
