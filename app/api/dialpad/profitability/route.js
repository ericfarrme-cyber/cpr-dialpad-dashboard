import { NextResponse } from "next/server";
import { gate, SIGNED_IN, ADMIN } from "@/lib/route-gate";
import { supabase } from "@/lib/supabase";

function cors() { return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" }; }
function json(data, status) { return NextResponse.json(data, { status: status || 200, headers: cors() }); }
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors() }); }

var REVENUE_FIELDS = ["accessory_revenue","accessory_cogs","device_revenue","device_cogs","repair_revenue","repair_cogs","parts_revenue","parts_cogs","services_revenue","services_cogs","promotions_revenue","promotions_cogs"];
// Store controllables. Entered by hand each month at reconciliation (shrinkage and
// damage come off RepairQ's inventory usage summary), so they are period-specific
// and must NOT carry forward — last month's shrinkage pre-filled into a new month
// looks exactly like a real entry.
var CONTROLLABLE_FIELDS = ["damaged","shrinkage","voided"];
var EXPENSE_FIELDS = ["rent","payroll","corporate_overhead","area_manager_expenses","internet_security","electric","gas_parking","voip","marketing_digital","marketing_local","store_budget","kbb_charges","tips","cc_fee_diff"].concat(CONTROLLABLE_FIELDS);
// LCD credits are money coming IN from the manufacturer, not an expense. This sat in
// EXPENSE_FIELDS until 2026-09-10, which meant entering a credit REDUCED net profit
// by the amount of the credit. Every row was 0 at the time of the move, so no
// historical P&L was restated.
var OTHER_INCOME_FIELDS = ["fieldprint_payout","lcd_credits"];
var FEE_FIELDS = ["royalty_rate","cpr_ad_fee","cpr_tech_fee"];
var LABOR_FIELDS = ["hours_worked","revenue_per_hour_goal","profit_per_hour_goal"];
var ALL_FIELDS = REVENUE_FIELDS.concat(EXPENSE_FIELDS).concat(OTHER_INCOME_FIELDS).concat(FEE_FIELDS).concat(LABOR_FIELDS).concat(["notes", "area_manager_breakdown"]);

export async function GET(request) {
  // Admins only (Eric, 2026-12-10): the P&L, payroll included.
  var denied = await gate(request, ADMIN); if (denied) return denied;
  if (!supabase) return json({ success: false, error: "Supabase not configured" });
  var { searchParams } = new URL(request.url);
  var action = searchParams.get("action") || "get";
  var period = searchParams.get("period");
  var store = searchParams.get("store");

  if (action === "get") {
    if (!period) {
      var now = new Date();
      period = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    }
    var query = supabase.from("profitability").select("*").eq("period", period);
    if (store && store !== "all") query = query.eq("store", store);
    var { data, error } = await query;
    if (error) return json({ success: false, error: error.message });
    return json({ success: true, records: data || [], period: period });
  }

  if (action === "periods") {
    var { data, error } = await supabase.from("profitability").select("period").order("period", { ascending: false });
    if (error) return json({ success: false, error: error.message });
    var unique = [];
    (data || []).forEach(function(r) { if (unique.indexOf(r.period) < 0) unique.push(r.period); });
    return json({ success: true, periods: unique });
  }

  if (action === "history") {
    var sk = searchParams.get("store") || "all";
    var query = supabase.from("profitability").select("*").order("period", { ascending: true });
    if (sk !== "all") query = query.eq("store", sk);
    var { data, error } = await query;
    if (error) return json({ success: false, error: error.message });
    return json({ success: true, records: data || [] });
  }

  return json({ success: false, error: "Unknown action" });
}

