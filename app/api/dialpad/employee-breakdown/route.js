// Full employee breakdown (Matt, 2026-12-07 "Roster Breakdown" email; Eric:
// "make sure this is jaw dropping ui/ux ... simple to use and accurate").
//
// ADMIN ONLY. It carries attendance (admin-only since 2026-12-05) and per-person
// profit, so a manager must not read a colleague's record through it.
//
// READ-ONLY apart from two narrow writes (start date, AI overview). It computes
// nothing that pays anybody: every figure is read with the SAME rule the screen
// that owns it uses, so this page and that one cannot disagree.
//   accessory sales/profit  sales_accessory import rows (what Sales & Repairs reads)
//   gross profit credited   employee_repaired || employee_added, roster-resolved
//                           (gpByEmployee in sales/route.js, line for line)
//   scheduled hours         employee_shifts (WhenIWork, synced nightly)
//   attendance              WhenIWork live, lib/attendance.js (the Attendance tab)
//   named reviews           creditRowsFor in lib/review-bonus.js (My Reviews / queue)
//   ticket notes            ticket_grades.raw_notes -- PRESENT or ABSENT, not the grade
//                           (noteState below), Sale tickets excluded
//   solo closes             last shift to end at a store that day, vs cash_closeouts
//   employee record         employee_records (position, promotion, start date, pay)
//   disciplinary marks      employee_discipline
// Scores, ranks and calls come from /api/dialpad/scorecard in the browser, which
// is the scorecard itself -- a second copy here would be a second rule.
//
// employee_records and employee_discipline are new tables read from an existing
// screen: a missing table degrades (isMissingTable) and says which migration to
// run; every other error stays loud. Pay and discipline are never sent to the AI.
//
// GET  ?period=YYYY-MM
// POST { action: "set_record", name, record: {position, original_position, promoted_on,
//        start_date, pay_type, pay_rate, notes} }
//        From sql/migration_store_ops.sql (Matt, 2026-12-09) also: duties[], last_raise_on,
//        last_raise_amount, health_care, pto, work_email, home_store, emergency_name,
//        emergency_phone, emergency_relation. Each is written only when the request
//        carries it, so a form that predates a field never blanks it.
// POST { action: "offer_letter", name, file:{data, media_type, name} } -> stored in the
//        private employee-docs bucket; the responsibilities are read from it by the AI.
//        The prompt asks for duties only -- pay terms in the letter are not extracted.
//        LOGIN ROLE FOLLOWS THE DUTIES (Eric, 2026-12-10: "the login role needs to be
//        directly tied to the duties"): saving duties that include Inventory Manager or
//        Advanced Repair Manager makes the person's dashboard login a Manager; saving
//        neither makes it an Employee. Device Technician changes nothing. Admin logins
//        are never touched; adding or removing a login stays on the Admin tab.
// POST { action: "add_mark", name, mark: {mark_date, level, reason, note} }
// POST { action: "remove_mark", id }
// POST { action: "overview", name, period, facts }   -> AI write-up of facts
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { AI_MODEL, storeKeyFromName, isMissingTable } from "@/lib/constants";
import { buildResolver, resolveNamePersonish, isSystemActor } from "@/lib/roster-resolver";
import { wiwToken, wiwGet } from "@/lib/wheniwork";
import { buildAttendance, localDay, LATE_AFTER_MIN } from "@/lib/attendance";
import { holidaysFor } from "@/lib/store-closures";
import { creditRowsFor, storeGainsByMonth, dedupeListings } from "@/lib/review-bonus";
import { loadCreditDecisions } from "@/lib/review-decisions";
import { DUTY_KEYS } from "@/lib/store-ops";
import { levelInfo } from "@/lib/training";

export const dynamic = "force-dynamic";

var STORES = ["fishers", "bloomington", "indianapolis"];
var NOTES_WINDOW = 60;         // days
var ATTENDANCE_WINDOWS = [30, 60, 90];
// Close-outs began 2026-12-02; that first night nobody had been shown the page,
// so a "missed" close-out is only counted from the 3rd.
var CLOSEOUT_COUNT_FROM = "2026-12-03";
var RECORDS_MIGRATION = "sql/migration_employee_records.sql";
var MARK_LEVELS = ["coaching", "verbal", "written", "final"];
var OPS_MIGRATION = "sql/migration_store_ops.sql";
// Phone, training level and coaching notes (Matt, 2026-12-10).
var COACH_MIGRATION = "sql/migration_coaching_training.sql";
// AVERAGE PAY (Matt, 2026-12-09: "Average wage based on 3-month running ADP pay
// stubs (includes wage + bonus)"; Eric: "compute payroll based on what you have
// already"). Read from payroll_lines -- the uploaded payroll the Labor tab uses --
// over the pay periods that ended in the last 92 days. Total Expense there is
// what the person cost: wages, bonuses run through payroll AND employer taxes,
// so it is labelled as such, never as a wage rate. Admin only, like all pay.
var AVG_PAY_DAYS = 92;
// ADP spells some names differently from the roster (confirmed on the ADP
// years-of-service report, 2026-12-09).
var PAYROLL_SPELLINGS = { "Luke Sterling": "Luke Stirling" };
var DOCS_BUCKET = "employee-docs";
function missingCol(e) { return e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the '.*' column/i.test(e.message || "")); }

