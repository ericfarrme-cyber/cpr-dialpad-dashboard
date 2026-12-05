// Labor cost and efficiency per store per day (Matt, 2026-12-05). ADMIN ONLY:
// the response carries individual pay. PAYROLL-SENSITIVE (reads
// employee_shifts and payroll_lines); signed off by Eric 2026-12-05.
// The rules live in lib/labor.js.
//
// GET ?from=YYYY-MM-DD&to=YYYY-MM-DD   (at most 400 days; default this month)
//
// Revenue and gross profit are the GRADED tickets (ticket_grades, by
// date_closed, deduped per store + ticket) -- the same read as Daily Profit,
// with the same caveat: a day with ungraded tickets reads low.
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { isMissingTable } from "@/lib/constants";
import { buildLabor, addDays, STORE_KEYS } from "@/lib/labor";
import { localDay } from "@/lib/attendance";

export const dynamic = "force-dynamic";

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Every paginated read orders on a unique column (CLAUDE.md: .range() without
// .order() returns overlapping pages).
async function fetchAll(build) {
  var out = [], from = 0, size = 1000;
  for (var guard = 0; guard < 200; guard++) {
    var r = await build().order("id", { ascending: true }).range(from, from + size - 1);
    if (r.error) throw r.error;
    out = out.concat(r.data || []);
    if (!r.data || r.data.length < size) break;
    from += size;
  }
  return out;
}

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;

  var sp = new URL(request.url).searchParams;
  var today = localDay(new Date());
  var from = sp.get("from") || today.slice(0, 8) + "01";
  var to = sp.get("to") || today;
  if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to) return json({ success: false, error: "from/to must be YYYY-MM-DD with from <= to" }, 400);
  if (to > today) to = today;
  var span = (new Date(to + "T12:00:00Z") - new Date(from + "T12:00:00Z")) / 86400000;
  if (span > 400) return json({ success: false, error: "At most 400 days at a time." }, 400);

  try {
    // 1. Payroll lines. A missing table degrades to "no payroll yet".
    var lines = [], linesUnavailable = null;
    try {
      lines = await fetchAll(function () { return supabase.from("payroll_lines").select("*"); });
    } catch (e) {
      if (!isMissingTable(e)) throw new Error("payroll_lines: " + e.message);
      linesUnavailable = "Run sql/migration_payroll_lines.sql in Supabase, then apply a payroll on the Profitability tab.";
    }

    // 2. Which pay periods matter: any overlapping the range, plus the latest
    //    one (its rates price the days after it). Shifts are read across all
    //    of them, because a person's cost is split by their WHOLE period.
    var byP = {};
    lines.forEach(function (l) { byP[l.pnl_period] = { start: l.pay_period_start, end: l.pay_period_end }; });
    var pkeys = Object.keys(byP).sort(function (a, b) { return byP[a].end < byP[b].end ? -1 : 1; });
    var lastKey = pkeys.length ? pkeys[pkeys.length - 1] : null;
    var useKeys = pkeys.filter(function (k) { return k === lastKey || (byP[k].start <= to && byP[k].end >= from); });
    var useLines = lines.filter(function (l) { return useKeys.indexOf(l.pnl_period) >= 0; });
    var sFrom = from, sTo = to;
    useKeys.forEach(function (k) { if (byP[k].start < sFrom) sFrom = byP[k].start; if (byP[k].end > sTo) sTo = byP[k].end; });

    // 3. Scheduled shifts (WhenIWork, synced nightly into employee_shifts).
    var shifts = await fetchAll(function () {
      return supabase.from("employee_shifts").select("id, date, store, hours, employee_name").gte("date", sFrom).lte("date", sTo);
    });

    // 4. Graded tickets, deduped per store + ticket. date_closed is a
    //    timestamp, so the upper bound is the day AFTER `to`, exclusive --
    //    `<= to` would drop the whole last day.
    var tix = await fetchAll(function () {
      return supabase.from("ticket_grades").select("id, store, date_closed, gross_profit, gross_sales, ticket_number")
        .not("date_closed", "is", null).gte("date_closed", from).lt("date_closed", addDays(to, 1));
    });
    var sales = {}, seen = {};
    STORE_KEYS.forEach(function (s) { sales[s] = {}; });
    tix.forEach(function (t) {
      if (STORE_KEYS.indexOf(t.store) < 0) return;
      var d = String(t.date_closed).slice(0, 10);
      if (d < from || d > to) return;
      if (t.ticket_number) { var k = t.store + "|" + t.ticket_number; if (seen[k]) return; seen[k] = 1; }
      var c = sales[t.store][d] = sales[t.store][d] || { revenue: 0, gp: 0, tickets: 0 };
      c.revenue += parseFloat(t.gross_sales || 0);
      c.gp += parseFloat(t.gross_profit || 0);
      c.tickets++;
    });

    // 5. What the P&L says each of those months' payroll was, for the check.
    var pnl = {};
    if (useKeys.length) {
      var pr = await supabase.from("profitability").select("period, store, payroll").in("period", useKeys);
      if (pr.error) throw new Error("profitability: " + pr.error.message);
      (pr.data || []).forEach(function (r) { (pnl[r.period] = pnl[r.period] || {})[r.store] = Number(r.payroll) || 0; });
    }

    var out = buildLabor({ from: from, to: to, lines: useLines, shifts: shifts, sales: sales, pnl: pnl });
    // Pay periods uploaded but outside this range, so the screen can say what exists.
    out.all_periods = pkeys.map(function (k) { return { pnl_period: k, start: byP[k].start, end: byP[k].end }; });
    return json(Object.assign({ success: true, from: from, to: to, today: today, lines_unavailable: linesUnavailable }, out));
  } catch (e) {
    console.error("[labor]", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