export async function POST(request) {
  var denied = await gate(request, ADMIN); if (denied) return denied;
  if (!supabase) return json({ success: false, error: "Supabase not configured" });
  var body = await request.json();
  var action = body.action || "save";

  if (action === "save") {
    var period = body.period;
    var store = body.store;
    if (!period || !store) return json({ success: false, error: "Period and store required" });

    var record = { period: period, store: store, updated_at: new Date().toISOString() };
    ALL_FIELDS.forEach(function(f) {
      if (body[f] !== undefined) {
        record[f] = (f === "notes" || f === "area_manager_breakdown") ? body[f] : parseFloat(body[f]) || 0;
      }
    });

    var { data, error } = await supabase.from("profitability")
      .upsert(record, { onConflict: "period,store" })
      .select();
    if (error) return json({ success: false, error: error.message });
    return json({ success: true, record: data[0] });
  }

  if (action === "copy_forward") {
    var fromPeriod = body.from_period;
    var toPeriod = body.to_period;
    if (!fromPeriod || !toPeriod) return json({ success: false, error: "from_period and to_period required" });

    var { data: source, error: srcErr } = await supabase.from("profitability").select("*").eq("period", fromPeriod);
    if (srcErr) return json({ success: false, error: "profitability (" + fromPeriod + "): " + srcErr.message }, 500);
    if (!source || source.length === 0) return json({ success: false, error: "No data for " + fromPeriod });

    // Payroll does NOT carry forward (Eric, 2026-12-06). Copying it made last
    // month's payroll look like an applied one -- November briefly held October's
    // to the cent, and August still holds July's. corporate_overhead goes with it:
    // it is the payroll's corporate share (Matt's 2/5 split three ways), which is
    // why it reads 728.70 in four-paycheck months and 910.88 in five. Both come in
    // only from Import Payroll PDF -> Apply. A payroll ALREADY applied to the
    // target month is kept: copying expenses afterwards must not erase it.
    var PAYROLL_FIELDS = ["payroll", "corporate_overhead"];
    var { data: target, error: tgtErr } = await supabase.from("profitability").select("store, payroll, corporate_overhead").eq("period", toPeriod);
    if (tgtErr) return json({ success: false, error: "profitability (" + toPeriod + "): " + tgtErr.message }, 500);
    var keepPayroll = {};
    (target || []).forEach(function(t) { keepPayroll[t.store] = t; });

    var copies = source.map(function(r) {
      var copy = {};
      ALL_FIELDS.forEach(function(f) { if (r[f] !== undefined && r[f] !== null) copy[f] = r[f]; });
      copy.period = toPeriod;
      copy.store = r.store;
      // Zero out revenue fields — those need fresh data
      REVENUE_FIELDS.forEach(function(f) { copy[f] = 0; });
      // Other income fields are also period-specific — don't carry forward
      OTHER_INCOME_FIELDS.forEach(function(f) { copy[f] = 0; });
      // Same for controllables — last month's shrinkage is not this month's.
      CONTROLLABLE_FIELDS.forEach(function(f) { copy[f] = 0; });
      var kept = keepPayroll[r.store];
      PAYROLL_FIELDS.forEach(function(f) { copy[f] = kept ? (Number(kept[f]) || 0) : 0; });
      copy.hours_worked = 0;
      copy.notes = "";
      return copy;
    });

    var { data, error } = await supabase.from("profitability")
      .upsert(copies, { onConflict: "period,store" })
      .select();
    if (error) return json({ success: false, error: error.message });
    return json({ success: true, copied: (data || []).length });
  }

  if (action === "clear") {
    // Delete saved P&L rows for a period. If a store is given, only that store
    // is cleared; otherwise every store for the period is removed. Revenue is
    // pulled live from RepairQ per-period, so it re-populates on next load.
    var clrPeriod = body.period;
    var clrStore = body.store;
    if (!clrPeriod) return json({ success: false, error: "Period required" });
    var delQuery = supabase.from("profitability").delete().eq("period", clrPeriod);
    if (clrStore && clrStore !== "all") delQuery = delQuery.eq("store", clrStore);
    var { data, error } = await delQuery.select();
    if (error) return json({ success: false, error: error.message });
    return json({ success: true, cleared: (data || []).length, period: clrPeriod, store: clrStore || "all" });
  }

  return json({ success: false, error: "Unknown action" });
}
