// Supabase Edge Function "google-calendar" (NEXT-07). Keeps each user's Google refresh token on the
// server (table google_calendar_tokens, which the app cannot read) and returns that user's events
// for a time range, read-only. The app never sees a Google secret or token.
// Secrets (Supabase dashboard, never in code): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// Deploy with "Verify JWT" OFF: the function checks the caller's session itself.
// POST { action: "connect", refreshToken } | { action: "events", timeMin, timeMax } | { action: "disconnect" }
//    | { action: "reconcile", timeMin, timeMax, tasks: [{ id, title, start, end, timeZone }] }  (NEXT-25: tasks the user chose to
//      show in Google Calendar; creates/updates/removes Corelink-made events on the primary calendar and nothing else)
import { createClient } from "npm:@supabase/supabase-js@2";

type Rec = Record<string, any>;
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_CALENDARS = 10;
const MAX_RANGE_MS = 33 * 86400000; // today + 31 days for Month ahead, with room for time zones

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// A fresh access token, or null when Google no longer accepts the refresh token (invalid_grant).
// Any other failure (Google busy, network) throws, so a hiccup never asks you to reconnect (FIX-22, P-022).
async function accessToken(refreshToken: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID")!,
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (res.ok) return String((await res.json()).access_token);
  const reason = await res.json().then((body: Rec) => String(body.error || "")).catch(() => "");
  if (reason === "invalid_grant") return null;
  throw Object.assign(new Error(`Google token ${res.status} ${reason}`), { status: 502 });
}

// 401, or 403 for missing permission, means access is gone. A 403 for rate limits is only "try later".
function accessGone(error: unknown) {
  const { status, reason } = error as Rec;
  return status === 401 || (status === 403 && !/rateLimit|quota/i.test(String(reason || "")));
}

async function google(path: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const reason = await res.json().then((body: Rec) => String(body.error?.errors?.[0]?.reason || "")).catch(() => "");
    throw Object.assign(new Error(`Google ${res.status} ${reason}`), { status: res.status, reason });
  }
  return res.json();
}

async function googleWrite(method: string, path: string, token: string, body?: Rec) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const reason = await res.clone().json().then((body: Rec) => String(body.error?.errors?.[0]?.reason || "")).catch(() => "");
    throw Object.assign(new Error(`Google ${res.status} ${reason}`), { status: res.status, reason });
  }
  return res;
}

