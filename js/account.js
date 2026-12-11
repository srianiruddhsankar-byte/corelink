// Profile popup (round button in the header): sign in with Google or an email
// link, see who is signed in, sign out. Import/Export live here too (app.js). Talks only to CorelinkAuth. All text is set with textContent.
(function () {
  "use strict";

  let button;
  let dialog;
  let signedOutPanel;
  let signedInPanel;
  let emailInput;
  let emailSubmit;
  let googleButton;
  let statusText;
  let userText;
  let busy = false;

  function setStatus(message) {
    statusText.textContent = message || "";
    statusText.hidden = !message;
  }

  function setBusy(value) {
    busy = value;
    for (const control of [emailInput, emailSubmit, googleButton, dialog.querySelector("#account-sign-out"), dialog.querySelector("#account-delete"), dialog.querySelector("#calendar-connect"), dialog.querySelector("#calendar-disconnect")]) {
      if (control) control.disabled = value;
    }
  }

  function render() {
    const auth = window.CorelinkAuth;
    const user = auth ? auth.getUser() : null;
    const name = user ? String(user.email || "").trim() : "";
    button.querySelector(".profile-button__initial").textContent = name ? name.charAt(0).toUpperCase() : "";
    button.classList.toggle("is-signed-in", Boolean(user));
    button.setAttribute("aria-label", user ? "Profile, signed in as " + (name || "your account") : "Profile: sign in, back up and sync");
    signedOutPanel.hidden = Boolean(user);
    signedInPanel.hidden = !user;
    document.getElementById("account-footer").hidden = !user;
    userText.textContent = user ? (user.email || "your account") : "";
    document.getElementById("account-avatar").textContent = name ? name.charAt(0).toUpperCase() : "";
    renderSync();
    renderCalendar();
  }

  function renderCalendar() {
    const line = document.getElementById("calendar-status");
    if (!line || !window.CorelinkCalendar) return;
    const status = window.CorelinkCalendar.getStatus();
    line.textContent = {
      connected: window.CorelinkCalendar.needsWriteAccess() ? "Connected to read events. Reconnect to also add your chosen tasks."
        : window.CorelinkCalendar.pushProblem() ? `Connected, but adding tasks to Google failed (${window.CorelinkCalendar.pushProblem()}). The Supabase function may need updating.`
        : "Your calendar is connected.",
      expired: "Your calendar needs connecting again.",
      off: "Show your events in Today and Week ahead.",
      unknown: "Google Calendar: checking…"
    }[status];
    const upgrade = window.CorelinkCalendar.needsWriteAccess();
    // Always possible to reconnect, so a new Google permission can be given without disconnecting first.
    document.getElementById("calendar-connect").hidden = false;
    document.getElementById("calendar-connect").textContent = status === "connected" || status === "expired" ? "Reconnect Google Calendar" : "Connect Google Calendar";
    document.getElementById("calendar-disconnect").hidden = status !== "connected";
    document.getElementById("calendar-retry").hidden = !window.CorelinkCalendar.pushProblem();
  }

  function renderSync() {
    const line = document.getElementById("account-sync");
    if (!line || !window.CorelinkSync) return;
    const sync = window.CorelinkSync.getStatus();
    const time = sync.at ? sync.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
    const text = {
      syncing: "Syncing…",
      synced: "Backed up and synced" + (time ? " at " + time : "") + ".",
      offline: "Offline. Changes are saved here and will sync when you're back online.",
      error: "Sync paused: " + (sync.message || "something went wrong") + ". Your data is safe on this device.",
      off: "Starting sync…"
    }[sync.state] || "";
    line.textContent = text;
    line.dataset.state = sync.state;
    button.classList.toggle("has-sync-problem", sync.state === "error");
  }

  function friendlyError(error, fallback) {
    if (!navigator.onLine) return "You're offline. Connect to the internet and try again.";
    const message = error && error.message ? String(error.message) : "";
    if (/rate limit|too many/i.test(message)) return "Too many tries. Wait a minute and try again.";
    if (/delete_my_account/i.test(message)) return "Deleting accounts isn't switched on yet. Nothing was deleted.";
    if (error instanceof TypeError && message) return message;
    return fallback;
  }

  function open() {
    render();
    setStatus(window.CorelinkAuth && window.CorelinkAuth.isAvailable()
      ? ""
      : "Sign-in is not available right now. Check your connection and refresh.");
    if (!dialog.open) dialog.showModal();
    const first = signedOutPanel.hidden ? dialog.querySelector("#account-sign-out") : googleButton;
    if (first) first.focus();
  }

  async function run(action, fallback, success) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      await action();
      if (success) setStatus(success);
    } catch (error) {
      setStatus(friendlyError(error, fallback));
    } finally {
      setBusy(false);
      render();
    }
  }

  // I-009: download a backup file first, then remove the account and its online data.
  async function deleteAccount() {
    if (busy || !window.CorelinkApp) return;
    const sure = await window.CorelinkApp.askConfirm({
      title: "Delete your account?",
      message: "Corelink downloads a backup file first, then deletes your account and everything saved online. Your data stays on this device. This can't be undone.",
      confirmLabel: "Delete account",
      kind: "profile"
    });
    if (!sure) return;
    const exportButton = document.getElementById("backup-export");
    if (exportButton && !exportButton.disabled) exportButton.click();
    run(function () { return window.CorelinkAuth.deleteAccount(); },
      "Your account could not be deleted. Nothing was removed. Try again.",
      "Your account and online data are deleted. Your data stays on this device.");
  }

  function initialize() {
    button = document.getElementById("account-button");
    dialog = document.getElementById("account-dialog");
    if (!button || !dialog || typeof dialog.showModal !== "function") return;
    signedOutPanel = document.getElementById("account-signed-out");
    signedInPanel = document.getElementById("account-signed-in");
    emailInput = document.getElementById("account-email");
    emailSubmit = document.getElementById("account-email-submit");
    googleButton = document.getElementById("account-google");
    statusText = document.getElementById("account-status");
    userText = document.getElementById("account-user");

    button.addEventListener("click", open);
    document.getElementById("account-dialog-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });

    googleButton.addEventListener("click", function () {
      run(function () { return window.CorelinkAuth.signInWithGoogle(); },
        "Google sign-in could not start. Try again.");
    });

    document.getElementById("account-email-form").addEventListener("submit", function (event) {
      event.preventDefault();
      run(function () { return window.CorelinkAuth.sendEmailLink(emailInput.value); },
        "The sign-in email could not be sent. Try again.",
        "Check your email and open the link on this device.");
    });

    document.getElementById("calendar-connect").addEventListener("click", function () {
      run(function () { return window.CorelinkCalendar.connect(); },
        "Google Calendar could not connect. Try again.");
    });
    document.getElementById("calendar-retry").addEventListener("click", function () { window.CorelinkCalendar.retry(); });
    document.getElementById("calendar-disconnect").addEventListener("click", function () {
      run(function () { return window.CorelinkCalendar.disconnect(); },
        "Could not disconnect. Try again.", "Google Calendar disconnected.");
    });
    if (window.CorelinkCalendar) window.CorelinkCalendar.onChange(renderCalendar);

    document.getElementById("account-sign-out").addEventListener("click", function () {
      run(function () { return window.CorelinkAuth.signOut(); },
        "Could not sign out. Try again.", "Signed out. Your data stays on this device.");
    });

    document.getElementById("account-delete").addEventListener("click", deleteAccount);

    if (window.CorelinkAuth) window.CorelinkAuth.onChange(render);
    if (window.CorelinkSync) window.CorelinkSync.onStatus(function () {
      renderSync();
      document.dispatchEvent(new Event("corelink:sync-status"));
    });
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
