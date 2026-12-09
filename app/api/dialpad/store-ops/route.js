// Store operations (Matt, 2026-12-09 "Additional Dashboard Changes").
//
//   store details        store_info: phone + email per store (Store Breakdown).
//   inventory reports    the Inventory Manager's damage/shrinkage screenshot, due
//                        every 14 days per store. Read by extract-shrinkage (nothing
//                        new reads the image); saved here with the screenshot.
//                        Seen by the Advanced Repair Manager and the Area Manager on
//                        the Morning Brief -- a notice, not an email.
//   store expenses       supplies/tools a store buys, against a monthly budget set
//                        by LAST month's P&L net profit (lib/store-ops.js). Going
//                        over needs the Area Manager or the Advanced Repair Manager.
//
// GET  ?action=store_info                          any signed-in role
// GET  ?action=my_tasks[&store=]                    any signed-in role: duties, due
//                                                   report, budget, this month's spend
// GET  ?action=overview                            admin/manager/ARM: every store's
//                                                   report state, budget, spend, queue
// POST {action:"set_store_info", store, phone, email}                       admin
// POST {action:"save_inventory_report", store, report:{...}, screenshot}    IM/ARM/admin/manager
// POST {action:"read_receipt", image}                                       any signed-in
// POST {action:"add_expense", store, expense:{...}, receipt}                 IM/ARM/admin/manager
// POST {action:"decide_expense", id, decision, note}                         admin or ARM
// POST {action:"delete_expense", id}                                         who entered it (undecided) or admin
//
// All new tables: a missing one degrades with `not_configured` naming the
// migration, everything else is loud (lib/constants isMissingTable).
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { AI_MODEL, isMissingTable } from "@/lib/constants";
import { compute } from "@/lib/pnl";
import { DUTIES, budgetFor, BUDGET_TIERS, priorMonth, inventoryDue, needsApproval, INVENTORY_REPORT_EVERY_DAYS } from "@/lib/store-ops";
import { callerDuties } from "@/lib/duties-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

var STORES = ["fishers", "bloomington", "indianapolis"];
var BUCKET = "store-ops";
var MIGRATION = "sql/migration_store_ops.sql";
var ALL_ROLES = ["admin", "manager", "employee"];

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function notConfigured() { return json({ success: true, not_configured: true, migration: MIGRATION }); }
function missingCol(e) { return e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the '.*' column/i.test(e.message || "")); }
function gone(e) { return isMissingTable(e) || missingCol(e); }
function money(v) {
  if (v === null || v === undefined || v === "") return null;
  var n = Number(String(v).replace(/[$,\s]/g, ""));
  return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
function text(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max || 200) : null; }
function indyToday() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function ymOf(d) { return String(d).slice(0, 7); }
function monthEnd(ym) {
  var y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  return ym + "-" + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0");
}

async function upload(store, kind, file) {
  if (!file || !file.data) return null;
  var mt = file.media_type || "image/png";
  var ext = /pdf/.test(mt) ? "pdf" : /jpe?g/.test(mt) ? "jpg" : /webp/.test(mt) ? "webp" : "png";
  var path = store + "/" + kind + "/" + indyToday() + "-" + Date.now() + "." + ext;
  var buf = Buffer.from(file.data, "base64");
  if (buf.length > 8 * 1024 * 1024) throw new Error("The file is too large (over 8 MB).");
  var up = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: mt, upsert: false });
  if (up.error) {
    if (/bucket not found/i.test(up.error.message || "")) { var e = new Error("not configured"); e.notConfigured = true; throw e; }
    throw new Error("Could not save the " + kind + " file: " + up.error.message);
  }
  return path;
}
async function signed(path) {
  if (!path) return null;
  var r = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return r.data ? r.data.signedUrl : null;
}

// Budget for a store this month: tier from the last CLOSED month's P&L net
// profit, computed by the same compute() the P&L statement uses. Revenue is
// entered some days after a month closes (on 2026-12-09 November held payroll
// but no revenue), so a store whose last month is not entered yet falls back to
// the month before -- up to three back -- and says which month it used. A month
// with no revenue entered is never read as a month the store lost money in.
async function budgetsFor(ym) {
  var tries = [priorMonth(ym), priorMonth(priorMonth(ym)), priorMonth(priorMonth(priorMonth(ym)))];
  var r = await supabase.from("profitability").select("*").in("period", tries);
  if (r.error) throw new Error("profitability: " + r.error.message);
  var out = {};
  STORES.forEach(function (s) {
    for (var i = 0; i < tries.length; i++) {
      var row = (r.data || []).find(function (x) { return x.store === s && x.period === tries[i]; });
      var entered = row && (Number(row.repair_revenue) > 0 || Number(row.accessory_revenue) > 0);
      if (!entered) continue;
      var net = Math.round(compute(row).netProfit * 100) / 100;
      var t = budgetFor(net);
      out[s] = { store: s, basis_period: tries[i], expected_period: tries[0], fallback: i > 0, net_profit: net, budget: t.budget, tier: t.label };
      return;
    }
    out[s] = { store: s, basis_period: null, expected_period: tries[0], net_profit: null, budget: null, tier: null, why: "No P&L with revenue entered for this store in the last three months." };
  });
  return out;
}

