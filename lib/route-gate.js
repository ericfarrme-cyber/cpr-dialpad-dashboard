// One gate for routes that were open to anyone with the URL (Eric, 2026-12-10:
// "lock down the routes"). Sales, scorecard, daily profit, profitability and
// tier history all carried pay or profit and needed no sign-in.
//
// INTERNAL CALLS. bonuses/ and tier-history/ compute their numbers by calling the
// scorecard and sales GET handlers in-process (Vercel functions cannot reliably
// HTTP-call themselves). Those calls carry no user, so they present a key that
// exists only in this server process: random at module load, never sent to a
// browser, never logged. A caller outside the process cannot know it.
import { requireAuth } from "@/lib/auth";

var INTERNAL_KEY = (globalThis.crypto && globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()) + "-int";

// A Request for calling another route's handler in-process.
export function internalRequest(path) {
  return new Request("http://internal" + path, { headers: { "x-internal-key": INTERNAL_KEY } });
}

export function isInternal(request) {
  return request.headers.get("x-internal-key") === INTERNAL_KEY;
}

// Returns null when the request may proceed, or the 401/403 Response to send.
//   roles: dashboard roles allowed, e.g. ["admin"] or ["admin","manager","employee"]
export async function gate(request, roles) {
  if (isInternal(request)) return null;
  var g = await requireAuth(request, { requiredRoles: roles });
  return g.authorized ? null : g.response;
}

export var SIGNED_IN = ["admin", "manager", "employee"];
export var ADMIN = ["admin"];
