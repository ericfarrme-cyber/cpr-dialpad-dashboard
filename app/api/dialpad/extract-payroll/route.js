// Payroll PDF import (Profitability tab). PAYROLL-SENSITIVE: it reads
// employee_shifts and its output becomes the P&L payroll line.
//
// 2026-12-05 (Eric signed off): ADMIN ONLY -- it was open to anyone with the
// URL and spends on the Anthropic key; failures are now real HTTP errors
// instead of a 200 with success:false; a failed schedule read stops the import
// instead of quietly putting everyone's cost on their roster store; and each
// person's line is returned with how it was placed, so it can be kept
// (POST {action:"save_lines"} -> payroll_lines) for the Labor tab.
// The store split itself is unchanged.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { NO_STORE_CLIENT_OPTIONS } from "@/lib/no-store-fetch";
import { requireAuth } from "@/lib/auth";
import { AI_MODEL, isMissingTable } from "@/lib/constants";

function getSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY, NO_STORE_CLIENT_OPTIONS);
}

function cors() { return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" }; }
function json(data, status) { return NextResponse.json(data, { status: status || 200, headers: cors() }); }
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors() }); }

// Employee-to-store mapping from roster (fallback if no WhenIWork data)
var AREA_MANAGER_NAMES = ["matthew slade", "matt slade", "slade, matthew"];

function isAreaManager(name) {
  var lower = (name || "").toLowerCase().trim();
  return AREA_MANAGER_NAMES.some(function(am) { return lower.includes(am) || am.includes(lower.split(",").reverse().join(" ").trim()); });
}

function normalizeEmployeeName(name) {
  // Convert "Last, First" to "First Last"
  if (name && name.includes(",")) {
    var parts = name.split(",").map(function(p) { return p.trim(); });
    // Remove middle initial if present (e.g., "Slade, Matthew R" -> "Matthew Slade")
    var first = parts[1] ? parts[1].replace(/\s+[A-Z]$/, "").trim() : "";
    return (first + " " + parts[0]).trim();
  }
  return (name || "").trim();
}

var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
var STORE_KEYS = ["fishers", "bloomington", "indianapolis"];

// Keep the per-person lines from an import the admin has just APPLIED to a
// P&L month. Replaces that month's lines, the way applying replaces the
// month's payroll figure.
async function saveLines(body, who) {
  var period = String(body.pnl_period || "");
  if (!/^\d{4}-\d{2}$/.test(period)) return json({ success: false, error: "pnl_period must be YYYY-MM" }, 400);
  var pp = body.pay_period || {};
  if (!DAY_RE.test(pp.start || "") || !DAY_RE.test(pp.end || "") || pp.start > pp.end) {
    return json({ success: false, error: "pay_period.start/end must be YYYY-MM-DD" }, 400);
  }
  var lines = Array.isArray(body.lines) ? body.lines : [];
  if (!lines.length) return json({ success: false, error: "No payroll lines to keep" }, 400);
  var rows = [];
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i] || {};
    var exp = Number(l.total_expense), hrs = Number(l.hours || 0);
    if (!l.name || !isFinite(exp) || !isFinite(hrs)) return json({ success: false, error: "Line " + (i + 1) + " is missing a name or a number" }, 400);
    if (["schedule", "area_manager", "roster", "unassigned"].indexOf(l.method) < 0) return json({ success: false, error: "Line " + (i + 1) + " has no placement method" }, 400);
    var split = {};
    STORE_KEYS.concat(["corporate"]).forEach(function (k) { split[k] = Math.round((Number(l[k]) || 0) * 100) / 100; });
    rows.push({
      pnl_period: period, pay_period_start: pp.start, pay_period_end: pp.end,
      employee: String(l.name).slice(0, 120), raw_name: l.raw_name ? String(l.raw_name).slice(0, 120) : null,
      hours: Math.round(hrs * 100) / 100, total_expense: Math.round(exp * 100) / 100,
      method: l.method, shift_name: l.shift_name || null, roster_store: l.roster_store || null,
      split: split, entries: l.entries || null, imported_by: who,
    });
  }
  var sb = getSupabase();
  var del = await sb.from("payroll_lines").delete().eq("pnl_period", period);
  if (del.error) {
    if (isMissingTable(del.error)) return json({ success: false, missing_table: true, error: "Run sql/migration_payroll_lines.sql in Supabase to keep per-person lines. The P&L figures were saved." }, 503);
    return json({ success: false, error: "payroll_lines: " + del.error.message }, 500);
  }
  var ins = await sb.from("payroll_lines").insert(rows).select("id");
  if (ins.error) return json({ success: false, error: "payroll_lines: " + ins.error.message }, 500);
  return json({ success: true, saved: ins.data.length, pnl_period: period });
}

