// WhenIWork API access for server routes. Same credentials and login as
// app/api/wheniwork/route.js (WHENIWORK_TOKEN, or WHENIWORK_KEY + EMAIL +
// PASSWORD). Failures THROW -- a route that cannot reach WhenIWork must say so,
// never answer with an empty schedule (CLAUDE.md rule 3).
var WIW_API = "https://api.wheniwork.com/2";
var WIW_LOGIN = "https://api.login.wheniwork.com/login";

export async function wiwToken() {
  if (process.env.WHENIWORK_TOKEN) return process.env.WHENIWORK_TOKEN;
  var key = process.env.WHENIWORK_KEY;
  var email = process.env.WHENIWORK_EMAIL;
  var password = process.env.WHENIWORK_PASSWORD;
  if (!key || !email || !password) {
    throw new Error("WhenIWork is not configured: set WHENIWORK_TOKEN, or WHENIWORK_KEY + WHENIWORK_EMAIL + WHENIWORK_PASSWORD.");
  }
  var res = await fetch(WIW_LOGIN, {
    method: "POST",
    headers: { "Content-Type": "application/json", "W-Key": key },
    body: JSON.stringify({ email: email, password: password }),
    cache: "no-store",
  });
  var json = await res.json().catch(function () { return {}; });
  var token = (json.login && json.login.token) || json.token;
  if (!token) throw new Error("WhenIWork login failed (HTTP " + res.status + ").");
  return token;
}

// GET a WhenIWork v2 path. `cache: "no-store"` for the same reason as
// lib/no-store-fetch.js: a cached GET would hand back yesterday's punches.
export async function wiwGet(path, token) {
  var res = await fetch(WIW_API + path, {
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    var t = await res.text().catch(function () { return ""; });
    throw new Error("WhenIWork " + path.split("?")[0] + " -> HTTP " + res.status + ": " + t.slice(0, 200));
  }
  return res.json();
}
