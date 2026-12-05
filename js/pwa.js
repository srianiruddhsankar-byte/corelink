// Registers the service worker so Corelink can be installed and opened offline,
// and offers an "Install" button in the Profile popup when the browser allows it.
"use strict";

(function () {
  let installPrompt = null;

  function isInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function isAppleTouch() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function renderInstall() {
    const panel = document.getElementById("install-panel");
    if (!panel) return;
    const canPrompt = Boolean(installPrompt) && !isInstalled();
    const showHint = !canPrompt && !isInstalled() && isAppleTouch();
    document.getElementById("install-app").hidden = !canPrompt;
    document.getElementById("install-hint").hidden = !showHint;
    panel.hidden = !canPrompt && !showHint;
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    installPrompt = event;
    renderInstall();
  });

  window.addEventListener("appinstalled", function () {
    installPrompt = null;
    renderInstall();
  });

  document.addEventListener("DOMContentLoaded", function () {
    renderInstall();
    const button = document.getElementById("install-app");
    if (button) {
      button.addEventListener("click", async function () {
        if (!installPrompt) return;
        const prompt = installPrompt;
        installPrompt = null;
        await prompt.prompt();
        await prompt.userChoice;
        renderInstall();
      });
    }
  });

  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function (error) {
      console.warn("Corelink: offline support is not available.", error);
    });
  });
})();
