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
    for (const control of [emailInput, emailSubmit, googleButton, dialog.querySelector("#account-sign-out")]) {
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
    userText.textContent = user ? (user.email || "your account") : "";
    renderSync();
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
    button.classList.toggle("has-sync-problem", sync.state === "error");
  }

  function friendlyError(error, fallback) {
    if (!navigator.onLine) return "You're offline. Connect to the internet and try again.";
    const message = error && error.message ? String(error.message) : "";
    if (/rate limit|too many/i.test(message)) return "Too many tries. Wait a minute and try again.";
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

    document.getElementById("account-sign-out").addEventListener("click", function () {
      run(function () { return window.CorelinkAuth.signOut(); },
        "Could not sign out. Try again.", "Signed out. Your data stays on this device.");
    });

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