export async function POST(request) {
  var gate = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!gate.authorized) return gate.response;

  if ((request.headers.get("content-type") || "").indexOf("application/json") >= 0) {
    var body;
    try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
    if (body.action === "save_lines") {
      try { return await saveLines(body, gate.result.name || gate.result.email); }
      catch (e) { console.error("[extract-payroll] save_lines:", e.message); return json({ success: false, error: e.message }, 500); }
    }
    return json({ success: false, error: "unknown action: " + body.action }, 400);
  }

  var apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return json({ success: false, error: "Anthropic API key not configured" }, 503);

  try {
    var formData = await request.formData();
    var file = formData.get("file");
    if (!file) return json({ success: false, error: "No file provided" }, 400);

    var buffer = await file.arrayBuffer();
    var base64 = Buffer.from(buffer).toString("base64");
    var mediaType = file.type || "application/pdf";

    // Step 1: Extract payroll data via Claude
    var res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: AI_MODEL,
        max_tokens: 4000,
        messages: [{
          role: "user",
          content: [
            {
              type: "document",
              source: { type: "base64", media_type: mediaType, data: base64 },
            },
            {
              type: "text",
              text: 'This is a payroll summary PDF. Extract EVERY employee row.\n\nFor each employee, I need:\n- name: The employee name exactly as shown (e.g., "Awad, Mahmoud")\n- hours: Total hours worked (number)\n- total_expense: The "Total Expense" column value (this is Total Paid + Employer Liability — the TRUE cost to the business)\n\nIf an employee appears on multiple check dates, create a SEPARATE entry for each row. Do NOT combine them.\n\nAlso extract:\n- pay_period_start: The pay period start date\n- pay_period_end: The pay period end date  \n- company_total_expense: The company total from the totals row\n\nReturn ONLY valid JSON, no markdown, no backticks:\n{"employees": [{"name": "Awad, Mahmoud", "hours": 29.16, "total_expense": 569.58, "check_date": "03/27/2026"}], "pay_period_start": "02/23/2026", "pay_period_end": "03/22/2026", "company_total_expense": 24672.77}',
            },
          ],
        }],
      }),
    });

    var aiRes = await res.json();
    if (!res.ok) {
      var aiErr = aiRes && aiRes.error ? aiRes.error.message : "HTTP " + res.status;
      console.error("[extract-payroll] Anthropic API:", aiErr);
      return json({ success: false, error: "The PDF reader failed: " + aiErr }, 502);
    }
    var reply = aiRes.content && aiRes.content[0] ? aiRes.content[0].text : "";
    var cleaned = reply.replace(/```json|```/g, "").trim();
    var jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return json({ success: false, error: "Could not parse payroll data" }, 422);
    var payrollData = JSON.parse(jsonMatch[0]);

    if (!payrollData.employees || payrollData.employees.length === 0) {
      return json({ success: false, error: "No employee data found in PDF" }, 422);
    }

    // Step 2: Aggregate by employee (sum across check dates)
    var empTotals = {};
    payrollData.employees.forEach(function(e) {
      var name = normalizeEmployeeName(e.name);
      if (!empTotals[name]) empTotals[name] = { name: name, rawName: e.name, hours: 0, total_expense: 0, entries: 0 };
      empTotals[name].hours += parseFloat(e.hours) || 0;
      empTotals[name].total_expense += parseFloat(e.total_expense) || 0;
      empTotals[name].entries += 1;
    });

    // Step 3: Fetch shifts directly from Supabase (stored permanently)
    var shifts = [];
    var periodSource = "pdf";
    try {
      var startDate = payrollData.pay_period_start ? new Date(payrollData.pay_period_start).toISOString().split("T")[0] : null;
      var endDate = payrollData.pay_period_end ? new Date(payrollData.pay_period_end).toISOString().split("T")[0] : null;
      if (!startDate || !endDate) {
        var checkDates = payrollData.employees.map(function(e) { return e.check_date; }).filter(Boolean).sort();
        if (checkDates.length > 0) {
          periodSource = "check_dates";
          endDate = new Date(checkDates[checkDates.length - 1]).toISOString().split("T")[0];
          startDate = new Date(new Date(endDate).getTime() - 30 * 86400000).toISOString().split("T")[0];
        }
      }

      if (startDate && endDate) {
        console.log("[extract-payroll] Querying Supabase shifts: " + startDate + " to " + endDate);
        var sb = getSupabase();
        var { data: storedShifts, error: shiftErr } = await sb
          .from("employee_shifts")
          .select("employee_name, store, hours")
          .gte("date", startDate)
          .lte("date", endDate);

        if (shiftErr) {
          // Loud: carrying on would put every person's cost on their roster
          // store and save that to the P&L as if it were the schedule split.
          throw new Error("Could not read WhenIWork schedules (employee_shifts): " + shiftErr.message);
        } else if (storedShifts && storedShifts.length > 0) {
          storedShifts.forEach(function(s) {
            if (s.store && parseFloat(s.hours) > 0) {
              shifts.push({ employee: (s.employee_name || "").toLowerCase(), store: s.store, hours: parseFloat(s.hours) });
            }
          });
          console.log("[extract-payroll] Got " + shifts.length + " shifts from Supabase");
        } else {
          console.log("[extract-payroll] No shifts found in Supabase for range");
        }
      }
    } catch (err) {
      console.error("[extract-payroll] Shift query failed:", err.message);
      return json({ success: false, error: err.message }, 500);
    }

    // Also fetch employee roster as fallback for store assignment
    var rosterMap = {};
    try {
      var sb2 = getSupabase();
      var { data: rosterRows, error: rosterErr } = await sb2.from("employee_roster").select("name, store, aliases").eq("active", true);
      if (!rosterErr && rosterRows) {
        rosterRows.forEach(function(r) {
          if (r.name && r.store) rosterMap[r.name.toLowerCase().trim()] = r.store;
          if (r.aliases) {
            r.aliases.split(",").forEach(function(a) {
              var alias = a.trim().toLowerCase();
              if (alias) rosterMap[alias] = r.store;
            });
          }
        });
      }
    } catch (rErr) { console.log("[extract-payroll] Roster query failed:", rErr.message); }

    function findRosterStore(empName) {
      var lower = empName.toLowerCase().trim();
      if (rosterMap[lower]) return rosterMap[lower];
      var parts = lower.split(/\s+/);
      var first = parts[0] || "";
      var last = parts[parts.length - 1] || "";
      var keys = Object.keys(rosterMap);
      for (var i = 0; i < keys.length; i++) {
        if (first.length > 2 && last.length > 2 && keys[i].includes(first) && keys[i].includes(last)) return rosterMap[keys[i]];
      }
      if (last.length > 3) {
        var matches = keys.filter(function(k) { return k.includes(last); });
        if (matches.length === 1) return rosterMap[matches[0]];
      }
      return null;
    }

    // Step 4: Build per-employee store hour breakdown from WhenIWork
    var empStoreHours = {};
    shifts.forEach(function(s) {
      var name = s.employee.toLowerCase().trim();
      if (!empStoreHours[name]) empStoreHours[name] = { fishers: 0, bloomington: 0, indianapolis: 0 };
      empStoreHours[name][s.store] += s.hours;
    });

    // Fuzzy name matching — tries exact, first+last, last-only
    // Which employee_shifts name the last findStoreHours() call matched, so the
    // Labor tab can follow the same person's shifts day by day.
    var lastShiftKey = null;
    function findStoreHours(empName) {
      lastShiftKey = null;
      var hit = findStoreHoursKey(empName);
      if (hit) { lastShiftKey = hit; return empStoreHours[hit]; }
      return null;
    }
    function findStoreHoursKey(empName) {
      var lower = empName.toLowerCase().trim();
      if (empStoreHours[lower]) return lower;
      var parts = lower.split(/\s+/);
      var first = parts[0] || "";
      var last = parts[parts.length - 1] || "";
      var keys = Object.keys(empStoreHours);
      // Try first AND last name both present
      for (var i = 0; i < keys.length; i++) {
        if (first.length > 2 && last.length > 2 && keys[i].includes(first) && keys[i].includes(last)) return keys[i];
      }
      // Try last name only if unique match
      if (last.length > 3) {
        var matches = keys.filter(function(k) { return k.includes(last); });
        if (matches.length === 1) return matches[0];
      }
      // Try first name only if unique
      if (first.length > 3) {
        var fmatches = keys.filter(function(k) { return k.includes(first); });
        if (fmatches.length === 1) return fmatches[0];
      }
      return null;
    }

    // Step 5: Distribute payroll costs
    var distribution = { fishers: 0, bloomington: 0, indianapolis: 0, corporate: 0 };
    var employeeBreakdown = [];

    Object.values(empTotals).forEach(function(emp) {
      var expense = Math.round(emp.total_expense * 100) / 100;

      // Area manager special handling
      if (isAreaManager(emp.name) || isAreaManager(emp.rawName)) {
        var perStore = Math.round(expense / 5 * 100) / 100;
        var corporate = Math.round(expense * 2 / 5 * 100) / 100;
        distribution.fishers += perStore;
        distribution.bloomington += perStore;
        distribution.indianapolis += perStore;
        distribution.corporate += corporate;
        employeeBreakdown.push({
          name: emp.name, raw_name: emp.rawName, entries: emp.entries, shift_name: findStoreHoursKey(emp.name),
          total_expense: expense, hours: Math.round(emp.hours * 100) / 100,
          method: "area_manager", fishers: perStore, bloomington: perStore, indianapolis: perStore, corporate: corporate,
        });
        return;
      }

      // Try WhenIWork-based distribution
      var storeHours = findStoreHours(emp.name);

      if (storeHours) {
        var totalH = storeHours.fishers + storeHours.bloomington + storeHours.indianapolis;
        if (totalH > 0) {
          var fPct = storeHours.fishers / totalH;
          var bPct = storeHours.bloomington / totalH;
          var iPct = storeHours.indianapolis / totalH;
          var fAmt = Math.round(expense * fPct * 100) / 100;
          var bAmt = Math.round(expense * bPct * 100) / 100;
          var iAmt = Math.round(expense * iPct * 100) / 100;
          // Fix rounding — assign remainder to largest store
          var remainder = expense - fAmt - bAmt - iAmt;
          if (Math.abs(remainder) > 0.001) {
            if (fPct >= bPct && fPct >= iPct) fAmt += remainder;
            else if (bPct >= iPct) bAmt += remainder;
            else iAmt += remainder;
          }
          distribution.fishers += fAmt;
          distribution.bloomington += bAmt;
          distribution.indianapolis += iAmt;
          employeeBreakdown.push({
            name: emp.name, raw_name: emp.rawName, entries: emp.entries, shift_name: lastShiftKey,
            total_expense: expense, hours: Math.round(emp.hours * 100) / 100,
            method: "schedule", fishers: fAmt, bloomington: bAmt, indianapolis: iAmt, corporate: 0,
            schedule_hours: { fishers: Math.round(storeHours.fishers * 10) / 10, bloomington: Math.round(storeHours.bloomington * 10) / 10, indianapolis: Math.round(storeHours.indianapolis * 10) / 10 },
          });
          return;
        }
      }

      // No schedule data — try roster fallback
      var rosterStore = findRosterStore(emp.name);
      if (rosterStore) {
        distribution[rosterStore] = (distribution[rosterStore] || 0) + expense;
        var rEntry = { name: emp.name, raw_name: emp.rawName, entries: emp.entries, roster_store: rosterStore, total_expense: expense, hours: Math.round(emp.hours * 100) / 100, method: "roster", fishers: 0, bloomington: 0, indianapolis: 0, corporate: 0 };
        rEntry[rosterStore] = expense;
        employeeBreakdown.push(rEntry);
        return;
      }

      // No schedule AND no roster — mark as unassigned
      employeeBreakdown.push({
        name: emp.name, raw_name: emp.rawName, entries: emp.entries,
        total_expense: expense, hours: Math.round(emp.hours * 100) / 100,
        method: "unassigned", fishers: 0, bloomington: 0, indianapolis: 0, corporate: 0,
      });
    });

    // Round distribution totals
    Object.keys(distribution).forEach(function(k) { distribution[k] = Math.round(distribution[k] * 100) / 100; });

    var computedTotal = distribution.fishers + distribution.bloomington + distribution.indianapolis + distribution.corporate;
    var unassigned = employeeBreakdown.filter(function(e) { return e.method === "unassigned"; });

    console.log("[extract-payroll] Employees: " + Object.keys(empTotals).length + " | Shifts: " + shifts.length + " | Distributed: $" + computedTotal.toFixed(2));

    return json({
      success: true,
      distribution: distribution,
      employees: employeeBreakdown,
      unassigned: unassigned,
      totals: {
        payroll_total: payrollData.company_total_expense,
        distributed_total: computedTotal,
        unassigned_total: unassigned.reduce(function(s, e) { return s + e.total_expense; }, 0),
      },
      pay_period: { start: payrollData.pay_period_start, end: payrollData.pay_period_end },
      // The same dates as YYYY-MM-DD, the window the schedule split used.
      // period_source "check_dates" = the PDF had no pay period printed and the
      // last 30 days before the latest check date were used instead.
      pay_period_iso: startDate && endDate ? { start: startDate, end: endDate } : null,
      period_source: periodSource,
      shifts_found: shifts.length,
    });

  } catch (e) {
    console.error("[extract-payroll] Error:", e.message);
    return json({ success: false, error: "Failed: " + e.message }, 500);
  }
}
