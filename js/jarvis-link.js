// Profile -> Connect Jarvis (NEXT-08). Makes a secret key that lets Jarvis
// read and update this account's tasks, habits and notes through the
// jarvis_read / jarvis_push database functions (migration 005). Only a hash
// of the key is stored; the key itself is shown once. Text via textContent.
(function () {
  "use strict";

  let statusLine;
  let connectButton;
  let revokeButton;
  let keyBox;
  let keyInput;
  let busy = false;

  function client() {
    return window.CorelinkAuth && window.CorelinkAuth.getUser() && window.CorelinkAuth.getClient();
  }

  function show(connected, lastUsed) {
    connectButton.hidden = false;
    connectButton.textContent = connected ? "Make a new Jarvis key" : "Connect Jarvis";
    revokeButton.hidden = !connected;
    if (!connected) {
      statusLine.textContent = "Let Jarvis read and update your tasks, habits and notes.";
    } else if (lastUsed) {
      statusLine.textContent = "Jarvis connected. Last used " +
        new Date(lastUsed).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + ".";
    } else {
      statusLine.textContent = "Jarvis connected. Not used yet.";
    }
  }

  async function refresh() {
    const supabase = client();
    if (!supabase || busy) return;
    const { data, error } = await supabase.rpc("jarvis_key_status");
    if (error) {
      statusLine.textContent = "Jarvis link is not set up on the server yet.";
      connectButton.hidden = true;
      revokeButton.hidden = true;
      return;
    }
    show(Boolean(data && data.connected), data && data.last_used_at);
  }

  async function run(action) {
    const supabase = client();
    if (!supabase || busy) return;
    busy = true;
    connectButton.disabled = true;
    revokeButton.disabled = true;
    try {
      await action(supabase);
    } catch (error) {
      console.error(error);
      statusLine.textContent = navigator.onLine
        ? "That did not work. Try again."
        : "You're offline. Connect and try again.";
    } finally {
      busy = false;
      connectButton.disabled = false;
      revokeButton.disabled = false;
    }
  }

  function connect() {
    return run(async function (supabase) {
      const { data, error } = await supabase.rpc("jarvis_key_new");
      if (error || typeof data !== "string") throw error || new Error("No key returned");
      keyInput.value = data;
      keyBox.hidden = false;
      show(true, null);
      keyInput.focus();
      keyInput.select();
    });
  }

  function revoke() {
    return run(async function (supabase) {
      const { error } = await supabase.rpc("jarvis_key_revoke");
      if (error) throw error;
      keyInput.value = "";
      keyBox.hidden = true;
      show(false, null);
      statusLine.textContent = "Jarvis disconnected. His old key no longer works.";
    });
  }

  async function copy() {
    keyInput.select();
    try {
      await navigator.clipboard.writeText(keyInput.value);
      statusLine.textContent = "Key copied.";
    } catch (error) {
      statusLine.textContent = "Select the key and copy it.";
    }
  }

  function initialize() {
    statusLine = document.getElementById("jarvis-status");
    connectButton = document.getElementById("jarvis-connect");
    revokeButton = document.getElementById("jarvis-revoke");
    keyBox = document.getElementById("jarvis-key-box");
    keyInput = document.getElementById("jarvis-key");
    if (!statusLine || !connectButton) return;
    connectButton.addEventListener("click", connect);
    revokeButton.addEventListener("click", revoke);
    document.getElementById("jarvis-copy").addEventListener("click", copy);
    const dialog = document.getElementById("account-dialog");
    // Load the status when the Profile opens; hide the key when it closes.
    document.getElementById("account-button").addEventListener("click", function () { refresh(); });
    if (dialog) dialog.addEventListener("close", function () {
      keyInput.value = "";
      keyBox.hidden = true;
    });
    if (window.CorelinkAuth) window.CorelinkAuth.onChange(function () { refresh(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
