// Service worker: lets Corelink open offline and be installed to the home screen.
// Network first, so a new version shows as soon as you are online; the cached copy is only a fallback.
// Only this site's own files are cached. Supabase and other sites are never touched.
"use strict";

const CACHE = "corelink-shell-v4";

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.add("./"); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (name) { return name !== CACHE; }).map(function (name) { return caches.delete(name); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then(function (response) {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    }).catch(function () {
      return caches.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./");
        return Response.error();
      });
    })
  );
});

// Push from the send-push function (NEXT-06c): { key, title, body }, plus { taskId, actions } for "Done?" follow-ups (NEXT-26a), { allOpen, actions } for the evening nudge (NEXT-26c).
self.addEventListener("push", function (event) {
  let alert = {};
  try { alert = event.data ? event.data.json() : {}; } catch (error) { alert = {}; }
  event.waitUntil(self.registration.showNotification(alert.title || "Corelink", {
    body: alert.body || "",
    tag: alert.key,
    icon: "icons/icon-192.png",
    badge: "icons/badge-96.png",
    actions: Array.isArray(alert.actions) ? alert.actions : [],
    data: alert.checkIn ? { checkIn: true } : alert.taskId ? { taskId: alert.taskId } : alert.allOpen ? { allOpen: true } : alert.todo ? { todo: true } : null
  }));
});

// Tapping a notification opens Corelink, or brings an open window to the front.
// Tapping a task's notification opens that task, the daily check-in opens "What's on today?" (NEXT-33); a grouped task reminder opens the To-do list (NEXT-32).
// A "Done" or "Tomorrow" button also hands the task (or calendar event) to the app (js/task-actions.js), which saves and syncs it.
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const data = event.notification.data || {};
  const button = (data.taskId || data.eventId || data.allOpen) && (event.action === "done" || event.action === "tomorrow") ? event.action : "";
  const action = button || (!event.action && (data.taskId || data.todo || data.checkIn) ? "open" : "");
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      if (windows.length) {
        if (action) windows[0].postMessage({ type: "corelink:task-action", taskId: data.taskId, eventId: data.eventId, date: data.date, allOpen: data.allOpen, todo: data.todo, checkIn: data.checkIn, action });
        return windows[0].focus();
      }
      const target = data.checkIn ? "open=checkin" : data.allOpen ? "open=all" : data.todo ? "open=todo" : data.eventId
        ? `event=${encodeURIComponent(data.eventId)}&date=${encodeURIComponent(data.date || "")}`
        : `task=${encodeURIComponent(data.taskId)}`;
      const query = action ? `?${target}&do=${action}` : "";
      return self.clients.openWindow(`./${query}`);
    })
  );
});
