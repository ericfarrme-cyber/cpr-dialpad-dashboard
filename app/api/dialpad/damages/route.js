// Tech damages (Matt's Tech Damage Policy; Eric, 2026-12-30: "build it, tracking
// only for January").
//
// WHERE THE DATA COMES FROM. RepairQ has no API. The Chrome extension's "Sweep
// damages" reads Inventory Usage Detail > Damaged for a store and month, follows each
// line to the damaged unit, and reads the unit's change log: who marked it Damaged,
// when, the ticket, the raw cost and the note. The extension only READS RepairQ and
// keeps the result; this route receives it from the dashboard page (action
// "import"), under the signed-in person's own session. No new secret exists.
//
// A line the sweep cannot trace to a unit (RepairQ lists units only for the store
// the session is set to, and some lines have no unit at all) is still saved with the
// report's cost and no technician, so a store's rows always add up to RepairQ's own
// total. damage_sweeps keeps that total so the screen can prove it.
//
// WHO. Review (decide, add, share): admins and the Advanced Repair Manager for any
// store; another manager (the Inventory Managers) for their own store. A technician
// sees only their own damages, and only once shared; they may dispute within 3 days.
// The Area Manager (admin) rules on disputes.
//
// TRACKING ONLY. Nothing here changes pay (lib/tech-damages.js PAY_EFFECT_FROM).
//
// GET  ?action=list&period=YYYY-MM&store=     review screen
// GET  ?action=mine&period=YYYY-MM[&name=]    the technician's own, shared rows (name: admin view-as)
// POST {action:"import", sweep:{period, store, report:{lines, qty, total}, items:[...], untraced:[...]}}
// POST {action:"decide", id, technician, decision, exclude_reason, note}
// POST {action:"add_manual", period, store, catalog_item, cost, ticket_number, technician, note}
// POST {action:"share", period, store}
// POST {action:"dispute", id, text}
// POST {action:"rule", id, status, ruling}                                 admin
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { isMissingTable } from "@/lib/constants";
import { buildResolver, resolveNamePersonish } from "@/lib/roster-resolver";
import { callerDuties } from "@/lib/duties-server";
import { autoDecide, noteNames, totalsByTech, parseRqTime, disputeOpen, EXCLUDE_REASONS, BRACKETS, PAY_EFFECT_FROM, DISPUTE_DAYS, SMALL_PART_MAX } from "@/lib/tech-damages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

var MIGRATION = "sql/migration_tech_damages.sql";
var STORES = ["fishers", "bloomington", "indianapolis"];
var ALL = ["admin", "manager", "employee"];

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function txt(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max || 300) : null; }
function money(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^\d.\-]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : null; }
function notCfg() { return json({ success: false, error: "Run " + MIGRATION + " in Supabase first.", not_configured: MIGRATION }, 503); }
function isPeriod(p) { return /^\d{4}-\d{2}$/.test(String(p || "")); }
function indyMonth() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }).slice(0, 7); }

var canSeeAll = function (who) { return who.role === "admin" || who.duties.indexOf("advanced_repair_manager") >= 0; };
var canReview = function (who, store) { return canSeeAll(who) || (who.role === "manager" && who.store === store); };