// The same task always maps to the same Google event id, so two devices never create two events.
async function eventIdFor(userId: string, taskId: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${userId}:${taskId}`)));
  return "cl" + [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

// Only what the dashboard shows. Cancelled and declined events are left out.
function trim(event: Rec, calendarId: string) {
  if (event.status === "cancelled" || !event.start) return null;
  const self = (event.attendees || []).find((person: Rec) => person.self);
  if (self && self.responseStatus === "declined") return null;
  const link = typeof event.htmlLink === "string" && event.htmlLink.startsWith("https://") ? event.htmlLink : "";
  return {
    id: `${calendarId}/${event.id}`,
    title: String(event.summary || "(No title)").slice(0, 200),
    allDay: Boolean(event.start.date),
    start: event.start.dateTime || event.start.date,
    end: (event.end && (event.end.dateTime || event.end.date)) || event.start.dateTime || event.start.date,
    link,
    // Events Corelink made for the user's tasks: the task already shows, so the app hides these.
    fromCorelink: Boolean(event.extendedProperties && event.extendedProperties.private && event.extendedProperties.private.corelink === "1"),
    // Which Corelink task made it, so edits made in Google can flow back to that task.
    corelinkTask: String((event.extendedProperties && event.extendedProperties.private && event.extendedProperties.private.corelinkTask) || ""),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(jwt);
  const user = auth && auth.user;
  if (!user) return reply({ error: "signed_out" }, 401);
  let body: Rec;
  try {
    body = await req.json();
  } catch {
    return reply({ error: "bad_request" }, 400);
  }

  if (body.action === "connect") {
    if (typeof body.refreshToken !== "string" || !body.refreshToken) return reply({ error: "bad_request" }, 400);
    const { error } = await db.from("google_calendar_tokens")
      .upsert({ user_id: user.id, refresh_token: body.refreshToken, updated_at: new Date().toISOString() });
    return error ? reply({ error: "save_failed" }, 500) : reply({ connected: true });
  }

  const { data: row } = await db.from("google_calendar_tokens").select("refresh_token").eq("user_id", user.id).maybeSingle();
  if (body.action === "disconnect") {
    if (row) {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(row.refresh_token)}`, { method: "POST" }).catch(() => null);
      await db.from("google_calendar_tokens").delete().eq("user_id", user.id);
    }
    return reply({ connected: false });
  }
  if (body.action !== "events" && body.action !== "reconcile") return reply({ error: "bad_request" }, 400);
  if (!row) return reply({ connected: false });

  const from = new Date(body.timeMin);
  const to = new Date(body.timeMax);
  const span = to.getTime() - from.getTime();
  if (!(span > 0 && span <= MAX_RANGE_MS)) return reply({ error: "bad_range" }, 400);
  let token: string | null;
  try {
    token = await accessToken(row.refresh_token);
  } catch {
    return reply({ error: "google_failed" }, 502);
  }
  if (!token) return reply({ connected: false, expired: true });
  if (body.action === "reconcile") {
    const tasks = Array.isArray(body.tasks) ? body.tasks.slice(0, 100) : null;
    if (!tasks) return reply({ error: "bad_request" }, 400);
    try {
      const query = new URLSearchParams({
        timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", maxResults: "250",
        privateExtendedProperty: "corelink=1",
      });
      const existing = new Map<string, Rec>(
        ((await google(`calendars/primary/events?${query}`, token)).items || []).map((event: Rec) => [event.id, event]),
      );
      const wanted = new Set<string>();
      for (const task of tasks) {
        if (!task || typeof task.id !== "string" || !LOCAL_TIME.test(task.start) || !LOCAL_TIME.test(task.end) || typeof task.timeZone !== "string") continue;
        const id = await eventIdFor(user.id, task.id);
        wanted.add(id);
        const event = {
          summary: String(task.title || "(No title)").slice(0, 200),
          description: "Made by Corelink from a task. Edit it in Corelink.",
          start: { dateTime: task.start, timeZone: task.timeZone },
          end: { dateTime: task.end, timeZone: task.timeZone },
          extendedProperties: { private: { corelink: "1", corelinkTask: task.id } },
          status: "confirmed",
        };
        const have = existing.get(id);
        const same = have && have.status !== "cancelled" && have.summary === event.summary
          && String(have.start && have.start.dateTime || "").startsWith(task.start.slice(0, 16)) === true
          && String(have.end && have.end.dateTime || "").startsWith(task.end.slice(0, 16)) === true;
        if (same) continue;
        const res = have
          ? await googleWrite("PUT", `calendars/primary/events/${id}`, token, event)
          : await googleWrite("POST", "calendars/primary/events", token, { ...event, id });
        // 409: an event with this id was deleted earlier and Google still remembers it. Bring it back.
        if (res.status === 409) await googleWrite("PUT", `calendars/primary/events/${id}`, token, event);
      }
      for (const [id] of existing) {
        if (!wanted.has(id)) await googleWrite("DELETE", `calendars/primary/events/${id}`, token);
      }
      return reply({ connected: true, synced: wanted.size });
    } catch (error) {
      if (accessGone(error)) return reply({ connected: true, needsReconnect: true });
      return reply({ error: "google_failed" }, 502);
    }
  }
  try {
    const list = await google("users/me/calendarList?minAccessRole=reader", token);
    const calendars = (list.items || []).filter((cal: Rec) => cal.selected && !cal.hidden).slice(0, MAX_CALENDARS);
    const query = new URLSearchParams({
      timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250",
    });
    const lists = await Promise.all(calendars.map((cal: Rec) =>
      google(`calendars/${encodeURIComponent(cal.id)}/events?${query}`, token)
        .then((res) => (res.items || []).map((event: Rec) => trim(event, cal.id)))
        .catch(() => [])
    ));
    return reply({ connected: true, events: lists.flat().filter(Boolean) });
  } catch (error) {
    // 401/403: calendar access was not given (or was taken back) in Google.
    if (accessGone(error)) return reply({ connected: false, expired: true });
    return reply({ error: "google_failed" }, 502);
  }
});
