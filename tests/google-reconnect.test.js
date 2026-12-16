// Dev-only check for FIX-22 (P-022): only a refresh token Google has really dropped, or lost permission,
// asks you to reconnect. A busy Google or a rate limit doesn't.
// Run from the repo root: node --experimental-strip-types tests/google-reconnect.test.js
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { check } = require("./helpers");

const source = fs.readFileSync(path.join(__dirname, "../supabase/functions/google-calendar/index.ts"), "utf8");
const part = source.slice(source.indexOf("type Rec"), source.indexOf("\n", source.indexOf("type Rec"))) + "\n" +
  source.slice(source.indexOf("// A fresh access token"), source.indexOf("async function google("));
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gcal-")), "rules.ts");
fs.writeFileSync(file, `const Deno = { env: { get: () => "x" } };\n${part}\nmodule.exports = { accessToken, accessGone };\n`);
const { accessToken, accessGone } = require(file);

async function main() {
  const answer = function (status, body) { global.fetch = async function () { return new Response(JSON.stringify(body), { status }); }; };
  answer(200, { access_token: "abc" });
  check(await accessToken("r") === "abc", "a working refresh token gives an access token");
  answer(400, { error: "invalid_grant" });
  check(await accessToken("r") === null, "a dropped refresh token means reconnect");
  answer(503, { error: "backend_error" });
  let threw = false;
  try { await accessToken("r"); } catch (error) { threw = true; }
  check(threw, "Google being busy is a temporary error, not a reconnect");
  check(accessGone({ status: 401 }), "401 means reconnect");
  check(accessGone({ status: 403, reason: "insufficientPermissions" }), "403 missing permission means reconnect");
  check(!accessGone({ status: 403, reason: "rateLimitExceeded" }), "403 rate limit doesn't ask to reconnect");
  check(!accessGone({ status: 500 }), "500 doesn't ask to reconnect");
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
