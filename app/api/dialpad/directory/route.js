// Company Directory (Matt, 2026-12-10, WIP): "a phone book with employees' current
// shift and next shift". Any signed-in role.
//
// WHAT IT CARRIES, AND WHAT IT MUST NEVER CARRY. Name, store, position, duties,
// training level (Matt: "everyone ... each technician's current level, so any
// store can see who can take which repairs"), board-level capable, phone, work
// email, current shift, next shift. NOT pay, tenure, start date, ranking, scores,
// attendance or discipline -- the select lists below name their columns one by
// one so a column added to employee_records later cannot leak in through "*".
//
// The caller's OWN board-level training start date is returned under `me`
// (Matt: "The employee: their board-level training start date") and nobody
// else's.
//
// Phone: employee_records.phone, typed by an admin. When that is empty and
// WhenIWork has a number for the person, WhenIWork's is shown and labelled so.
//
// Shifts are read live from WhenIWork for today through 14 days out. A WhenIWork
// failure is reported (`shifts_error`) and the directory still answers -- a phone
// book without shifts is still a phone book -- but it never shows "no shift" for
// a person when the schedule could not be read.
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { isMissingTable, storeKeyFromName } from "@/lib/constants";
import { buildResolver, resolveNamePersonish } from "@/lib/roster-resolver";
import { wiwToken, wiwGet } from "@/lib/wheniwork";
import { DUTIES, DUTY_KEYS } from "@/lib/store-ops";
import { LEVELS, levelInfo } from "@/lib/training";

export const dynamic = "force-dynamic";

var STORES = ["fishers", "bloomington", "indianapolis"];
var MIGRATION = "sql/migration_coaching_training.sql";
var AHEAD_DAYS = 14;
function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function missingCol(e) { return e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the '.*' column/i.test(e.message || "")); }
function indyDay(d) { return (d || new Date()).toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin", "manager", "employee"] });
  if (!g.authorized) return g.response;
  try {
    var ro = await supabase.from("employee_roster").select("name, store, aliases, active").eq("active", true).order("name");
    if (ro.error) throw new Error("employee_roster: " + ro.error.message);
    var roster = ro.data || [];
    var map = buildResolver(roster).map;
    var meName = g.result.name ? resolveNamePersonish(String(g.result.name).trim(), map) : null;

    // Named columns only -- see the header.
    var notes = [];
    var recBy = {};
    var rec = await supabase.from("employee_records").select("employee, position, duties, home_store, work_email, phone");
    if (rec.error && missingCol(rec.error)) {
      notes.push("Phone numbers need " + MIGRATION + ".");
      rec = await supabase.from("employee_records").select("employee, position, duties, home_store, work_email");
    }
    if (rec.error) {
      if (!isMissingTable(rec.error) && !missingCol(rec.error)) throw new Error("employee_records: " + rec.error.message);
      notes.push("Positions and contact details are not switched on yet.");
    } else (rec.data || []).forEach(function (r) { recBy[r.employee] = r; });

    var trBy = {}, trainingUnavailable = null;
    var tr = await supabase.from("employee_training").select("employee, level, board_capable, board_training_started_on");
    if (tr.error) {
      if (!isMissingTable(tr.error)) throw new Error("employee_training: " + tr.error.message);
      trainingUnavailable = "Training levels need " + MIGRATION + ".";
    } else (tr.data || []).forEach(function (t) { trBy[t.employee] = t; });

    // ── shifts + WhenIWork phone numbers ──
    var now = new Date();
    var today = indyDay(now);
    var shiftsBy = {}, wiwPhone = {}, shiftsError = null;
    try {
      var token = await wiwToken();
      var res = await wiwGet("/shifts?start=" + today + "&end=" + addDays(today, AHEAD_DAYS + 1) + "&include_objects=true", token);
      var users = {}; (res.users || []).forEach(function (u) { users[u.id] = u; });
      var locs = {}; (res.locations || []).forEach(function (l) { locs[l.id] = l; });
      Object.keys(users).forEach(function (id) {
        var u = users[id];
        var nm = resolveNamePersonish(((u.first_name || "") + " " + (u.last_name || "")).trim(), map);
        if (nm && u.phone_number) wiwPhone[nm] = String(u.phone_number);
      });
      (res.shifts || []).forEach(function (s) {
        if (s.is_open || !s.user_id) return;
        var u = users[s.user_id]; if (!u) return;
        var nm = resolveNamePersonish(((u.first_name || "") + " " + (u.last_name || "")).trim(), map);
        if (!nm) return;
        var end = new Date(s.end_time);
        if (end <= now) return;
        var loc = locs[s.location_id] || {};
        (shiftsBy[nm] = shiftsBy[nm] || []).push({ start: new Date(s.start_time).toISOString(), end: end.toISOString(), store: storeKeyFromName(loc.name || "") });
      });
      Object.keys(shiftsBy).forEach(function (k) { shiftsBy[k].sort(function (a, b) { return a.start < b.start ? -1 : 1; }); });
    } catch (e) { shiftsError = e.message; console.error("[directory] WhenIWork", e.message); }

    var nowIso = now.toISOString();
    var people = roster.map(function (r) {
      var rc = recBy[r.name] || {};
      var t = trBy[r.name] || null;
      var list = shiftsBy[r.name] || [];
      var current = list.find(function (s) { return s.start <= nowIso && s.end > nowIso; }) || null;
      var next = list.find(function (s) { return s.start > nowIso; }) || null;
      var info = t && t.level ? levelInfo(t.level) : null;
      var store = rc.home_store && STORES.indexOf(rc.home_store) >= 0 ? rc.home_store : r.store;
      return {
        name: r.name, store: store, position: rc.position || null,
        duties: (rc.duties || []).filter(function (d) { return DUTY_KEYS.indexOf(d) >= 0; }),
        phone: rc.phone || wiwPhone[r.name] || null, phone_from: rc.phone ? "record" : (wiwPhone[r.name] ? "wheniwork" : null),
        work_email: rc.work_email || null,
        level: info ? { level: info.level, title: info.title, scope: info.scope } : null,
        board_capable: !!(t && t.board_capable),
        shifts_known: !shiftsError,
        current_shift: shiftsError ? null : current,
        next_shift: shiftsError ? null : next,
        is_me: r.name === meName,
      };
    });

    var me = null;
    if (meName) {
      var mt = trBy[meName] || null;
      var mi = mt && mt.level ? levelInfo(mt.level) : null;
      me = { name: meName, level: mi ? { level: mi.level, title: mi.title, scope: mi.scope } : null,
        board_training_started_on: mt ? mt.board_training_started_on || null : null, board_capable: !!(mt && mt.board_capable) };
    }

    return json({
      success: true, generated_at: nowIso, today: today, ahead_days: AHEAD_DAYS,
      people: people, me: me, duty_labels: DUTIES,
      levels: LEVELS.map(function (l) { return { level: l.level, title: l.title, scope: l.scope }; }),
      shifts_error: shiftsError, training_unavailable: trainingUnavailable, notes: notes,
    });
  } catch (e) {
    console.error("[directory]", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
