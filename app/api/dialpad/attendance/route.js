// Late clock-ins (Matt, 2026-12-03; 5-minute grace, Eric). Shifts and punches
// are read live from WhenIWork on every request -- nothing about the shift is
// stored. Rules and the punch-vs-timesheet decision live in lib/attendance.js.
//
// ADMIN ONLY (Eric + Matt, 2026-12-05). It was admin + manager, which let
// store managers read every colleague's punctuality record; with labor cost
// alongside it, that would have included everyone's pay.
//
// GET ?from=YYYY-MM-DD&to=YYYY-MM-DD   inclusive local days; default this month
//     to date; at most 93 days. Each row carries its review (or null) and
//     `needs_review`.
// POST { action: "review", shift_id, date, outcome: "excused"|"counts", note }
//     The server re-reads that day from WhenIWork and snapshots what the
//     shift looked like, rather than trusting the browser's copy of it.
// POST { action: "clear_review", shift_id }   undo a review.
//
// attendance_reviews is a new table read from an existing screen, so a
// missing table degrades (isMissingTable) and every other error stays loud.
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { storeKeyFromName, isMissingTable } from "@/lib/constants";
import { wiwToken, wiwGet } from "@/lib/wheniwork";
import { buildAttendance, localDay, needsReview, LOOKBACK_DAYS, LATE_AFTER_MIN, REVIEW_FROM, REVIEWABLE } from "@/lib/attendance";

export const dynamic = "force-dynamic";

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
var MIGRATION = "sql/migration_attendance_reviews.sql";

async function readAttendance(from, to, now) {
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
  return buildAttendance({
    shifts: sh.shifts, users: sh.users, locations: sh.locations,
    times: tm.times, punches: tm.punches,
    from: from, to: to, now: now, storeOf: storeKeyFromName,
  });
}

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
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
    var out = await readAttendance(from, to, now);

    // Reviews for the shifts on screen.
    var reviewsUnavailable = null;
    var ids = out.rows.map(function (r) { return String(r.shift_id); });
    var byShift = {};
    for (var i = 0; i < ids.length; i += 200) {
      var rr = await supabase.from("attendance_reviews").select("*").in("shift_id", ids.slice(i, i + 200));
      if (rr.error) {
        if (isMissingTable(rr.error)) { reviewsUnavailable = "Reviews need " + MIGRATION + " run in Supabase first."; break; }
        throw new Error("attendance_reviews: " + rr.error.message);
      }
      (rr.data || []).forEach(function (r) { byShift[r.shift_id] = r; });
    }
    var waiting = 0, reviewed = 0, excused = 0;
    out.rows.forEach(function (r) {
      var rv = byShift[String(r.shift_id)];
      r.review = rv ? { outcome: rv.outcome, note: rv.note, by: rv.reviewed_by, at: rv.reviewed_at, status_seen: rv.status_seen } : null;
      r.reviewable = !!REVIEWABLE[r.status];
      r.needs_review = !reviewsUnavailable && needsReview(r);
      if (r.needs_review) waiting++;
      if (rv) { reviewed++; if (rv.outcome === "excused") excused++; }
    });
    // Per person: how many of their late / missed shifts were excused.
    out.people.forEach(function (p) { p.excused = 0; p.needs_review = 0; });
    var pIdx = {}; out.people.forEach(function (p) { pIdx[p.employee] = p; });
    out.rows.forEach(function (r) {
      var p = pIdx[r.employee]; if (!p) return;
      if (r.review && r.review.outcome === "excused") p.excused++;
      if (r.needs_review) p.needs_review++;
    });

    return json(Object.assign({
      success: true, from: from, to: to, today: today, generated_at: now.toISOString(),
      review_from: REVIEW_FROM, reviews_unavailable: reviewsUnavailable,
      review_counts: { waiting: waiting, reviewed: reviewed, excused: excused },
    }, out));
  } catch (e) {
    console.error("[attendance]", e.message);
    return json({ success: false, error: e.message, late_after_min: LATE_AFTER_MIN }, 502);
  }
}

export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;
  var who = g.result.name || g.result.email;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
  var action = body.action;
  var shiftId = body.shift_id != null ? String(body.shift_id) : "";
  if (!shiftId) return json({ success: false, error: "shift_id is required" }, 400);

  try {
    if (action === "clear_review") {
      var del = await supabase.from("attendance_reviews").delete().eq("shift_id", shiftId);
      if (del.error) {
        if (isMissingTable(del.error)) return json({ success: false, error: "Run " + MIGRATION + " in Supabase first." }, 503);
        throw new Error(del.error.message);
      }
      return json({ success: true });
    }

    if (action === "review") {
      var date = String(body.date || "");
      if (!DAY_RE.test(date)) return json({ success: false, error: "date must be YYYY-MM-DD" }, 400);
      if (body.outcome !== "excused" && body.outcome !== "counts") {
        return json({ success: false, error: "outcome must be excused or counts" }, 400);
      }
      var note = String(body.note || "").trim();
      if (!note) return json({ success: false, error: "Say what happened — the note is the record." }, 400);

      // Re-read the day so the record holds what WhenIWork says, not the browser.
      var day = await readAttendance(date, date, new Date());
      var row = day.rows.find(function (r) { return String(r.shift_id) === shiftId; });
      if (!row) return json({ success: false, error: "That shift is not in WhenIWork for " + date + " any more." }, 404);
      if (!REVIEWABLE[row.status]) {
        return json({ success: false, error: "That shift now reads \"" + row.status + "\" in WhenIWork, so there is nothing to review." }, 409);
      }
      var rec = {
        shift_id: shiftId, shift_date: row.date, employee: row.employee, store: row.store,
        status_seen: row.status, minutes_late: row.minutes_late,
        outcome: body.outcome, note: note.slice(0, 1000),
        reviewed_by: who, reviewed_at: new Date().toISOString(),
      };
      var up = await supabase.from("attendance_reviews").upsert(rec, { onConflict: "shift_id" }).select("*").single();
      if (up.error) {
        if (isMissingTable(up.error)) return json({ success: false, error: "Run " + MIGRATION + " in Supabase first." }, 503);
        throw new Error(up.error.message);
      }
      return json({ success: true, review: up.data });
    }

    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    console.error("[attendance] POST", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
