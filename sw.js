// Service worker: lets Corelink open offline and be installed to the home screen.
// Network first, so a new version shows as soon as you are online; the cached copy is only a fallback.
// Only this site's own files are cached. Supabase and other sites are never touched.
"use strict";

const CACHE = "corelink-shell-v2";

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

// Push from the send-push function (NEXT-06c): { key, title, body }.
self.addEventListener("push", function (event) {
  let alert = {};
  try { alert = event.data ? event.data.json() : {}; } catch (error) { alert = {}; }
  event.waitUntil(self.registration.showNotification(alert.title || "Corelink", {
    body: alert.body || "",
    tag: alert.key,
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png"
  }));
});

// Tapping a notification opens Corelink, or brings an open window to the front.
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      if (windows.length) return windows[0].focus();
      return self.clients.openWindow("./");
    })
  );
});
