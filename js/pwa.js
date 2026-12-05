// Registers the service worker so Corelink can be installed and opened offline.
"use strict";

(function () {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function (error) {
      console.warn("Corelink: offline support is not available.", error);
    });
  });
})();
