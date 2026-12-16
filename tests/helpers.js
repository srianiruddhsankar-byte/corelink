// Dev-only helpers shared by the FIX-06 tests: a tiny static server and a pass/fail check.
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };

const SKIP_CHECKIN = 'var d = new Date(); localStorage.setItem("corelink.checkin", d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));';

function serve() {
  const server = http.createServer(function (request, response) {
    const urlPath = decodeURIComponent(request.url.split("?")[0]);
    const file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    if (file.endsWith("index.html") && !request.url.includes("checkin=ask")) {
      // The daily check-in (NEXT-33) opens by itself on the first visit of the day; most tests skip it.
      response.end(fs.readFileSync(file, "utf8").replace("<head>", `<head><script>${SKIP_CHECKIN}</script>`));
      return;
    }
    fs.createReadStream(file).pipe(response);
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () { resolve(server); });
  });
}

function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`ok - ${message}`);
}

function watchErrors(page, errors) {
  page.on("pageerror", function (error) { errors.push(error.message); });
  page.on("console", function (message) {
    if (message.type() === "error") errors.push(message.text());
  });
}

function waitReady(page) {
  return page.waitForFunction(function () { return document.documentElement.dataset.appState === "ready"; });
}

module.exports = { serve, check, watchErrors, waitReady };
