// Supabase Edge Function "send-push" (NEXT-06c). Runs every minute from the corelink-send-push cron job.
// For each device in push_subscriptions it works out which alerts are due in that device's time zone
// (same rules as js/notifications.js) and sends them as Web Push. Each alert is sent once.
// Secrets (set in the Supabase dashboard, never in code): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

type Rec = Record<string, any>;
const LATE_LIMIT_MIN = 15;
const DEFAULTS: Rec = { reminders: true, dueTasks: true, followUps: true, openTasks: true, taskNudges: true, checkIn: true, morning: false, evening: false, wakeTime: "08:00" };
const FOLLOW_UP = { after: 30, until: 45 }; // minutes after due: "Done?" with Done / Tomorrow buttons (NEXT-26a)

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") || "mailto:corelink@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

// Local date "YYYY-MM-DD" and minutes since midnight for an instant in a time zone.
function local(instant: Date, zone: string) {
  const parts: Rec = {};
  for (const p of new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(instant)) parts[p.type] = p.value;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function dayNumber(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function isScheduled(habit: Rec, day: string) {
  if (!habit.schedule || day < habit.startDate) return false;
  if (habit.schedule.type === "daily") return true;
  if (habit.schedule.type === "weekdays") return habit.schedule.weekdays.includes(new Date(dayNumber(day) * 86400000).getUTCDay());
  return (dayNumber(day) - dayNumber(habit.startDate)) % habit.schedule.intervalDays === 0;
}

// Task reminders (NEXT-32), same rules as js/notifications.js: working hours start an hour after the
// wake-up time; reminders at the start, 6 hours in and 11 hours in. Tasks due by today with no time get all three,
// tasks with no due date the first two. Several tasks share one notification.
function nudgeSlots(wakeTime: string) {
  const wake = /^([01]\d|2[0-3]):[0-5]\d$/.test(wakeTime || "") ? toMinutes(wakeTime) : 8 * 60;
  return [wake + 60, wake + 420, wake + 720].map((slot) => Math.min(slot, 23 * 60 + 30));
}

function nudgeAlert(tasks: Rec[], today: string, slot: number) {
  const list = tasks.filter((t) => !t.dueTime && (t.dueDate ? t.dueDate <= today : slot < 2 && !t.completedAt));
  if (!list.length) return null;
  if (list.length === 1) {
    const t = list[0];
    const when = !t.dueDate ? "No due date" : t.dueDate === today ? "Due today" : `Late, due ${t.dueDate}`;
    return { title: t.title, body: when, extra: { taskId: t.id } };
  }
  const names = list.slice(0, 5).map((t) => t.title);
  if (list.length > 5) names.push(`and ${list.length - 5} more`);
  return { title: `${list.length} tasks to do`, body: names.join(", "), extra: { todo: true } };
}

function collectAlerts(data: Rec, now: Date, zone: string, settings: Rec, sent: Rec) {
  const { day: today, minutes } = local(now, zone);
  const alerts: Rec[] = [];
  const add = (key: string, title: string, body: string, extra: Rec = {}) => { if (!sent[key]) alerts.push({ key, title, body, ...extra }); };
  const fresh = (time: string) => { const late = minutes - toMinutes(time); return late >= 0 && late <= LATE_LIMIT_MIN; };

  if (settings.reminders) {
    for (const r of data.reminders) {
      if (r.completedAt || r.dismissedAt || !r.dueTime || r.dueDate !== today) continue;
      if (fresh(r.dueTime)) add(`reminder:${r.id}:${today}`, r.title, `Reminder · ${r.dueTime}`);
    }
  }
  const todaysTasks = data.tasks.filter((t: Rec) => {
    const doneToday = t.completedAt && local(new Date(t.completedAt), zone).day === today;
    return t.dueDate === today && !doneToday && (t.recurrence || !t.completedAt);
  });
  if (settings.checkIn && fresh(/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.wakeTime || "") ? settings.wakeTime : "08:00")) {
    add(`checkin:${today}`, "What's on today?", "Add today's tasks so your list stays up to date.", { checkIn: true }); // NEXT-33
  }
  if (settings.dueTasks) {
    for (const t of todaysTasks) if (t.dueTime && fresh(t.dueTime)) add(`task:${t.id}:${today}`, t.title, `Due now · ${t.dueTime}`, { taskId: t.id });
  }
  if (settings.taskNudges) {
    const open = data.tasks.filter((t: Rec) => {
      const doneToday = t.completedAt && local(new Date(t.completedAt), zone).day === today;
      return !doneToday && (t.recurrence || !t.completedAt);
    });
    nudgeSlots(settings.wakeTime).forEach((slot, index) => {
      const late = minutes - slot;
      if (late < 0 || late > LATE_LIMIT_MIN) return;
      const nudge = nudgeAlert(open, today, index);
      if (nudge) add(`nudge:${index}:${today}`, nudge.title, nudge.body, nudge.extra);
    });
  }
  if (settings.followUps) {
    for (const t of todaysTasks) {
      if (!t.dueTime) continue;
      const late = minutes - toMinutes(t.dueTime);
      if (late < FOLLOW_UP.after || late > FOLLOW_UP.until) continue;
      const actions = [{ action: "done", title: "Done" }];
      if (!t.recurrence) actions.push({ action: "tomorrow", title: "Tomorrow" });
      add(`followup:${t.id}:${today}`, t.title, `Was due at ${t.dueTime}. Done?`, { taskId: t.id, actions });
    }
  }
  if (settings.openTasks && minutes >= 21 * 60) { // evening nudge for one-off tasks still open (NEXT-26c)
    const open = data.tasks.filter((t: Rec) => !t.recurrence && !t.completedAt && t.dueDate && t.dueDate <= today);
    if (open.length) {
      add(`opentasks:${today}`, `${open.length} task${open.length === 1 ? "" : "s"} still open`,
        open.map((t: Rec) => t.title).join(", "), { allOpen: true, actions: [{ action: "tomorrow", title: "Move to tomorrow" }] });
    }
  }
  if (settings.morning && minutes >= 8 * 60 && minutes < 12 * 60) {
    const reminders = data.reminders.filter((r: Rec) => r.dueDate === today && !r.completedAt && !r.dismissedAt).length;
    const parts = [];
    if (todaysTasks.length) parts.push(`${todaysTasks.length} task${todaysTasks.length === 1 ? "" : "s"}`);
    if (reminders) parts.push(`${reminders} reminder${reminders === 1 ? "" : "s"}`);
    add(`morning:${today}`, "Good morning", parts.length ? `Today: ${parts.join(" and ")}.` : "Nothing due today.");
  }
  if (settings.evening && minutes >= 20 * 60) {
    const open = data.habits.filter((h: Rec) => !(h.completionDates || []).includes(today) && isScheduled(h, today));
    if (open.length) add(`evening:${today}`, "Habits left today", open.map((h: Rec) => h.name).join(", "));
  }
  return { alerts, today };
}

async function loadData(userId: string) {
  const { data, error } = await db.from("records").select("collection, data")
    .eq("user_id", userId).eq("deleted", false).in("collection", ["reminders", "tasks", "habits"]);
  if (error) throw error;
  const out: Rec = { reminders: [], tasks: [], habits: [] };
  for (const row of data) out[row.collection].push(row.data);
  return out;
}

Deno.serve(async (request) => {
  const secret = request.headers.get("x-cron-secret") || "";
  const { data: allowed } = await db.rpc("push_check_secret", { candidate: secret });
  if (!allowed) return new Response("Forbidden", { status: 403 });

  const { data: devices, error } = await db.from("push_subscriptions").select("*");
  if (error) return new Response(error.message, { status: 500 });

  const now = new Date();
  const cache = new Map<string, Rec>();
  let sentCount = 0;
  for (const device of devices) {
    try {
      if (!cache.has(device.user_id)) cache.set(device.user_id, await loadData(device.user_id));
      const settings = { ...DEFAULTS, ...device.settings };
      const { alerts, today } = collectAlerts(cache.get(device.user_id)!, now, device.time_zone, settings, device.sent || {});
      if (!alerts.length) continue;

      const subscription = { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } };
      let gone = false;
      for (const alert of alerts) {
        try {
          // High urgency: Android delivers at once instead of batching it during battery saving (FIX-21, P-021).
          await webpush.sendNotification(subscription, JSON.stringify(alert), { TTL: 3600, urgency: "high" });
          sentCount += 1;
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) { gone = true; break; }
          console.error("push failed", err.statusCode);
        }
      }
      if (gone) {
        await db.from("push_subscriptions").delete().eq("endpoint", device.endpoint);
        continue;
      }
      // Keep only today's and yesterday's marks.
      const yesterday = new Date((dayNumber(today) - 1) * 86400000).toISOString().slice(0, 10);
      const sent: Rec = {};
      for (const key of [...Object.keys(device.sent || {}), ...alerts.map((a) => a.key)]) {
        if (key.slice(-10) >= yesterday) sent[key] = true;
      }
      await db.from("push_subscriptions").update({ sent }).eq("endpoint", device.endpoint);
    } catch (err) {
      console.error("device failed", err);
    }
  }
  return new Response(JSON.stringify({ devices: devices.length, sent: sentCount }), { headers: { "Content-Type": "application/json" } });
});