async function expensesFor(ym, store) {
  var q = supabase.from("store_expenses").select("*").gte("spent_on", ym + "-01").lte("spent_on", monthEnd(ym)).order("spent_on", { ascending: false });
  if (store) q = q.eq("store", store);
  var r = await q;
  if (r.error) throw r.error;
  return r.data || [];
}
function spentOf(rows, store) {
  return Math.round(rows.filter(function (x) { return x.store === store && x.decision !== "declined"; })
    .reduce(function (a, x) { return a + Number(x.amount || 0); }, 0) * 100) / 100;
}

async function latestReports() {
  var r = await supabase.from("inventory_reports").select("*").order("created_at", { ascending: false }).limit(120);
  if (r.error) throw r.error;
  return r.data || [];
}
function reportState(reports, store, now) {
  var mine = reports.filter(function (x) { return x.store === store; });
  var last = mine[0] || null;
  return Object.assign({ store: store, last: last ? { id: last.id, created_at: last.created_at, uploaded_by: last.uploaded_by, period_shown: last.period_shown, damaged: Number(last.damaged), shrinkage: Number(last.shrinkage), voided: Number(last.voided) } : null, count: mine.length }, inventoryDue(last ? last.created_at : null, now));
}

function canApprove(who) { return who.role === "admin" || who.duties.indexOf("advanced_repair_manager") >= 0; }
function canSeeAll(who) { return who.role === "admin" || who.role === "manager" || who.duties.indexOf("advanced_repair_manager") >= 0; }
// Inventory work for a store: its Inventory Manager, the ARM, managers, admins.
function canWorkStore(who, store) {
  if (who.role === "admin" || who.role === "manager") return true;
  if (who.duties.indexOf("advanced_repair_manager") >= 0) return true;
  return who.duties.indexOf("inventory_manager") >= 0 && who.store === store;
}