// NOTES: PRESENT OR ABSENT (Matt, 2026-12-08: "this flagging system should only
// flag in the absence of any post-repair notes on a ticket ... Note grading should
// remain in the ticket auditing section"). The first cut flagged notes_score < 40,
// i.e. thin notes; Duncan's 20 flagged tickets held 1 with no notes at all.
// Read from the scraped Notes section itself, not from the AI's grade:
//   "[Name - 03 Dec 2026 3:10 pm] text" entries by a person  -> notes
//   RepairQ's empty state "Add the first note to this ticket" -> none
//   only system entries, WITH headers (table was read)       -> none
//   only a system line, NO headers (table was not read)      -> unread
//   "(not found on page)" / blank                            -> unread: the grader
//     failed to capture the section (75 of 1,083 tickets in Oct-Dec, in bursts), so
//     we cannot say -- never counted against anyone, listed for a re-grade instead.
var SYSTEM_AUTHOR = /outliant|ignite|assurant|servicenetwork|\bapi\b/i;
var SYSTEM_TEXT = /just in time claim[\s\S]*?purchase order\.?|just in time claim|lead from site/ig;
function noteState(raw) {
  var s = String(raw || "").trim();
  if (!s || /not found on page/i.test(s)) return "unread";
  var heads = [], re = /\[([^\]]+?)\s+-\s+\d{1,2} [A-Za-z]{3} \d{4}[^\]]*\]/g, m;
  while ((m = re.exec(s))) heads.push(m[1].trim());
  if (heads.some(function (n) { return !SYSTEM_AUTHOR.test(n); })) return "notes";
  if (heads.length || /add the first note/i.test(s)) return "none";
  // No "[Name - date]" headers at all means the notes TABLE was not read -- the
  // grader saved loose text instead. Real words left after the boilerplate count as
  // notes; nothing but a system line is UNREAD, not "none" (Matt, 2026-12-09:
  // #16725615 saved only Assurant's highlighted JIT row while RepairQ holds two notes
  // from Duncan under it. 5 tickets ever were captured this way, of 171 JIT claims).
  var rest = s.replace(SYSTEM_TEXT, "").replace(/totals[\s\S]*$/i, "").replace(/[^A-Za-z]/g, "");
  return rest.length >= 15 ? "notes" : "unread";
}

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function r2(n) { return Math.round(n * 100) / 100; }
// Cut at a word boundary and say so -- a quote that stops mid-word reads as a bug.
function clip(s, n) {
  if (s.length <= n) return s;
  var cut = s.slice(0, n), sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:!-]+$/, "") + "…";
}
function monthEnd(ym) {
  var p = ym.split("-"); var d = new Date(Date.UTC(+p[0], +p[1], 0));
  return d.toISOString().slice(0, 10);
}

