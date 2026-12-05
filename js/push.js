// Push (NEXT-06c): registers this device with Supabase so alerts arrive when Corelink is closed.
// Only runs when signed in, notifications are allowed, and config.js has a VAPID public key.
"use strict";

(function () {
  const ACTIVE_KEY = "corelink.push";

  function keyBytes(base64) {
    const padded = (base64 + "===".slice((base64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(padded), function (char) { return char.charCodeAt(0); });
  }

  function isActive() {
    return localStorage.getItem(ACTIVE_KEY) === "on";
  }

  async function sync() {
    const config = window.CorelinkConfig || {};
    const auth = window.CorelinkAuth;
    const client = auth && auth.getClient();
    const ready = config.vapidPublicKey && client && auth.getUser() && "PushManager" in window &&
      "serviceWorker" in navigator && window.Notification && Notification.permission === "granted";
    if (!ready) {
      localStorage.removeItem(ACTIVE_KEY);
      return false;
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription() ||
        await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.vapidPublicKey) });
      const json = subscription.toJSON();
      const { error } = await client.rpc("push_register", {
        p_endpoint: json.endpoint,
        p_p256dh: json.keys.p256dh,
        p_auth: json.keys.auth,
        p_settings: window.CorelinkNotifications.getSettings(),
        p_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      });
      if (error) throw error;
      localStorage.setItem(ACTIVE_KEY, "on");
      return true;
    } catch (error) {
      localStorage.removeItem(ACTIVE_KEY);
      console.warn("Corelink: push is not available on this device.", error);
      return false;
    }
  }

  function syncAndRender() {
    sync().then(function () { document.dispatchEvent(new CustomEvent("corelink:push-changed")); });
  }

  window.CorelinkPush = Object.freeze({ sync, isActive });

  document.addEventListener("DOMContentLoaded", function () {
    if (window.CorelinkAuth) window.CorelinkAuth.onChange(syncAndRender);
    document.addEventListener("corelink:notify-changed", syncAndRender);
    syncAndRender();
  });
})();