// ── GET ─────────────────────────────────────────────────────────────────────
export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ALL_ROLES });
  if (!g.authorized) return g.response;
  var sp = new URL(request.url).searchParams;
  var action = sp.get("action") || "my_tasks";
  try {
    if (action === "store_info") {
      var si = await supabase.from("store_info").select("*");
      if (si.error) { if (gone(si.error)) return notConfigured(); throw new Error(si.error.message); }
      return json({ success: true, stores: si.data || [] });
    }

    var who = await callerDuties(supabase, g.result);
    var now = new Date();
    var ym = sp.get("period") && /^\d{4}-\d{2}$/.test(sp.get("period")) ? sp.get("period") : indyToday().slice(0, 7);
    var budgets = await budgetsFor(ym);
    var base = {
      success: true, period: ym, me: { name: who.name, store: who.store, role: who.role, duties: who.duties },
      duty_labels: DUTIES, tiers: BUDGET_TIERS.map(function (t) { return { budget: t.budget, label: t.label }; }),
      report_every_days: INVENTORY_REPORT_EVERY_DAYS, can_approve: canApprove(who), can_see_all: canSeeAll(who),
      records_unavailable: who.records_unavailable,
    };

    var reports, expenses;
    try { reports = await latestReports(); expenses = await expensesFor(ym, null); }
    catch (e) { if (gone(e)) return json(Object.assign(base, { not_configured: true, migration: MIGRATION, budgets: budgets })); throw new Error(e.message); }

    if (action === "my_tasks") {
      // Only someone who covers every store may look at another store's tasks.
      var store = canSeeAll(who) && sp.get("store") && STORES.indexOf(sp.get("store")) >= 0 ? sp.get("store") : who.store;
      var out = Object.assign(base, { store: store });
      if (store) {
        out.report = reportState(reports, store, now);
        out.recent_reports = reports.filter(function (x) { return x.store === store; }).slice(0, 6);
        out.budget = budgets[store];
        out.expenses = expenses.filter(function (x) { return x.store === store; });
        out.spent = spentOf(expenses, store);
        out.can_work_store = canWorkStore(who, store);
      }
      for (var i = 0; i < (out.recent_reports || []).length; i++) out.recent_reports[i].screenshot_url = await signed(out.recent_reports[i].screenshot_path);
      for (var j = 0; j < (out.expenses || []).length; j++) out.expenses[j].receipt_url = await signed(out.expenses[j].receipt_path);
      if (out.can_approve) out.waiting = expenses.filter(function (x) { return x.needs_approval && !x.decision; });
      return json(out);
    }

    if (action === "overview") {
      if (!canSeeAll(who)) return json({ success: false, error: "Admins, managers and the Advanced Repair Manager only." }, 403);
      var stores = STORES.map(function (s) {
        return { store: s, report: reportState(reports, s, now), budget: budgets[s], spent: spentOf(expenses, s),
          waiting: expenses.filter(function (x) { return x.store === s && x.needs_approval && !x.decision; }).length };
      });
      var recent = reports.slice(0, 20);
      for (var k = 0; k < recent.length; k++) recent[k].screenshot_url = await signed(recent[k].screenshot_path);
      for (var m = 0; m < expenses.length; m++) expenses[m].receipt_url = await signed(expenses[m].receipt_path);
      return json(Object.assign(base, { stores: stores, reports: recent, expenses: expenses }));
    }

    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    console.error("[store-ops] GET", action, e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

// ── POST ────────────────────────────────────────────────────────────────────
export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ALL_ROLES });
  if (!g.authorized) return g.response;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "Body must be JSON." }, 400); }
  var action = body && body.action;
  try {
    var who = await callerDuties(supabase, g.result);
    var by = who.name || g.result.name || g.result.email;

    if (action === "set_store_info") {
      if (g.result.role !== "admin") return json({ success: false, error: "Admins only." }, 403);
      if (STORES.indexOf(body.store) < 0) return json({ success: false, error: "Unknown store." }, 400);
      var email = text(body.email, 120);
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ success: false, error: "That email address does not look right." }, 400);
      var row = { store: body.store, phone: text(body.phone, 40), email: email, updated_by: by, updated_at: new Date().toISOString() };
      var up = await supabase.from("store_info").upsert(row, { onConflict: "store" }).select("*").single();
      if (up.error) { if (gone(up.error)) return notConfigured(); throw new Error(up.error.message); }
      return json({ success: true, store: up.data });
    }

    if (action === "save_inventory_report") {
      var store = body.store;
      if (STORES.indexOf(store) < 0) return json({ success: false, error: "Unknown store." }, 400);
      if (!canWorkStore(who, store)) return json({ success: false, error: "Only " + store + "'s Inventory Manager, the Advanced Repair Manager or a manager can file this store's report." }, 403);
      var r = body.report || {};
      var vals = {};
      for (var f of ["damaged", "shrinkage", "voided", "unclassified"]) {
        var v = money(r[f]);
        if (v !== null && (isNaN(v) || v < 0)) return json({ success: false, error: f + " must be a positive number." }, 400);
        vals[f] = v || 0;
      }
      if (!body.screenshot || !body.screenshot.data) return json({ success: false, error: "Attach the Inventory Usage Summary screenshot." }, 400);
      var path;
      try { path = await upload(store, "inventory", body.screenshot); }
      catch (e) { if (e.notConfigured) return notConfigured(); throw e; }
      var ins = await supabase.from("inventory_reports").insert(Object.assign({
        store: store, period_shown: text(r.period_shown, 120), lines: Array.isArray(r.lines) ? r.lines.slice(0, 500) : null,
        screenshot_path: path, uploaded_by: by, uploaded_email: g.result.email,
      }, vals)).select("*").single();
      if (ins.error) { if (gone(ins.error)) return notConfigured(); throw new Error(ins.error.message); }
      return json({ success: true, report: ins.data });
    }

    if (action === "read_receipt") {
      var img = body.image;
      if (!img || !img.data) return json({ success: false, error: "No receipt attached." }, 400);
      var apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) return json({ success: false, error: "Anthropic API key not configured" }, 500);
      var part = /pdf/.test(img.media_type || "")
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: img.data } }
        : { type: "image", source: { type: "base64", media_type: img.media_type || "image/png", data: img.data } };
      var prompt = 'This is a receipt or order confirmation for supplies or tools bought by a phone repair store. Return ONLY JSON, no markdown:\n{"vendor": "store or website name, or null", "date": "YYYY-MM-DD or null", "total": 0.00, "what": "a short plain description of what was bought, under 80 characters", "notes": "anything unclear, or null"}\nUse the final total actually charged, including tax and shipping. If you cannot read a value, use null; never guess.';
      var res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: AI_MODEL, max_tokens: 600, messages: [{ role: "user", content: [part, { type: "text", text: prompt }] }] }),
      });
      if (!res.ok) { var et = await res.text(); console.error("[store-ops] receipt read", res.status, et.slice(0, 300)); return json({ success: false, error: "Could not read the receipt (" + res.status + "). Type the figures in instead." }, 502); }
      var out = await res.json();
      var t = (out.content || []).filter(function (c) { return c.type === "text"; }).map(function (c) { return c.text; }).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      var x;
      try { x = JSON.parse(t); } catch (e) { return json({ success: false, error: "Could not read the receipt. Type the figures in instead." }, 502); }
      return json({ success: true, fields: { vendor: x.vendor || null, spent_on: /^\d{4}-\d{2}-\d{2}$/.test(x.date || "") ? x.date : null, amount: typeof x.total === "number" ? x.total : money(x.total), what: x.what || null }, notes: x.notes || null });
    }

    if (action === "add_expense") {
      var st = body.store;
      if (STORES.indexOf(st) < 0) return json({ success: false, error: "Unknown store." }, 400);
      if (!canWorkStore(who, st)) return json({ success: false, error: "Only " + st + "'s Inventory Manager, the Advanced Repair Manager or a manager can log this store's expenses." }, 403);
      var ex = body.expense || {};
      var amount = money(ex.amount);
      if (amount === null || isNaN(amount) || amount <= 0) return json({ success: false, error: "Enter the amount spent." }, 400);
      var what = text(ex.what, 200);
      if (!what) return json({ success: false, error: "Say what was bought." }, 400);
      var on = /^\d{4}-\d{2}-\d{2}$/.test(ex.spent_on || "") ? ex.spent_on : indyToday();
      if (on > indyToday()) return json({ success: false, error: "The date is in the future." }, 400);
      var ym = ymOf(on);
      var budgets = await budgetsFor(ym);
      var rows;
      try { rows = await expensesFor(ym, st); } catch (e) { if (gone(e)) return notConfigured(); throw new Error(e.message); }
      var spent = spentOf(rows, st);
      var need = needsApproval(spent, amount, budgets[st].budget);
      var rp;
      try { rp = await upload(st, "receipts", body.receipt); } catch (e) { if (e.notConfigured) return notConfigured(); throw e; }
      var ins2 = await supabase.from("store_expenses").insert({
        store: st, spent_on: on, vendor: text(ex.vendor, 120), what: what, amount: amount, receipt_path: rp,
        entered_by: by, entered_email: g.result.email, needs_approval: need,
      }).select("*").single();
      if (ins2.error) { if (gone(ins2.error)) return notConfigured(); throw new Error(ins2.error.message); }
      return json({ success: true, expense: ins2.data, budget: budgets[st], spent_before: spent, needs_approval: need });
    }

    if (action === "decide_expense") {
      if (!canApprove(who)) return json({ success: false, error: "Only the Area Manager or the Advanced Repair Manager approves expenses." }, 403);
      if (["approved", "declined"].indexOf(body.decision) < 0) return json({ success: false, error: "Decision must be approved or declined." }, 400);
      var note = text(body.note, 500);
      if (body.decision === "declined" && !note) return json({ success: false, error: "Say why it was declined." }, 400);
      var u = await supabase.from("store_expenses").update({ decision: body.decision, decided_by: by, decided_at: new Date().toISOString(), decision_note: note })
        .eq("id", body.id).select("*").single();
      if (u.error) { if (gone(u.error)) return notConfigured(); throw new Error(u.error.message); }
      return json({ success: true, expense: u.data });
    }

    if (action === "delete_expense") {
      var cur = await supabase.from("store_expenses").select("*").eq("id", body.id).maybeSingle();
      if (cur.error) { if (gone(cur.error)) return notConfigured(); throw new Error(cur.error.message); }
      if (!cur.data) return json({ success: false, error: "No such expense." }, 404);
      var mine = cur.data.entered_email === g.result.email && !cur.data.decision;
      if (!mine && g.result.role !== "admin") return json({ success: false, error: "Only the person who entered it (before it is decided) or an admin can remove it." }, 403);
      var d = await supabase.from("store_expenses").delete().eq("id", body.id);
      if (d.error) throw new Error(d.error.message);
      if (cur.data.receipt_path) await supabase.storage.from(BUCKET).remove([cur.data.receipt_path]);
      return json({ success: true });
    }

    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    console.error("[store-ops] POST", action, e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
