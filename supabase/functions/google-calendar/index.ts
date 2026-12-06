// Supabase Edge Function "google-calendar" (NEXT-07). Keeps each user's Google refresh token on the
// server (table google_calendar_tokens, which the app cannot read) and returns that user's events
// for a time range, read-only. The app never sees a Google secret or token.
// Secrets (Supabase dashboard, never in code): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// Deploy with "Verify JWT" OFF: the function checks the caller's session itself.
// POST { action: "connect", refreshToken } | { action: "events", timeMin, timeMax } | { action: "disconnect" }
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

// A fresh access token, or null when Google no longer accepts the refresh token.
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
  return res.ok ? String((await res.json()).access_token) : null;
}

async function google(path: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw Object.assign(new Error(`Google ${res.status}`), { status: res.status });
  return res.json();
}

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
  if (body.action !== "events") return reply({ error: "bad_request" }, 400);
  if (!row) return reply({ connected: false });

  const from = new Date(body.timeMin);
  const to = new Date(body.timeMax);
  const span = to.getTime() - from.getTime();
  if (!(span > 0 && span <= MAX_RANGE_MS)) return reply({ error: "bad_range" }, 400);
  const token = await accessToken(row.refresh_token);
  if (!token) return reply({ connected: false, expired: true });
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
    const status = (error as Rec).status;
    if (status === 401 || status === 403) return reply({ connected: false, expired: true });
    return reply({ error: "google_failed" }, 502);
  }
});
