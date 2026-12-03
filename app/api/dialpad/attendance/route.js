// Late clock-ins (Matt, 2026-12-03; 5-minute grace, Eric). Read live from
// WhenIWork on every request -- nothing is stored, so there is no table to
// migrate and no sync to go stale. Rules and the punch-vs-timesheet decision
// live in lib/attendance.js.
//
// GET ?from=YYYY-MM-DD&to=YYYY-MM-DD   (inclusive local days; default: this
//     month to date; at most 93 days). Admin + manager only: a list of who
//     was late is a personnel record, and it never goes on the shop TV.
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { storeKeyFromName } from "@/lib/constants";
import { wiwToken, wiwGet } from "@/lib/wheniwork";
import { buildAttendance, localDay, LOOKBACK_DAYS, LATE_AFTER_MIN } from "@/lib/attendance";

export const dynamic = "force-dynamic";

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin", "manager"] });
  if (!g.authorized) return g.response;

  var sp = new URL(request.url).searchParams;
  var now = new Date();
  var today = localDay(now);
  var from = sp.get("from") || today.slice(0, 8) + "01";
  var to = sp.get("to") || today;
  if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to) {
    return json({ success: false, error: "from/to must be YYYY-MM-DD with from <= to" }, 400);
  }
  var span = (new Date(to + "T12:00:00Z") - new Date(from + "T12:00:00Z")) / 86400000;
  if (span > 93) return json({ success: false, error: "At most 93 days at a time." }, 400);

  try {
    var token = await wiwToken();
    // WhenIWork's `end` is exclusive (midnight), so ask for the day after `to`.
    var end = addDays(to, 1);
    // Timesheets reach back LOOKBACK_DAYS before `to` so "who punches at all"
    // is not decided by a one-day window (a person who forgot yesterday must
    // show as a missed punch, not vanish as untracked).
    var timesFrom = addDays(to, -LOOKBACK_DAYS) < from ? addDays(to, -LOOKBACK_DAYS) : from;
    var results = await Promise.all([
      wiwGet("/shifts?start=" + from + "&end=" + end + "&include_objects=true", token),
      wiwGet("/times?start=" + timesFrom + "&end=" + end, token),
    ]);
    var sh = results[0], tm = results[1];
    var out = buildAttendance({
      shifts: sh.shifts, users: sh.users, locations: sh.locations,
      times: tm.times, punches: tm.punches,
      from: from, to: to, now: now, storeOf: storeKeyFromName,
    });
    return json(Object.assign({ success: true, from: from, to: to, today: today, generated_at: now.toISOString() }, out));
  } catch (e) {
    console.error("[attendance]", e.message);
    return json({ success: false, error: e.message, late_after_min: LATE_AFTER_MIN }, 502);
  }
}
