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
//   ticket notes            ticket_grades.notes_score, Sale tickets excluded
//   solo closes             last shift to end at a store that day, vs cash_closeouts
// Scores, ranks and calls come from /api/dialpad/scorecard in the browser, which
// is the scorecard itself -- a second copy here would be a second rule.
//
// GET  ?period=YYYY-MM
// POST { action: "set_start_date", name, start_date: "YYYY-MM-DD" | null }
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

export const dynamic = "force-dynamic";

var STORES = ["fishers", "bloomington", "indianapolis"];
var NOTES_BELOW = 40;          // Matt: "less than 40 on audit score for tickets"
var NOTES_WINDOW = 60;         // days
var ATTENDANCE_WINDOWS = [30, 60, 90];
// Close-outs began 2026-12-02; that first night nobody had been shown the page,
// so a "missed" close-out is only counted from the 3rd.
var CLOSEOUT_COUNT_FROM = "2026-12-03";
var START_DATE_MIGRATION = "sql/migration_roster_start_date.sql";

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
function isMissingColumn(err) {
  if (!err) return false;
  var c = String(err.code || ""), m = String(err.message || "").toLowerCase();
  return c === "42703" || c === "PGRST204" || (m.indexOf("column") >= 0 && (m.indexOf("does not exist") >= 0 || m.indexOf("could not find") >= 0));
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
    // ── roster (select * so start_date is read when the migration has run) ──
    var ro = await supabase.from("employee_roster").select("*").eq("active", true).order("name");
    if (ro.error) throw new Error("employee_roster: " + ro.error.message);
    var roster = ro.data || [];
    var startDateSupported = roster.length ? Object.prototype.hasOwnProperty.call(roster[0], "start_date") : false;
    var map = buildResolver(roster).map;
    function who(raw) {
      if (!raw || isSystemActor(raw)) return null;
      return resolveNamePersonish(String(raw).trim(), map) || null;
    }
    var people = {};
    roster.forEach(function (r) {
      people[r.name] = {
        name: r.name, store: r.store, role: r.role || "", bonus_eligible: r.bonus_eligible !== false,
        start_date: startDateSupported ? (r.start_date || null) : null,
        accessories: { sales: 0, gp: 0, units: 0 },
        gp: { month: 0, tickets: 0, rate_window_gp: 0 },
        hours: { month: 0, rate_window: 0 },
        notes: { below: 0, graded: 0, tickets: [] },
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
      return supabase.from("ticket_grades").select("id, ticket_number, ticket_type, employee_added, employee_repaired, notes_score, device, date_closed, store")
        .gte("date_closed", notesFrom).lt("date_closed", addDays(today, 1)).not("notes_score", "is", null);
    });
    nt.forEach(function (t) {
      if (t.ticket_type === "Sale") return;
      var repaired = String(t.employee_repaired || "").trim();
      var raw = repaired && !isSystemActor(repaired) ? repaired : t.employee_added;
      var p = P(who(raw)); if (!p) return;
      p.notes.graded++;
      if (Number(t.notes_score) < NOTES_BELOW) {
        p.notes.below++;
        p.notes.tickets.push({ ticket_number: t.ticket_number, date: String(t.date_closed).slice(0, 10), score: Number(t.notes_score), device: t.device || "", store: t.store });
      }
    });
    Object.keys(people).forEach(function (k) {
      people[k].notes.tickets.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      people[k].notes.tickets = people[k].notes.tickets.slice(0, 15);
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
      rules: { notes_below: NOTES_BELOW, notes_window_days: NOTES_WINDOW, late_after_min: LATE_AFTER_MIN, attendance_windows: ATTENDANCE_WINDOWS, closeouts_counted_from: CLOSEOUT_COUNT_FROM },
      gp_rate_window: { from: mStart, to: rateEnd < mStart ? null : rateEnd },
      accessories_imported_at: accImportedAt, accessories_unresolved_rows: accUnresolved,
      start_date_supported: startDateSupported, start_date_migration: startDateSupported ? null : START_DATE_MIGRATION,
      attendance_error: attendanceError, reviews_error: reviewsError, closeouts_unavailable: closeoutsUnavailable,
      people: out,
    });
  } catch (e) {
    console.error("[employee-breakdown]", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }

  if (body.action === "set_start_date") {
    var name = String(body.name || "").trim();
    var sd = body.start_date == null || body.start_date === "" ? null : String(body.start_date);
    if (!name) return json({ success: false, error: "name is required" }, 400);
    if (sd !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(sd) || sd > localDay(new Date()))) return json({ success: false, error: "Start date must be a real day, not in the future." }, 400);
    var up = await supabase.from("employee_roster").update({ start_date: sd }).eq("name", name).eq("active", true).select("name, start_date");
    if (up.error) {
      if (isMissingColumn(up.error)) return json({ success: false, error: "Run " + START_DATE_MIGRATION + " in Supabase first." }, 503);
      return json({ success: false, error: up.error.message }, 500);
    }
    if (!up.data || !up.data.length) return json({ success: false, error: "No active roster row named " + name }, 404);
    return json({ success: true, person: up.data[0] });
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
