// NEXT-34: the key for the Corelink Android widget, in Profile (signed in only).
// The key is shown once. The widget uses it only to read today's open tasks
// and reminders (migration 007). Not connected to Jarvis.
(function () {
  "use strict";

  function client() {
    return window.CorelinkAuth && window.CorelinkAuth.getClient && window.CorelinkAuth.getClient();
  }

  function setup() {
    const status = document.getElementById("widget-status");
    const make = document.getElementById("widget-make");
    const off = document.getElementById("widget-off");
    const shown = document.getElementById("widget-key-shown");
    const keyInput = document.getElementById("widget-key");
    const openLink = document.getElementById("widget-open");
    if (!status || !make || !off || !shown || !keyInput || !openLink) return;

    function show(hasKey) {
      status.textContent = hasKey
        ? "Your Android widget is on."
        : "Show today's tasks on your Android home screen with the Corelink app.";
      make.textContent = hasKey ? "Make a new key" : "Make widget key";
      off.hidden = !hasKey;
    }

    async function refresh() {
      shown.hidden = true;
      keyInput.value = "";
      const c = client();
      if (!c || !window.CorelinkAuth.getUser()) return;
      const { data, error } = await c.rpc("widget_key_status");
      show(!error && data === true);
    }

    make.addEventListener("click", async function () {
      make.disabled = true;
      try {
        const { data, error } = await client().rpc("widget_key_new");
        if (error || typeof data !== "string") throw error || new Error("No key");
        keyInput.value = data;
        openLink.href = "corelink://widget#" + encodeURIComponent(data);
        shown.hidden = false;
        show(true);
      } catch (_) {
        status.textContent = "Couldn't make a widget key. Try again.";
      } finally {
        make.disabled = false;
      }
    });

    off.addEventListener("click", async function () {
      const { error } = await client().rpc("widget_key_revoke");
      if (error) { status.textContent = "Couldn't turn the widget off. Try again."; return; }
      shown.hidden = true;
      keyInput.value = "";
      show(false);
    });

    keyInput.addEventListener("focus", function () { keyInput.select(); });
    if (window.CorelinkAuth && window.CorelinkAuth.onChange) window.CorelinkAuth.onChange(refresh);
    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