async function fetchAll(build, orderCol) {
  var out = [];
  for (var from = 0, guard = 0; guard < 200; guard++, from += 1000) {
    var r = await build().order(orderCol || "id", { ascending: true }).range(from, from + 999);
    if (r.error) throw r.error;
    out = out.concat(r.data || []);
    if (!r.data || r.data.length < 1000) break;
  }
  return out;
}

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;

  var now = new Date();
  var today = localDay(now);
  var yesterday = addDays(today, -1);
  var sp = new URL(request.url).searchParams;
  var period = sp.get("period") || today.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(period)) return json({ success: false, error: "period must be YYYY-MM" }, 400);
  var mStart = period + "-01", mEnd = monthEnd(period);
  if (mStart > today) return json({ success: false, error: "That month has not started yet." }, 400);
  var isCurrent = period === today.slice(0, 7);
  // GP per hour compares like with like: completed days only, so today's full
  // scheduled shift is never divided into half a day's profit.
  var rateEnd = mEnd < yesterday ? mEnd : yesterday;

  try {
    var ro = await supabase.from("employee_roster").select("*").eq("active", true).order("name");
    if (ro.error) throw new Error("employee_roster: " + ro.error.message);
    var roster = ro.data || [];
    var map = buildResolver(roster).map;

    // ── average pay from uploaded payroll (admin screen only) ──
    var avgPayBy = {}, avgPayUnavailable = null;
    var payCut = (function () { var d = new Date(); d.setDate(d.getDate() - AVG_PAY_DAYS); return d.toISOString().slice(0, 10); })();
    var pl = await supabase.from("payroll_lines").select("employee, pay_period_start, pay_period_end, hours, total_expense").gte("pay_period_end", payCut);
    if (pl.error) {
      if (!isMissingTable(pl.error)) throw new Error("payroll_lines: " + pl.error.message);
      avgPayUnavailable = "No payroll has been uploaded with per-person lines yet.";
    } else {
      (pl.data || []).forEach(function (l) {
        var nm = PAYROLL_SPELLINGS[l.employee] || resolveNamePersonish(String(l.employee || ""), map) || l.employee;
        var a = avgPayBy[nm] || (avgPayBy[nm] = { periods: 0, from: null, to: null, total: 0, hours: 0, days: 0 });
        a.periods++; a.total += Number(l.total_expense) || 0; a.hours += Number(l.hours) || 0;
        a.days += (new Date(l.pay_period_end + "T12:00:00Z") - new Date(l.pay_period_start + "T12:00:00Z")) / 86400000 + 1;
        if (!a.from || l.pay_period_start < a.from) a.from = l.pay_period_start;
        if (!a.to || l.pay_period_end > a.to) a.to = l.pay_period_end;
      });
      Object.keys(avgPayBy).forEach(function (k) {
        var a = avgPayBy[k];
        a.total = Math.round(a.total * 100) / 100; a.hours = Math.round(a.hours * 100) / 100;
        a.per_hour = a.hours > 0 ? Math.round(a.total / a.hours * 100) / 100 : null;
        a.per_week = a.days > 0 ? Math.round(a.total / (a.days / 7) * 100) / 100 : null;
      });
    }

    // ── employee records + disciplinary marks (new tables: a missing one degrades) ──
    var recordsUnavailable = null, recBy = {}, marksBy = {}, opsFieldsUnavailable = null, phoneUnavailable = false;
    // Training level + coaching notes, entered on Coaching & Training. New tables:
    // missing ones degrade to nothing shown.
    var trainBy = {}, coachNotesBy = {};
    var trq = await supabase.from("employee_training").select("employee, level, board_capable");
    if (trq.error) { if (!isMissingTable(trq.error)) throw new Error("employee_training: " + trq.error.message); }
    else (trq.data || []).forEach(function (t) { trainBy[t.employee] = { level: t.level, title: t.level ? levelInfo(t.level).title : null, board_capable: !!t.board_capable }; });
    var cnq = await supabase.from("employee_notes").select("id, employee, note_date, kind, body, recorded_by").order("note_date", { ascending: false }).order("id", { ascending: false });
    if (cnq.error) { if (!isMissingTable(cnq.error)) throw new Error("employee_notes: " + cnq.error.message); }
    else (cnq.data || []).forEach(function (n) { (coachNotesBy[n.employee] = coachNotesBy[n.employee] || []).push(n); });
    var rec = await supabase.from("employee_records").select("*");
    if (rec.error) {
      if (!isMissingTable(rec.error)) throw new Error("employee_records: " + rec.error.message);
      recordsUnavailable = "Run " + RECORDS_MIGRATION + " in Supabase to turn on employee records and disciplinary marks.";
    } else {
      (rec.data || []).forEach(function (r) { recBy[r.employee] = r; });
      // Offer letters sit in a private bucket: a one-hour link per request.
      for (var oi = 0; oi < (rec.data || []).length; oi++) {
        var orow = rec.data[oi];
        if (!orow.offer_letter_path) continue;
        var su = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(orow.offer_letter_path, 3600);
        orow.offer_letter_url = su.data ? su.data.signedUrl : null;
      }
      opsFieldsUnavailable = (rec.data || []).length > 0 && !("duties" in rec.data[0])
        ? "Run " + OPS_MIGRATION + " in Supabase to turn on duties, benefits, emergency contact and offer letters." : null;
      phoneUnavailable = (rec.data || []).length > 0 && !("phone" in rec.data[0]);
      var mk = await supabase.from("employee_discipline").select("*").order("mark_date", { ascending: false }).order("id", { ascending: false });
      if (mk.error) {
        if (!isMissingTable(mk.error)) throw new Error("employee_discipline: " + mk.error.message);
        recordsUnavailable = "Run " + RECORDS_MIGRATION + " in Supabase to turn on disciplinary marks.";
      } else (mk.data || []).forEach(function (m) { (marksBy[m.employee] = marksBy[m.employee] || []).push(m); });
    }
    // Dashboard login per person (Matt assigns Employee / Manager from here).
    var loginBy = {};
    var du = await supabase.from("dashboard_users").select("id, name, email, role, store, active, dashboard_access").eq("active", true);
    if (du.error) throw new Error("dashboard_users: " + du.error.message);
    (du.data || []).forEach(function (u) {
      var nm = u.name ? resolveNamePersonish(String(u.name).trim(), map) : null;
      if (!nm) return;
      (loginBy[nm] = loginBy[nm] || []).push({ email: u.email, role: u.role });
    });
    function who(raw) {
      if (!raw || isSystemActor(raw)) return null;
      return resolveNamePersonish(String(raw).trim(), map) || null;
    }
    var people = {};
    roster.forEach(function (r) {
      people[r.name] = {
        name: r.name, store: r.store, role: r.role || "", bonus_eligible: r.bonus_eligible !== false,
        record: recBy[r.name] || null,
        avg_pay: avgPayBy[r.name] || null,
        start_date: recBy[r.name] ? (recBy[r.name].start_date || null) : null,
        marks: marksBy[r.name] || [],
        training: trainBy[r.name] || null,
        logins: loginBy[r.name] || [],
        coach_notes: coachNotesBy[r.name] || [],
        accessories: { sales: 0, gp: 0, units: 0 },
        gp: { month: 0, tickets: 0, rate_window_gp: 0 },
        hours: { month: 0, rate_window: 0 },
        notes: { none: 0, unread: 0, with_notes: 0, total: 0, tickets: [], unread_tickets: [] },
        attendance: null,
        closes: { solo: 0, missed: [] },
        reviews: { month: 0, d90: 0, all_time: 0, recent: [] },
      };
    });
    function P(name) { return name && people[name] ? people[name] : null; }

    // ── accessory sales + profit (the monthly sales import) ──
    var acc = await supabase.from("sales_accessory").select("employee, accy_total, accy_gp, accy_count, imported_at").eq("import_period", period);
    if (acc.error) throw new Error("sales_accessory: " + acc.error.message);
    var accImportedAt = null, accUnresolved = 0;
    (acc.data || []).forEach(function (r) {
      if (r.imported_at && (!accImportedAt || r.imported_at > accImportedAt)) accImportedAt = r.imported_at;
      var p = P(who(r.employee));
      if (!p) { if (!isSystemActor(r.employee) && (parseFloat(r.accy_total) || 0) > 0) accUnresolved++; return; }
      p.accessories.sales += parseFloat(r.accy_total) || 0;
      p.accessories.gp += parseFloat(r.accy_gp) || 0;
      p.accessories.units += parseInt(r.accy_count, 10) || 0;
    });

    // ── gross profit credited (gpByEmployee's rule) ──
    var tix = await fetchAll(function () {
      return supabase.from("ticket_grades").select("id, employee_added, employee_repaired, gross_profit, date_closed")
        .gte("date_closed", mStart).lt("date_closed", addDays(mEnd, 1));
    });
    tix.forEach(function (t) {
      var repaired = String(t.employee_repaired || "").trim();
      var raw = repaired && !isSystemActor(repaired) ? repaired : t.employee_added;
      var p = P(who(raw)); if (!p) return;
      var gp = parseFloat(t.gross_profit) || 0;
      p.gp.month += gp; p.gp.tickets++;
      if (String(t.date_closed).slice(0, 10) <= rateEnd) p.gp.rate_window_gp += gp;
    });

    // ── scheduled hours ──
    var sh = await fetchAll(function () {
      return supabase.from("employee_shifts").select("id, employee_name, store, hours, date, end_time").gte("date", addDays(today, -95) < mStart ? addDays(today, -95) : mStart).lte("date", today);
    });
    sh.forEach(function (s) {
      if (s.date < mStart || s.date > mEnd) return;
      var p = P(who(s.employee_name)); if (!p) return;
      var h = parseFloat(s.hours) || 0;
      if (s.date <= today) p.hours.month += h;
      if (s.date <= rateEnd) p.hours.rate_window += h;
    });

    // ── ticket notes, last 60 days, Sale tickets excluded ──
    var notesFrom = addDays(today, -(NOTES_WINDOW - 1));
    var nt = await fetchAll(function () {
      return supabase.from("ticket_grades").select("id, ticket_number, ticket_type, employee_added, employee_repaired, raw_notes, device, date_closed, store")
        .gte("date_closed", notesFrom).lt("date_closed", addDays(today, 1));
    });
    nt.forEach(function (t) {
      if (t.ticket_type === "Sale") return;
      var repaired = String(t.employee_repaired || "").trim();
      var raw = repaired && !isSystemActor(repaired) ? repaired : t.employee_added;
      var p = P(who(raw)); if (!p) return;
      var st = noteState(t.raw_notes);
      var row = { ticket_number: t.ticket_number, date: String(t.date_closed).slice(0, 10), device: t.device || "", store: t.store };
      p.notes.total++;
      if (st === "notes") p.notes.with_notes++;
      else if (st === "none") { p.notes.none++; p.notes.tickets.push(row); }
      else { p.notes.unread++; p.notes.unread_tickets.push(row); }
    });
    Object.keys(people).forEach(function (k) {
      ["tickets", "unread_tickets"].forEach(function (f) {
        people[k].notes[f].sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      });
      // Every ticket travels (60 days is a few dozen at most): a truncated list is
      // how a panel comes to read as complete when it is not.
    });

    // ── solo closes with no cash close-out ──
    var closeoutsUnavailable = null;
    var coFrom = addDays(today, -89) > CLOSEOUT_COUNT_FROM ? addDays(today, -89) : CLOSEOUT_COUNT_FROM;
    if (coFrom <= yesterday) {
      var co = await supabase.from("cash_closeouts").select("store, business_date, closed_by").gte("business_date", coFrom).lte("business_date", yesterday);
      if (co.error) {
        if (!isMissingTable(co.error)) throw new Error("cash_closeouts: " + co.error.message);
        closeoutsUnavailable = "Cash close-outs are not set up yet.";
      } else {
        var have = {}; (co.data || []).forEach(function (c) { have[c.store + "|" + c.business_date] = c.closed_by || true; });
        var cl = await supabase.from("store_closures").select("store, closure_date");
        if (cl.error && !isMissingTable(cl.error)) throw new Error("store_closures: " + cl.error.message);
        var closed = {}; (cl.data || []).forEach(function (c) { closed[c.store + "|" + String(c.closure_date).slice(0, 10)] = true; });
        var hol = {}; [+coFrom.slice(0, 4), +yesterday.slice(0, 4)].forEach(function (y) { (holidaysFor(y) || []).forEach(function (h) { hol[h.date] = true; }); });
        var byNight = {};
        sh.forEach(function (s) {
          if (s.date < coFrom || s.date > yesterday || STORES.indexOf(s.store) < 0 || !s.end_time) return;
          (byNight[s.store + "|" + s.date] = byNight[s.store + "|" + s.date] || []).push(s);
        });
        Object.keys(byNight).forEach(function (k) {
          var list = byNight[k];
          var last = list.reduce(function (a, s) { return s.end_time > a ? s.end_time : a; }, "");
          var closers = list.filter(function (s) { return s.end_time === last; });
          if (closers.length !== 1) return;            // a shared close is not a solo close
          var p = P(who(closers[0].employee_name)); if (!p) return;
          var parts = k.split("|");
          if (closed[k] || hol[parts[1]]) return;
          p.closes.solo++;
          if (!have[k]) p.closes.missed.push({ store: parts[0], date: parts[1] });
        });
        Object.keys(people).forEach(function (n) { people[n].closes.missed.sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });
      }
    }

    // ── named reviews (the credit rule My Reviews and the queue use) ──
    var reviewsError = null;
    try {
      var lr = await supabase.from("google_listings").select("id,store,listing_type,label,is_ours,place_id");
      if (lr.error) throw new Error("google_listings: " + lr.error.message);
      var listings = dedupeListings(lr.data).listings;
      var sn = await supabase.from("google_review_snapshots").select("listing_id,captured_on,total_reviews").order("captured_on", { ascending: false }).limit(5000);
      if (sn.error) throw new Error("google_review_snapshots: " + sn.error.message);
      var it = await supabase.from("google_review_items").select("id,listing_id,rating,author,text,has_photo,posted_at,first_seen_at").limit(5000);
      if (it.error) throw new Error("google_review_items: " + it.error.message);
      var lById = {}; (listings || []).forEach(function (l) { lById[l.id] = l; });
      var totalById = {}; (sn.data || []).forEach(function (s) { if (totalById[s.listing_id] === undefined) totalById[s.listing_id] = s.total_reviews; });
      var dec = await loadCreditDecisions(supabase);
      var rows = creditRowsFor(it.data, lById, totalById, roster, storeGainsByMonth(sn.data, listings), dec.map);
      var d90 = addDays(today, -89);
      rows.forEach(function (r) {
        if (r.rating === 1) return;
        var day = r.posted_at ? String(r.posted_at).slice(0, 10) : null;
        (r.proposed_credits || []).forEach(function (c) {
          if (c.confirmation === "rejected") return;
          var p = P(c.name); if (!p) return;
          p.reviews.all_time++;
          if (r.period === period) p.reviews.month++;
          if (day && day >= d90) p.reviews.d90++;
          p.reviews.recent.push({ date: day, rating: r.rating, store: r.store, page: r.listing_label || r.listing_type, author: r.author, text: r.text ? clip(String(r.text), 240) : "" });
        });
      });
      Object.keys(people).forEach(function (n) {
        people[n].reviews.recent.sort(function (a, b) { return (a.date || "") < (b.date || "") ? 1 : -1; });
        people[n].reviews.recent = people[n].reviews.recent.slice(0, 3);
      });
    } catch (re) { reviewsError = re.message; console.error("[employee-breakdown] reviews", re.message); }

    // ── attendance, 90 days, live from WhenIWork ──
    var attendanceError = null, notTracked = [];
    try {
      var aFrom = addDays(today, -89);
      var token = await wiwToken();
      var res = await Promise.all([
        wiwGet("/shifts?start=" + aFrom + "&end=" + addDays(today, 1) + "&include_objects=true", token),
        wiwGet("/times?start=" + aFrom + "&end=" + addDays(today, 1), token),
      ]);
      var att = buildAttendance({
        shifts: res[0].shifts, users: res[0].users, locations: res[0].locations,
        times: res[1].times, punches: res[1].punches,
        from: aFrom, to: today, now: now, storeOf: storeKeyFromName,
      });
      (att.not_tracked || []).forEach(function (n) { var p = P(who(n.employee)); if (p) notTracked.push(p.name); });
      var byPerson = {};
      att.rows.forEach(function (r) {
        var nm = who(r.employee); if (!nm) return;
        (byPerson[nm] = byPerson[nm] || []).push(r);
      });
      Object.keys(people).forEach(function (n) {
        var p = people[n];
        if (notTracked.indexOf(n) >= 0) { p.attendance = { tracked: false }; return; }
        var list = byPerson[n] || [];
        var windows = {};
        ATTENDANCE_WINDOWS.forEach(function (w) {
          var since = addDays(today, -(w - 1));
          var o = { days: w, judged: 0, late: 0, no_punch: 0, minutes_late: 0, worst: 0 };
          list.forEach(function (r) {
            if (r.date < since) return;
            if (r.status === "on_time" || r.status === "late" || r.status === "no_punch" || r.status === "not_clocked_in") o.judged++;
            if (r.status === "late") { o.late++; o.minutes_late += r.minutes_late || 0; if ((r.minutes_late || 0) > o.worst) o.worst = r.minutes_late; }
            if (r.status === "no_punch") o.no_punch++;
          });
          windows[w] = o;
        });
        p.attendance = {
          tracked: true, windows: windows,
          incidents: list.filter(function (r) { return r.status === "late" || r.status === "no_punch"; })
            .map(function (r) { return { date: r.date, store: r.store, status: r.status, scheduled: r.scheduled, punched: r.punched, minutes_late: r.minutes_late, seconds_late: r.seconds_late }; })
            .slice(0, 30),
          not_clocked_in_now: list.some(function (r) { return r.status === "not_clocked_in"; }),
        };
      });
    } catch (ae) { attendanceError = ae.message; console.error("[employee-breakdown] attendance", ae.message); }

    var out = Object.keys(people).map(function (n) {
      var p = people[n];
      p.accessories = { sales: r2(p.accessories.sales), gp: r2(p.accessories.gp), units: p.accessories.units };
      p.gp = { month: r2(p.gp.month), tickets: p.gp.tickets, per_hour: p.hours.rate_window > 0 ? r2(p.gp.rate_window_gp / p.hours.rate_window) : null, rate_window_gp: r2(p.gp.rate_window_gp) };
      p.hours = { month: r2(p.hours.month), rate_window: r2(p.hours.rate_window) };
      return p;
    });

    return json({
      success: true, period: period, today: today, is_current: isCurrent,
      generated_at: now.toISOString(),
      rules: { notes_window_days: NOTES_WINDOW, late_after_min: LATE_AFTER_MIN, attendance_windows: ATTENDANCE_WINDOWS, closeouts_counted_from: CLOSEOUT_COUNT_FROM, mark_levels: MARK_LEVELS },
      gp_rate_window: { from: mStart, to: rateEnd < mStart ? null : rateEnd },
      accessories_imported_at: accImportedAt, accessories_unresolved_rows: accUnresolved,
      records_unavailable: recordsUnavailable, ops_fields_unavailable: opsFieldsUnavailable, phone_unavailable: phoneUnavailable,
      avg_pay_unavailable: avgPayUnavailable, avg_pay_days: AVG_PAY_DAYS,
      duty_keys: DUTY_KEYS,
      attendance_error: attendanceError, reviews_error: reviewsError, closeouts_unavailable: closeoutsUnavailable,
      people: out,
    });
  } catch (e) {
    console.error("[employee-breakdown]", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

// The dashboard role a set of duties calls for.
var MANAGER_DUTIES = ["inventory_manager", "advanced_repair_manager"];
function roleForDuties(duties) { return (duties || []).some(function (d) { return MANAGER_DUTIES.indexOf(d) >= 0; }) ? "manager" : "employee"; }

// Bring a person's dashboard login in line with their duties. Returns what
// happened, so the screen can say it. Never throws on "no login": that is a
// normal state (not everyone has one) and is reported, not an error.
async function syncLoginRole(name, duties) {
  var want = roleForDuties(duties);
  var ro = await supabase.from("employee_roster").select("name, store, aliases, active").eq("active", true);
  if (ro.error) throw new Error("employee_roster: " + ro.error.message);
  var map = buildResolver(ro.data || []).map;
  var du = await supabase.from("dashboard_users").select("id, name, email, role").eq("active", true);
  if (du.error) throw new Error("dashboard_users: " + du.error.message);
  var hits = (du.data || []).filter(function (u) { return u.name && resolveNamePersonish(String(u.name).trim(), map) === name; });
  if (!hits.length) return { status: "no_login", role: want };
  if (hits.length > 1) return { status: "several_logins", role: want, emails: hits.map(function (h) { return h.email; }) };
  var u = hits[0];
  if (u.role === "admin") return { status: "admin", role: "admin", email: u.email };
  if (u.role === want) return { status: "unchanged", role: want, email: u.email };
  var up = await supabase.from("dashboard_users").update({ role: want, updated_at: new Date().toISOString() }).eq("id", u.id).select("role").single();
  if (up.error) throw new Error("dashboard_users: " + up.error.message);
  return { status: "changed", from: u.role, role: want, email: u.email };
}

export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }

  var who = g.result.name || g.result.email || "admin";
  var today = localDay(new Date());
  function day(v, label, required) {
    if (v == null || v === "") { if (required) throw new Error(label + " is required."); return null; }
    var s = String(v);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(new Date(s + "T12:00:00Z"))) throw new Error(label + " must be a date.");
    if (s > today) throw new Error(label + " can't be in the future.");
    return s;
  }
  function text(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max || 200) : null; }
  async function onRoster(name) {
    var r = await supabase.from("employee_roster").select("name").eq("name", name).eq("active", true).limit(1);
    if (r.error) throw new Error("employee_roster: " + r.error.message);
    return !!(r.data && r.data.length);
  }
  function missing(err) { return json({ success: false, error: "Run " + RECORDS_MIGRATION + " in Supabase first." }, 503); }

  try {
    if (body.action === "set_record") {
      var name = String(body.name || "").trim();
      if (!name || !(await onRoster(name))) return json({ success: false, error: "No active roster row named " + name }, 404);
      var r = body.record || {};
      var payType = r.pay_type ? String(r.pay_type) : null;
      if (payType && payType !== "hourly" && payType !== "salary") return json({ success: false, error: "Pay type must be hourly or salary." }, 400);
      var rate = r.pay_rate == null || r.pay_rate === "" ? null : Number(String(r.pay_rate).replace(/[$,\s]/g, ""));
      if (rate != null && !(rate >= 0 && isFinite(rate))) return json({ success: false, error: "Pay must be a number." }, 400);
      if (rate != null && !payType) return json({ success: false, error: "Say whether the pay is hourly or salary." }, 400);
      var row = {
        employee: name,
        position: text(r.position, 80), original_position: text(r.original_position, 80),
        promoted_on: day(r.promoted_on, "Promotion date"), start_date: day(r.start_date, "Start date"),
        pay_type: rate == null ? null : payType, pay_rate: rate == null ? null : Math.round(rate * 100) / 100,
        notes: text(r.notes, 1000), updated_by: who, updated_at: new Date().toISOString(),
      };
      if (row.promoted_on && row.start_date && row.promoted_on < row.start_date) return json({ success: false, error: "Promotion date is before the start date." }, 400);
      // Store-ops fields: written only when sent.
      function has(k) { return Object.prototype.hasOwnProperty.call(r, k); }
      if (has("duties")) {
        var duties = Array.isArray(r.duties) ? r.duties.map(String) : [];
        var bad = duties.filter(function (d) { return DUTY_KEYS.indexOf(d) < 0; });
        if (bad.length) return json({ success: false, error: "Unknown duty: " + bad.join(", ") }, 400);
        row.duties = duties.filter(function (d, i) { return duties.indexOf(d) === i; });
      }
      if (has("last_raise_on")) row.last_raise_on = day(r.last_raise_on, "Last raise date");
      if (has("last_raise_amount")) {
        var ra = r.last_raise_amount == null || r.last_raise_amount === "" ? null : Number(String(r.last_raise_amount).replace(/[$,\s]/g, ""));
        if (ra != null && !(ra >= 0 && isFinite(ra))) return json({ success: false, error: "Raise must be a number." }, 400);
        row.last_raise_amount = ra == null ? null : Math.round(ra * 100) / 100;
      }
      if (has("health_care")) row.health_care = text(r.health_care, 200);
      if (has("pto")) row.pto = text(r.pto, 200);
      if (has("phone")) row.phone = text(r.phone, 40);
      if (has("work_email")) {
        var we = text(r.work_email, 120);
        if (we && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(we)) return json({ success: false, error: "That work email does not look right." }, 400);
        row.work_email = we;
      }
      if (has("home_store")) {
        var hs = text(r.home_store, 20);
        if (hs && STORES.indexOf(hs) < 0) return json({ success: false, error: "Home store must be Fishers, Bloomington or Indianapolis." }, 400);
        row.home_store = hs;
      }
      if (has("emergency_name")) row.emergency_name = text(r.emergency_name, 120);
      if (has("emergency_phone")) row.emergency_phone = text(r.emergency_phone, 40);
      if (has("emergency_relation")) row.emergency_relation = text(r.emergency_relation, 60);
      if (row.last_raise_on && row.start_date && row.last_raise_on < row.start_date) return json({ success: false, error: "Last raise is before the start date." }, 400);
      var up = await supabase.from("employee_records").upsert(row, { onConflict: "employee" }).select("*").single();
      if (up.error) {
        if (isMissingTable(up.error)) return missing();
        if (missingCol(up.error)) return json({ success: false, error: "Run " + (row.phone !== undefined ? COACH_MIGRATION + " (and " + OPS_MIGRATION + " if it has not been run)" : OPS_MIGRATION) + " in Supabase first -- the new employee fields are not there yet." }, 503);
        throw new Error(up.error.message);
      }
      var login = has("duties") ? await syncLoginRole(name, row.duties) : null;
      return json({ success: true, record: up.data, login: login });
    }

    if (body.action === "offer_letter") {
      var oname = String(body.name || "").trim();
      if (!oname || !(await onRoster(oname))) return json({ success: false, error: "No active roster row named " + oname }, 404);
      var f = body.file || {};
      if (!f.data) return json({ success: false, error: "Attach the offer letter (PDF or image)." }, 400);
      var mt = f.media_type || "application/pdf";
      if (!/pdf|png|jpe?g|webp/.test(mt)) return json({ success: false, error: "The offer letter must be a PDF or an image." }, 400);
      var buf = Buffer.from(f.data, "base64");
      if (buf.length > 10 * 1024 * 1024) return json({ success: false, error: "The file is over 10 MB." }, 400);
      var ext = /pdf/.test(mt) ? "pdf" : /jpe?g/.test(mt) ? "jpg" : /webp/.test(mt) ? "webp" : "png";
      var path = oname.replace(/[^A-Za-z0-9]+/g, "-") + "/offer-letter-" + Date.now() + "." + ext;
      var upl = await supabase.storage.from(DOCS_BUCKET).upload(path, buf, { contentType: mt, upsert: false });
      if (upl.error) {
        if (/bucket not found/i.test(upl.error.message || "")) return json({ success: false, error: "Run " + OPS_MIGRATION + " in Supabase first -- the employee-docs storage bucket is not there yet." }, 503);
        throw new Error("Could not store the offer letter: " + upl.error.message);
      }
      // Responsibilities, read by the AI. Duties only: the prompt does not ask for
      // pay, and the answer is checked to be a list of short strings.
      var resp = null, respError = null;
      var apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) respError = "Anthropic API key not configured";
      else {
        var partDoc = /pdf/.test(mt)
          ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } }
          : { type: "image", source: { type: "base64", media_type: mt, data: f.data } };
        var ask = 'This is an employment offer letter. List the job responsibilities and duties it describes, as short plain statements an employee could check their work against. Do NOT include pay, wages, bonuses, benefits, schedule or start date. Return ONLY JSON, no markdown: {"position": "the job title it offers, or null", "responsibilities": ["...", "..."]}. If the letter lists no responsibilities, return an empty list -- do not invent any.';
        var ar = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model: AI_MODEL, max_tokens: 1500, messages: [{ role: "user", content: [partDoc, { type: "text", text: ask }] }] }),
        });
        if (!ar.ok) { var aet = await ar.text(); console.error("[employee-breakdown] offer letter read", ar.status, aet.slice(0, 300)); respError = "The letter was saved, but reading it failed (" + ar.status + ")."; }
        else {
          var aj = await ar.json();
          var at = (aj.content || []).filter(function (c) { return c.type === "text"; }).map(function (c) { return c.text; }).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
          try {
            var px = JSON.parse(at);
            var respItems = (Array.isArray(px.responsibilities) ? px.responsibilities : []).filter(function (x) { return typeof x === "string" && x.trim(); }).map(function (x) { return x.trim().slice(0, 300); }).slice(0, 40);
            resp = { position: typeof px.position === "string" ? px.position.slice(0, 120) : null, items: respItems };
          } catch (e) { respError = "The letter was saved, but its responsibilities could not be read."; }
        }
      }
      var orow2 = { employee: oname, offer_letter_path: path, offer_letter_name: text(f.name, 160), offer_letter_at: new Date().toISOString(), updated_by: who, updated_at: new Date().toISOString() };
      if (resp) { orow2.responsibilities = resp; orow2.responsibilities_at = new Date().toISOString(); }
      var oup = await supabase.from("employee_records").upsert(orow2, { onConflict: "employee" }).select("*").single();
      if (oup.error) {
        await supabase.storage.from(DOCS_BUCKET).remove([path]);
        if (isMissingTable(oup.error)) return missing();
        if (missingCol(oup.error)) return json({ success: false, error: "Run " + OPS_MIGRATION + " in Supabase first." }, 503);
        throw new Error(oup.error.message);
      }
      var sgn = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, 3600);
      oup.data.offer_letter_url = sgn.data ? sgn.data.signedUrl : null;
      return json({ success: true, record: oup.data, responsibilities_error: respError });
    }

    if (body.action === "add_mark") {
      var mname = String(body.name || "").trim();
      if (!mname || !(await onRoster(mname))) return json({ success: false, error: "No active roster row named " + mname }, 404);
      var m = body.mark || {};
      if (MARK_LEVELS.indexOf(m.level) < 0) return json({ success: false, error: "Pick a level: coaching, verbal, written or final." }, 400);
      var reason = text(m.reason, 160);
      if (!reason) return json({ success: false, error: "Say what it was for — the reason is the record." }, 400);
      var ins = await supabase.from("employee_discipline").insert({
        employee: mname, mark_date: day(m.mark_date, "Date", true), level: m.level,
        reason: reason, note: text(m.note, 2000), recorded_by: who,
      }).select("*").single();
      if (ins.error) { if (isMissingTable(ins.error)) return missing(); throw new Error(ins.error.message); }
      return json({ success: true, mark: ins.data });
    }

    if (body.action === "remove_mark") {
      var id = parseInt(body.id, 10);
      if (!(id > 0)) return json({ success: false, error: "id is required" }, 400);
      var del = await supabase.from("employee_discipline").delete().eq("id", id).select("id");
      if (del.error) { if (isMissingTable(del.error)) return missing(); throw new Error(del.error.message); }
      if (!del.data || !del.data.length) return json({ success: false, error: "That mark is already gone." }, 404);
      return json({ success: true });
    }
  } catch (e) {
    var bad = /required|must be|can't be/.test(e.message);
    if (!bad) console.error("[employee-breakdown] POST", e.message);
    return json({ success: false, error: e.message }, bad ? 400 : 500);
  }

  if (body.action === "overview") {
    var apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return json({ success: false, error: "ANTHROPIC_API_KEY is not configured" }, 503);
    var facts = body.facts;
    var factsText = JSON.stringify(facts || {});
    if (!facts || factsText.length > 14000) return json({ success: false, error: "facts are missing or too large" }, 400);
    var prompt =
      "You are writing a short, fair performance read on one technician for the owner and area manager of three " +
      "CPR Cell Phone Repair stores. Use ONLY the numbers in the JSON below; never invent a figure, never estimate one, " +
      "and never mention pay or bonuses. 'rank' is 1 = best of 'of' people that month. 'pattern' fields are already " +
      "computed over the last three months -- repeat them faithfully, do not reinterpret them. Where a sample is small " +
      "(under 10 tickets or calls) say so instead of judging. Be direct and specific, praise what is genuinely strong, " +
      "and make each recommendation something a manager can do this week.\n\n" +
      "Reply with ONLY a JSON object:\n" +
      '{"headline": "one sentence, under 20 words",\n' +
      ' "strengths": ["up to 3 short points, each citing a number"],\n' +
      ' "improve": ["up to 3 short points, each citing a number"],\n' +
      ' "patterns": ["up to 3 lines like: Consistently graded best in Phone across the company (3 of 3 months)"],\n' +
      ' "this_week": ["up to 3 concrete actions"]}\n\n' +
      "DATA:\n" + factsText;
    try {
      var res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: AI_MODEL, max_tokens: 900, messages: [{ role: "user", content: prompt }] }),
      });
      var ai = await res.json();
      if (!res.ok) {
        console.error("[employee-breakdown] AI error", JSON.stringify(ai).slice(0, 300));
        return json({ success: false, error: "AI request failed: " + ((ai.error && ai.error.message) || res.status) }, 502);
      }
      var reply = ai.content && ai.content[0] ? ai.content[0].text : "";
      var parsed;
      try { parsed = JSON.parse(reply.replace(/```json|```/g, "").trim()); }
      catch (pe) { console.error("[employee-breakdown] unparseable", reply.slice(0, 300)); return json({ success: false, error: "The AI reply was not in the expected shape — try again." }, 502); }
      function list(x) { return Array.isArray(x) ? x.map(String).slice(0, 3) : []; }
      return json({
        success: true, generated_at: new Date().toISOString(), model: AI_MODEL,
        headline: String(parsed.headline || ""), strengths: list(parsed.strengths), improve: list(parsed.improve),
        patterns: list(parsed.patterns), this_week: list(parsed.this_week),
      });
    } catch (e) {
      console.error("[employee-breakdown] overview", e.message);
      return json({ success: false, error: e.message }, 500);
    }
  }

  return json({ success: false, error: "unknown action: " + body.action }, 400);
}