async function rosterMap() {
  var r = await supabase.from("employee_roster").select("name, store, aliases, active, bonus_eligible").eq("active", true).order("name");
  if (r.error) throw new Error("employee_roster: " + r.error.message);
  return { list: r.data || [], map: buildResolver(r.data || []).map };
}
function resolve(name, map) { return name ? resolveNamePersonish(String(name).trim(), map) : null; }

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ALL });
  if (!g.authorized) return g.response;
  var sp = new URL(request.url).searchParams;
  var action = sp.get("action") || "list";
  var period = isPeriod(sp.get("period")) ? sp.get("period") : indyMonth();
  try {
    var who = await callerDuties(supabase, g.result);
    var base = { success: true, period: period, pay_effect_from: PAY_EFFECT_FROM, brackets: BRACKETS.map(function (b) { return { from: b.from, to: b.to === Infinity ? null : b.to, lost: b.lost }; }), exclude_reasons: EXCLUDE_REASONS, dispute_days: DISPUTE_DAYS, small_part_max: SMALL_PART_MAX };

    if (action === "mine") {
      // An admin using "View as employee" sees that person's view (read-only).
      if (g.result.role === "admin" && sp.get("name")) {
        var vm = await rosterMap();
        var vn = resolve(sp.get("name"), vm.map);
        if (vn) who = Object.assign({}, who, { name: vn });
      }
      if (!who.name) return json(Object.assign(base, { rows: [], totals: null, me: null, note: "Your login is not linked to a person on the roster." }));
      var m = await supabase.from("tech_damages").select("*").eq("technician", who.name).eq("period", period).not("shared_at", "is", null).eq("gone_from_report", false).order("damaged_on", { ascending: false });
      if (m.error) { if (isMissingTable(m.error)) return json(Object.assign(base, { rows: [], not_configured: MIGRATION })); throw new Error(m.error.message); }
      var now = new Date();
      var mine = (m.data || []).map(function (r) { return Object.assign(r, { can_dispute: r.decision === "counts" && !r.dispute_status && disputeOpen(r.shared_at, now) }); });
      return json(Object.assign(base, { me: who.name, rows: mine, totals: totalsByTech(mine)[0] || null }));
    }

    if (action !== "list") return json({ success: false, error: "unknown action: " + action }, 400);
    var asked = STORES.indexOf(sp.get("store")) >= 0 ? sp.get("store") : null;
    var store = canSeeAll(who) ? (asked || who.store || "fishers") : who.store;
    if (!store || !canReview(who, store)) return json({ success: false, error: "Tech damages are reviewed by the store's inventory manager, the Advanced Repair Manager and admins." }, 403);

    var q = await supabase.from("tech_damages").select("*").eq("period", period).eq("store", store).order("damaged_on", { ascending: false }).order("id", { ascending: false });
    if (q.error) { if (isMissingTable(q.error)) return json(Object.assign(base, { store: store, rows: [], not_configured: MIGRATION, can_see_all: canSeeAll(who) })); throw new Error(q.error.message); }
    var sw = await supabase.from("damage_sweeps").select("*").eq("period", period).eq("store", store).order("swept_at", { ascending: false }).limit(1);
    if (sw.error && !isMissingTable(sw.error)) throw new Error("damage_sweeps: " + sw.error.message);
    var rm = await rosterMap();
    // Who the RepairQ note names, besides whoever marked it ("damaged by Luke on install").
    var rows = (q.data || []).map(function (r) { return Object.assign(r, { note_names: noteNames(r.note, rm.list).filter(function (n) { return n !== r.damaged_by_name; }) }); });
    var live = rows.filter(function (r) { return !r.gone_from_report; });
    var sum = Math.round(live.reduce(function (a, r) { return a + Number(r.cost || 0); }, 0) * 100) / 100;
    var sweep = sw.data && sw.data[0] ? sw.data[0] : null;
    var manualSum = Math.round(live.filter(function (r) { return r.source === "manual"; }).reduce(function (a, r) { return a + Number(r.cost || 0); }, 0) * 100) / 100;
    var noBonus = {}; rm.list.forEach(function (r) { if (r.bonus_eligible === false) noBonus[r.name] = true; });
    var totals = totalsByTech(live).map(function (t) { return Object.assign(t, { no_tech_bonus: !!noBonus[t.technician] }); });
    return json(Object.assign(base, {
      store: store, can_see_all: canSeeAll(who), can_rule: who.role === "admin", me: who.name,
      rows: rows, totals: totals, sweep: sweep,
      reconcile: sweep ? { report_total: Number(sweep.report_total), swept_total: Math.round((sum - manualSum) * 100) / 100, manual_total: manualSum, matches: Math.abs((sum - manualSum) - Number(sweep.report_total)) < 0.01 } : null,
      roster: rm.list.map(function (r) { return { name: r.name, store: r.store, no_tech_bonus: r.bonus_eligible === false }; }),
      counts: { total: live.length, decided: live.filter(function (r) { return r.decision; }).length, pending: live.filter(function (r) { return !r.decision; }).length, gone: rows.length - live.length, open_disputes: rows.filter(function (r) { return r.dispute_status === "open"; }).length, shared: live.filter(function (r) { return r.shared_at; }).length },
    }));
  } catch (e) {
    console.error("[damages] GET", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ALL });
  if (!g.authorized) return g.response;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
  try {
    var who = await callerDuties(supabase, g.result);
    var by = who.name || g.result.name || g.result.email;
    var act = body.action;
    var nowIso = new Date().toISOString();

    if (act === "import") return await importSweep(body.sweep || {}, who, by);

    if (act === "decide" || act === "dispute" || act === "rule") {
      var id = parseInt(body.id, 10);
      var cur = await supabase.from("tech_damages").select("*").eq("id", id).maybeSingle();
      if (cur.error) { if (isMissingTable(cur.error)) return notCfg(); throw new Error(cur.error.message); }
      if (!cur.data) return json({ success: false, error: "That damage no longer exists." }, 404);
      var row = cur.data;

      if (act === "decide") {
        if (!canReview(who, row.store)) return json({ success: false, error: "Only this store's inventory manager, the ARM or an admin can decide a damage." }, 403);
        var rm = await rosterMap();
        var tech = body.technician ? resolve(body.technician, rm.map) : null;
        if (body.technician && !tech) return json({ success: false, error: "No one on the roster is called " + body.technician + "." }, 400);
        var decision = body.decision === "counts" || body.decision === "excluded" ? body.decision : null;
        if (decision === "counts" && !tech) return json({ success: false, error: "Pick the technician it counts against." }, 400);
        var reason = decision === "excluded" ? (EXCLUDE_REASONS[body.exclude_reason] ? body.exclude_reason : null) : null;
        if (decision === "excluded" && !reason) return json({ success: false, error: "Say why it doesn't count." }, 400);
        var upd = { technician: tech, decision: decision, exclude_reason: reason, decision_note: txt(body.note, 500), decided_by: (decision || tech) ? by : null, decided_at: (decision || tech) ? nowIso : null, updated_at: nowIso };
        var u = await supabase.from("tech_damages").update(upd).eq("id", id).select("*").single();
        if (u.error) throw new Error(u.error.message);
        return json({ success: true, row: u.data });
      }
      if (act === "dispute") {
        if (!who.name || row.technician !== who.name) return json({ success: false, error: "You can only dispute a damage counted against you." }, 403);
        if (row.decision !== "counts") return json({ success: false, error: "This one doesn't count against you." }, 400);
        if (row.dispute_status) return json({ success: false, error: "You've already disputed this one." }, 400);
        if (!disputeOpen(row.shared_at)) return json({ success: false, error: "The " + DISPUTE_DAYS + "-day window to dispute this has closed." }, 400);
        var t = txt(body.text, 2000);
        if (!t) return json({ success: false, error: "Say why you disagree — the dispute has to be in writing." }, 400);
        var d = await supabase.from("tech_damages").update({ dispute_text: t, disputed_at: nowIso, disputed_by: who.name, dispute_status: "open", updated_at: nowIso }).eq("id", id).select("*").single();
        if (d.error) throw new Error(d.error.message);
        return json({ success: true, row: d.data });
      }
      // rule
      if (who.role !== "admin") return json({ success: false, error: "The Area Manager rules on disputes." }, 403);
      if (row.dispute_status !== "open") return json({ success: false, error: "There's no open dispute on this damage." }, 400);
      var status = body.status === "upheld" || body.status === "rejected" ? body.status : null;
      if (!status) return json({ success: false, error: "Uphold or reject the dispute." }, 400);
      var ruling = txt(body.ruling, 1000);
      if (!ruling) return json({ success: false, error: "Write the ruling — it goes back to the technician." }, 400);
      var rr = { dispute_status: status, dispute_ruling: ruling, dispute_ruled_by: by, dispute_ruled_at: nowIso, updated_at: nowIso };
      if (status === "upheld") Object.assign(rr, { decision: "excluded", exclude_reason: "other", decision_note: "Dispute upheld: " + ruling, decided_by: by, decided_at: nowIso });
      var ru = await supabase.from("tech_damages").update(rr).eq("id", id).select("*").single();
      if (ru.error) throw new Error(ru.error.message);
      return json({ success: true, row: ru.data });
    }

    if (act === "add_manual") {
      var st = STORES.indexOf(body.store) >= 0 ? body.store : null;
      if (!st || !canReview(who, st)) return json({ success: false, error: "Only this store's inventory manager, the ARM or an admin can add a damage." }, 403);
      if (!isPeriod(body.period)) return json({ success: false, error: "Pick the month." }, 400);
      var item = txt(body.catalog_item, 300), cost = money(body.cost);
      if (!item) return json({ success: false, error: "Say which part was damaged." }, 400);
      if (cost == null || cost < 0) return json({ success: false, error: "Enter the part's raw cost (no shipping)." }, 400);
      var rm2 = await rosterMap();
      var tech2 = body.technician ? resolve(body.technician, rm2.map) : null;
      var ins = await supabase.from("tech_damages").insert({ period: body.period, store: st, catalog_item: item, cost: cost, ticket_number: txt(body.ticket_number, 20), technician: tech2, note: txt(body.note, 1000), source: "manual", traced: false, decision: tech2 ? "counts" : null, decided_by: tech2 ? by : null, decided_at: tech2 ? nowIso : null, damaged_on: nowIso.slice(0, 10) }).select("*").single();
      if (ins.error) { if (isMissingTable(ins.error)) return notCfg(); throw new Error(ins.error.message); }
      return json({ success: true, row: ins.data });
    }

    if (act === "share") {
      var s2 = STORES.indexOf(body.store) >= 0 ? body.store : null;
      if (!s2 || !canReview(who, s2) || !isPeriod(body.period)) return json({ success: false, error: "Only this store's inventory manager, the ARM or an admin can share totals." }, 403);
      var sh = await supabase.from("tech_damages").update({ shared_at: nowIso, updated_at: nowIso }).eq("period", body.period).eq("store", s2).is("shared_at", null).not("decision", "is", null).not("technician", "is", null).eq("gone_from_report", false).select("id");
      if (sh.error) { if (isMissingTable(sh.error)) return notCfg(); throw new Error(sh.error.message); }
      var left = await supabase.from("tech_damages").select("id", { count: "exact", head: true }).eq("period", body.period).eq("store", s2).is("decision", null).eq("gone_from_report", false);
      return json({ success: true, shared: (sh.data || []).length, still_undecided: left.count || 0 });
    }

    return json({ success: false, error: "unknown action: " + act }, 400);
  } catch (e) {
    console.error("[damages] POST", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

// ── import a sweep ────────────────────────────────────────────────────────────────
// Re-running is safe: a traced unit is keyed on RepairQ's unit id, an untraced line
// on period|store|item|n. Raw fields refresh; a person's decision is never
// overwritten. A row from an earlier sweep of the same store and month that this
// sweep no longer finds is flagged gone_from_report, not deleted.
async function importSweep(s, who, by) {
  var period = isPeriod(s.period) ? s.period : null;
  var store = STORES.indexOf(s.store) >= 0 ? s.store : null;
  if (!period || !store) return json({ success: false, error: "The sweep has no store or month." }, 400);
  if (!canReview(who, store)) return json({ success: false, error: "Only " + store + "'s inventory manager, the ARM or an admin can import its damages." }, 403);
  var rep = s.report || {};
  var reportTotal = money(rep.total), reportLines = parseInt(rep.lines, 10), reportQty = parseInt(rep.qty, 10);
  if (reportTotal == null || !(reportLines >= 0)) return json({ success: false, error: "The sweep is missing RepairQ's report total." }, 400);
  var items = Array.isArray(s.items) ? s.items.slice(0, 500) : [];
  var untraced = Array.isArray(s.untraced) ? s.untraced.slice(0, 500) : [];

  var rm = await rosterMap();
  var tickets = items.map(function (i) { return txt(i.ticket_number, 20); }).filter(Boolean);
  var repairers = {};
  if (tickets.length) {
    var tg = await supabase.from("ticket_grades").select("ticket_number, employee_repaired, employee_added").in("ticket_number", tickets);
    if (tg.error) throw new Error("ticket_grades: " + tg.error.message);
    (tg.data || []).forEach(function (t) { repairers[t.ticket_number] = resolve(t.employee_repaired || t.employee_added, rm.map); });
  }

  var ex = await supabase.from("tech_damages").select("*").eq("period", period).eq("store", store).eq("source", "sweep");
  if (ex.error) { if (isMissingTable(ex.error)) return notCfg(); throw new Error(ex.error.message); }
  var byUnit = {}, byKey = {};
  (ex.data || []).forEach(function (r) { if (r.unit_id) byUnit[r.unit_id] = r; if (r.line_key) byKey[r.line_key] = r; });
  var seen = {}, inserted = 0, refreshed = 0, nowIso = new Date().toISOString();

  var eligibleSet = {};
  rm.list.forEach(function (p) { if (p.bonus_eligible !== false) eligibleSet[p.name] = true; });
  function first(raw, decideWith) {
    return autoDecide(raw, decideWith.actor, decideWith.repairer, { named: noteNames(raw.note, rm.list), eligible: function (n) { return !!eligibleSet[n]; } });
  }
  async function save(raw, existing, decideWith) {
    if (existing) {
      seen[existing.id] = true;
      var patch = Object.assign({}, raw, { gone_from_report: false, updated_at: nowIso });
      // A row no person has touched (decided_by empty or "auto") takes the current
      // first pass again, so a rule fix reaches rows already imported. Anything a
      // person set is never changed.
      if ((!existing.decided_by || existing.decided_by === "auto") && !existing.shared_at) {
        var ad0 = first(raw, decideWith);
        Object.assign(patch, { technician: ad0.technician, decision: ad0.decision, exclude_reason: ad0.exclude_reason || null, decided_by: ad0.decided_by, decided_at: ad0.decided_by ? (existing.decided_at || nowIso) : null });
      }
      var u = await supabase.from("tech_damages").update(patch).eq("id", existing.id);
      if (u.error) throw new Error(u.error.message);
      refreshed++;
      return;
    }
    var ad = first(raw, decideWith);
    var ins = await supabase.from("tech_damages").insert(Object.assign({}, raw, { period: period, store: store, source: "sweep", technician: ad.technician, decision: ad.decision, exclude_reason: ad.exclude_reason || null, decided_by: ad.decided_by, decided_at: ad.decided_by ? nowIso : null })).select("id").single();
    if (ins.error) throw new Error(ins.error.message);
    seen[ins.data.id] = true;
    inserted++;
  }

  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var unit = txt(it.unit_id, 30);
    if (!unit) continue;
    var tm = parseRqTime(it.damaged_at);
    var tk = txt(it.ticket_number, 20);
    var actor = resolve(it.damaged_by, rm.map);
    var raw = {
      unit_id: unit, catalog_item: txt(it.catalog_item, 300) || "(unnamed part)", item_type: txt(it.item_type, 60),
      cost: money(it.cost) || 0, ticket_number: tk, damaged_by: txt(it.damaged_by, 80), damaged_by_name: actor,
      ticket_repaired_by: tk ? (repairers[tk] || null) : null, damaged_on: tm.date, damaged_time: tm.time,
      note: txt(it.note, 1000), traced: true,
    };
    await save(raw, byUnit[unit], { actor: actor, repairer: raw.ticket_repaired_by });
  }
  for (var j = 0; j < untraced.length; j++) {
    var ut = untraced[j];
    var name = txt(ut.catalog_item, 300) || "(unnamed part)";
    var n = Math.max(1, Math.min(50, parseInt(ut.qty, 10) || 1));
    var each = money(ut.cost_each);
    for (var k = 1; k <= n; k++) {
      var key = period + "|" + store + "|" + name + "|" + k;
      var raw2 = { line_key: key, catalog_item: name, item_type: txt(ut.item_type, 60), cost: each == null ? 0 : each, traced: false };
      await save(raw2, byKey[key], { actor: null, repairer: null });
    }
  }
  var gone = (ex.data || []).filter(function (r) { return !seen[r.id] && !r.gone_from_report; }).map(function (r) { return r.id; });
  if (gone.length) {
    var gu = await supabase.from("tech_damages").update({ gone_from_report: true, updated_at: nowIso }).in("id", gone);
    if (gu.error) throw new Error(gu.error.message);
  }
  var tracedN = items.filter(function (x) { return x.unit_id; }).length;
  var untracedN = untraced.reduce(function (a, x) { return a + Math.max(1, parseInt(x.qty, 10) || 1); }, 0);
  var sw = await supabase.from("damage_sweeps").insert({ period: period, store: store, report_lines: reportLines, report_qty: reportQty || 0, report_total: reportTotal, traced: tracedN, untraced: untracedN, swept_by: txt(s.swept_by, 80) || by, swept_at: s.swept_at && !isNaN(new Date(s.swept_at)) ? s.swept_at : nowIso, details: { imported_by: by, extension_version: txt(s.extension_version, 20), location_name: txt(s.location_name, 60) } });
  if (sw.error) throw new Error("damage_sweeps: " + sw.error.message);
  return json({ success: true, inserted: inserted, refreshed: refreshed, marked_gone: gone.length, traced: tracedN, untraced: untracedN, report_total: reportTotal });
}
