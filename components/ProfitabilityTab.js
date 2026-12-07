'use client';

import { useState, useEffect, useMemo } from "react";
import { STORES } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import ProfitabilityTrend from "@/components/ProfitabilityTrend";

var STORE_KEYS = Object.keys(STORES);
var fmt = function(v) { var n = parseFloat(v) || 0; var neg = n < 0; return (neg ? "(" : "") + "$" + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (neg ? ")" : ""); };
var fmtPct = function(v) { return ((parseFloat(v) || 0) * 100).toFixed(1) + "%"; };
var pctColor = function(v) { var p = parseFloat(v) || 0; return p >= 0.6 ? "var(--green)" : p >= 0.4 ? "var(--yellow)" : p >= 0 ? "var(--orange)" : "var(--red)"; };
var profitColor = function(v) { return parseFloat(v) >= 0 ? "var(--green)" : "var(--red)"; };

// ═══ COMPUTE FUNCTION ═══
// Exported so the trend chart runs the SAME arithmetic as the statement below.
// Two implementations of net profit would drift, and the chart would quietly
// disagree with the table it sits above.
export function compute(r) {
  if (!r) r = {};
  var g = function(k) { return parseFloat(r[k]) || 0; };

  // Revenue by category
  var accyRev = g("accessory_revenue"), accyCogs = g("accessory_cogs");
  var devRev = g("device_revenue"), devCogs = g("device_cogs");
  var repRev = g("repair_revenue"), repCogs = g("repair_cogs");
  var partsRev = g("parts_revenue"), partsCogs = g("parts_cogs");
  var svcRev = g("services_revenue"), svcCogs = g("services_cogs");
  var promoRev = g("promotions_revenue"), promoCogs = g("promotions_cogs");

  var grossRev = accyRev + devRev + repRev + partsRev + svcRev + promoRev;
  var totalCogs = accyCogs + devCogs + repCogs + partsCogs + svcCogs + promoCogs;
  var grossProfit = grossRev - totalCogs;
  var gpm = grossRev > 0 ? grossProfit / grossRev : 0;

  // Expenses
  var rent = g("rent");
  var payroll = g("payroll");
  var corporateOverhead = g("corporate_overhead");
  var areaMgrExpenses = g("area_manager_expenses");
  var internet = g("internet_security"), electric = g("electric"), gas = g("gas_parking"), voip = g("voip");
  var utilities = internet + electric + gas + voip;
  var mktDigital = g("marketing_digital"), mktLocal = g("marketing_local");
  var marketing = mktDigital + mktLocal;
  var storeBudget = g("store_budget");
  var damaged = g("damaged"), shrinkage = g("shrinkage"), voided = g("voided");
  var controllables = damaged + shrinkage + voided;
  var kbb = g("kbb_charges"), tips = g("tips"), ccFee = g("cc_fee_diff");
  var otherExpenses = kbb + tips + ccFee + storeBudget;
  var totalExpenses = rent + payroll + corporateOverhead + areaMgrExpenses + utilities + marketing + storeBudget + controllables + kbb + tips + ccFee;

  // Fees
  var royaltyRate = g("royalty_rate") || 0.05;
  var royalties = grossRev * royaltyRate;
  var adFee = g("cpr_ad_fee") || 285;
  var techFee = g("cpr_tech_fee") || 95;
  var totalFees = royalties + adFee + techFee;

  var profitLessFees = grossProfit - totalFees;

  // Other Income — non-operating revenue (Fieldprint fingerprinting payouts, etc.)
  // Adds to Net Profit but does NOT affect Gross Profit, GPM, or category margins.
  // Therefore commissions, scorecards, and ROI models are unaffected.
  var fieldprintPayout = g("fieldprint_payout");
  // LCD credits are a manufacturer credit — income, not an expense. Until 2026-09-10
  // this was summed into totalExpenses, so entering a $500 credit moved net profit
  // DOWN $500 instead of up. Nothing had ever been entered, so no month was restated.
  var lcdCredits = g("lcd_credits");
  var otherIncome = fieldprintPayout + lcdCredits;

  var netProfit = profitLessFees - totalExpenses + otherIncome;
  var netMargin = grossRev > 0 ? netProfit / grossRev : 0;

  // Labor
  var hours = g("hours_worked");
  var revPerHour = hours > 0 ? grossRev / hours : 0;
  var profPerHour = hours > 0 ? grossProfit / hours : 0;

  return {
    accyRev: accyRev, accyCogs: accyCogs, accyProfit: accyRev - accyCogs, accyGpm: accyRev > 0 ? (accyRev - accyCogs) / accyRev : 0,
    devRev: devRev, devCogs: devCogs, repRev: repRev, repCogs: repCogs,
    partsRev: partsRev, partsCogs: partsCogs, svcRev: svcRev, svcCogs: svcCogs,
    promoRev: promoRev, promoCogs: promoCogs,
    repProfit: repRev - repCogs, repGpm: repRev > 0 ? (repRev - repCogs) / repRev : 0,
    grossRev: grossRev, totalCogs: totalCogs, grossProfit: grossProfit, gpm: gpm,
    rent: rent, payroll: payroll, corporateOverhead: corporateOverhead, areaMgrExpenses: areaMgrExpenses, utilities: utilities, marketing: marketing,
    controllables: controllables, otherExpenses: otherExpenses, totalExpenses: totalExpenses,
    royalties: royalties, adFee: adFee, techFee: techFee, totalFees: totalFees,
    profitLessFees: profitLessFees, netProfit: netProfit, netMargin: netMargin,
    fieldprintPayout: fieldprintPayout, lcdCredits: lcdCredits, otherIncome: otherIncome,
    hours: hours, revPerHour: revPerHour, profPerHour: profPerHour,
    storeBudget: storeBudget, kbb: kbb, tips: tips, ccFee: ccFee,
    damaged: damaged, shrinkage: shrinkage, voided: voided,
  };
}

// ═══ MAIN COMPONENT ═══
export default function ProfitabilityTab() {
  // The payroll import is admin-only and needs the session.
  var auth = useAuth();
  var authFetch = auth && auth.authFetch ? auth.authFetch : fetch;
  var [period, setPeriod] = useState(function() {
    var now = new Date(); return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  });
  var [periods, setPeriods] = useState([]);
  var [records, setRecords] = useState({});
  var [loading, setLoading] = useState(true);
  var [saving, setSaving] = useState(false);
  var [msg, setMsg] = useState(null);
  var [editStore, setEditStore] = useState(null);
  var [payrollResult, setPayrollResult] = useState(null);
  var [payrollImporting, setPayrollImporting] = useState(false);
  var [amexResult, setAmexResult] = useState(null);
  var [amexImporting, setAmexImporting] = useState(false);

  var loadData = async function() {
    setLoading(true);
    try {
      var [recRes, perRes] = await Promise.all([
        fetch("/api/dialpad/profitability?action=get&period=" + period).then(function(r){return r.json();}),
        fetch("/api/dialpad/profitability?action=periods").then(function(r){return r.json();}),
      ]);
      if (recRes.success) {
        var map = {};
        (recRes.records || []).forEach(function(r) { map[r.store] = r; });
        setRecords(map);
      }
      if (perRes.success) {
        var p = perRes.periods || [];
        // Include a continuous range of recent months so a month with no saved
        // data yet (e.g. one you're about to reconcile) is still selectable.
        // Otherwise months only appear once they have rows, leaving gaps (June).
        var nowD = new Date();
        var baseY = nowD.getFullYear(), baseM = nowD.getMonth();
        for (var mi = 0; mi < 12; mi++) {
          var yy = baseY, mm = baseM - mi;
          while (mm < 0) { mm += 12; yy -= 1; }
          p.push(yy + "-" + String(mm + 1).padStart(2, "0"));
        }
        if (p.indexOf(period) < 0) p.push(period);
        var uniqP = {};
        p.forEach(function(m) { if (m) uniqP[m] = true; });
        setPeriods(Object.keys(uniqP).sort().reverse());
      }
    } catch(e) { console.error(e); }
    setLoading(false);
  };

  useEffect(function() { loadData(); }, [period]);

  var saveStore = async function(store, data) {
    setSaving(true);
    try {
      var payload = Object.assign({ action: "save", period: period, store: store }, data);
      var res = await fetch("/api/dialpad/profitability", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      var json = await res.json();
      if (json.success) { setMsg({ type: "success", text: STORES[store].name + " saved" }); loadData(); }
      else setMsg({ type: "error", text: json.error });
    } catch(e) { setMsg({ type: "error", text: e.message }); }
    setSaving(false);
    setTimeout(function() { setMsg(null); }, 3000);
  };

  var clearMonth = async function(store) {
    var sName = STORES[store] ? STORES[store].name : store;
    if (!confirm("Clear all saved P&L data for " + sName + " — " + period + "?\n\nThis deletes the stored expenses and inputs for that store and month. Revenue re-populates from RepairQ automatically. This cannot be undone.")) return;
    setSaving(true);
    try {
      var res = await fetch("/api/dialpad/profitability", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear", period: period, store: store }),
      });
      var json = await res.json();
      if (json.success) { setMsg({ type: "success", text: sName + " cleared for " + period }); setEditStore(null); loadData(); }
      else setMsg({ type: "error", text: json.error || "Clear failed" });
    } catch(e) { setMsg({ type: "error", text: e.message }); }
    setSaving(false);
    setTimeout(function() { setMsg(null); }, 4000);
  };

  var copyForward = async function() {
    var prevMonth = new Date(parseInt(period.split("-")[0]), parseInt(period.split("-")[1]) - 2, 1);
    var prevPeriod = prevMonth.getFullYear() + "-" + String(prevMonth.getMonth() + 1).padStart(2, "0");
    var prevLabel = prevMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    if (!confirm("Copy expenses from " + prevLabel + "?\n\nRevenue fields will be zeroed — only fixed expenses carry forward.\nPayroll and corporate overhead are NOT copied: use Import Payroll PDF → Apply for this month's payroll. A payroll already applied to this month is kept.")) return;
    var res = await fetch("/api/dialpad/profitability", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "copy_forward", from_period: prevPeriod, to_period: period }),
    });
    var json = await res.json();
    if (json.success) { setMsg({ type: "success", text: "Copied from " + prevLabel + " — payroll not copied; import this month's payroll PDF." }); loadData(); }
    else setMsg({ type: "error", text: json.error || "Nothing to copy" });
  };

  var handlePayrollImport = async function(e) {
    var file = e.target.files[0];
    if (!file) return;
    setPayrollImporting(true); setPayrollResult(null);
    try {
      var fd = new FormData(); fd.append("file", file);
      var res = await authFetch("/api/dialpad/extract-payroll", { method: "POST", body: fd });
      var json = await res.json();
      if (json.success) {
        setPayrollResult(json);
        setMsg({ type: "success", text: "Payroll parsed: $" + (json.totals.distributed_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }) + " distributed across stores." });
      } else {
        setMsg({ type: "error", text: json.error || "Payroll import failed" });
      }
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    setPayrollImporting(false); e.target.value = "";
  };

  var applyPayroll = async function() {
    if (!payrollResult || !payrollResult.distribution) return;
    setSaving(true);
    var d = payrollResult.distribution;
    // Split corporate overhead evenly across stores
    var corporatePerStore = d.corporate > 0 ? Math.round(d.corporate / STORE_KEYS.length * 100) / 100 : 0;
    // Save payroll + corporate overhead to each store
    for (var i = 0; i < STORE_KEYS.length; i++) {
      var sk = STORE_KEYS[i];
      var existing = records[sk] || {};
      var payload = Object.assign({ action: "save", period: period, store: sk }, existing, {
        payroll: d[sk] || 0,
        corporate_overhead: corporatePerStore,
      });
      await fetch("/api/dialpad/profitability", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }
    var appliedText = "Payroll applied — Fishers: $" + (d.fishers || 0).toLocaleString() + " | Bloomington: $" + (d.bloomington || 0).toLocaleString() + " | Indianapolis: $" + (d.indianapolis || 0).toLocaleString() + (d.corporate > 0 ? " | Corporate OH: $" + d.corporate.toLocaleString() + " ($" + corporatePerStore.toLocaleString() + "/store)" : "");
    // Keep each person's line for the Labor tab (cost per store per day). The
    // P&L above is already saved; a failure here is named, not swallowed.
    var linesNote = "";
    if (payrollResult.pay_period_iso && payrollResult.employees && payrollResult.employees.length) {
      try {
        var lr = await authFetch("/api/dialpad/extract-payroll", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save_lines", pnl_period: period, pay_period: payrollResult.pay_period_iso, lines: payrollResult.employees }),
        });
        var lj = await lr.json();
        linesNote = lr.ok && lj.success ? " · " + lj.saved + " per-person lines kept for the Labor tab" : " · ⚠ per-person lines NOT kept: " + (lj.error || "HTTP " + lr.status);
      } catch (le) { linesNote = " · ⚠ per-person lines NOT kept: " + le.message; }
    } else linesNote = " · ⚠ per-person lines NOT kept: the PDF had no readable pay period";
    setMsg({ type: linesNote.indexOf("⚠") >= 0 ? "error" : "success", text: appliedText + linesNote });
    setPayrollResult(null);
    loadData();
    setSaving(false);
  };

  // ═══ AMEX STATEMENT IMPORT ═══
  var handleAmexImport = async function(e) {
    var file = e.target.files[0];
    if (!file) return;
    setAmexImporting(true); setAmexResult(null);
    setMsg({ type: "success", text: "Reading Amex statement..." });
    try {
      var buffer = await file.arrayBuffer();
      // Use pdf.js to extract text
      if (!window.pdfjsLib) {
        await new Promise(function(resolve, reject) {
          var script = document.createElement("script");
          script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
          script.onload = resolve;
          script.onerror = function() { reject(new Error("Failed to load PDF library")); };
          document.head.appendChild(script);
        });
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      }
      var pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
      var allText = "";
      for (var i = 1; i <= pdf.numPages; i++) {
        setMsg({ type: "success", text: "Reading page " + i + " of " + pdf.numPages + "..." });
        var page = await pdf.getPage(i);
        var tc = await page.getTextContent();
        allText += "\n--- Page " + i + " ---\n" + tc.items.map(function(item) { return item.str; }).join(" ");
      }
      setMsg({ type: "success", text: "Analyzing Matt's charges for " + periodLabel + "..." });
      var res = await fetch("/api/dialpad/extract-amex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: allText, period: period }),
      });
      var json = await res.json();
      if (json.success) {
        var newData = json.data;
        // If there's already a result, merge (user importing second statement for same month)
        if (amexResult) {
          var merged = Object.assign({}, amexResult);
          merged.non_parts = (merged.non_parts || []).concat(newData.non_parts || []);
          merged.parts = (merged.parts || []).concat(newData.parts || []);
          merged.non_parts_total = Math.round((merged.non_parts_total + newData.non_parts_total) * 100) / 100;
          merged.parts_total = Math.round((merged.parts_total + newData.parts_total) * 100) / 100;
          merged.non_parts_count = (merged.non_parts_count || 0) + (newData.non_parts_count || 0);
          merged.parts_count = (merged.parts_count || 0) + (newData.parts_count || 0);
          merged.statements_imported = (merged.statements_imported || 1) + 1;
          // Rebuild by_category
          var byCat = {};
          merged.non_parts.forEach(function(t) {
            var cat = t.category || "other";
            if (!byCat[cat]) byCat[cat] = { total: 0, count: 0, items: [] };
            byCat[cat].total += t.amount || 0;
            byCat[cat].count++;
            byCat[cat].items.push(t);
          });
          merged.by_category = byCat;
          setAmexResult(merged);
          setMsg({ type: "success", text: "Statement #" + merged.statements_imported + " merged — " + merged.non_parts_count + " non-parts charges total ($" + merged.non_parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 }) + ")" });
        } else {
          newData.statements_imported = 1;
          setAmexResult(newData);
          setMsg({ type: "success", text: "Found " + newData.non_parts_count + " non-parts charges ($" + newData.non_parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 }) + ") for " + periodLabel + (newData.excluded_count > 0 ? " — " + newData.excluded_count + " charges from other months excluded" : "") + ". Import another statement to add more, or click Apply." });
        }
      } else {
        setMsg({ type: "error", text: json.error || "Amex import failed" });
      }
    } catch (err) { setMsg({ type: "error", text: err.message }); }
    setAmexImporting(false); e.target.value = "";
  };

  var applyAmex = async function() {
    if (!amexResult) return;
    setSaving(true);
    // Build category breakdown for storage
    var breakdown = {};
    Object.entries(amexResult.by_category || {}).forEach(function(entry) {
      breakdown[entry[0]] = Math.round(entry[1].total * 100) / 100;
    });
    // Split non-parts evenly across stores (area manager expense benefits all stores)
    var perStore = Math.round(amexResult.non_parts_total / STORE_KEYS.length * 100) / 100;
    for (var i = 0; i < STORE_KEYS.length; i++) {
      var sk = STORE_KEYS[i];
      var existing = records[sk] || {};
      var payload = Object.assign({ action: "save", period: period, store: sk }, existing, {
        area_manager_expenses: perStore,
        area_manager_breakdown: JSON.stringify(breakdown),
      });
      await fetch("/api/dialpad/profitability", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }
    setMsg({ type: "success", text: "Area manager expenses applied — $" + perStore.toLocaleString(undefined, { minimumFractionDigits: 2 }) + "/store ($" + amexResult.non_parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 }) + " total)" });
    setAmexResult(null);
    loadData();
    setSaving(false);
  };

  // Computed data per store
  var sd = {};
  STORE_KEYS.forEach(function(k) { sd[k] = compute(records[k]); });

  // Company totals
  var co = useMemo(function() {
    var t = {};
    var keys = Object.keys(sd[STORE_KEYS[0]] || {});
    keys.forEach(function(k) { t[k] = 0; STORE_KEYS.forEach(function(sk) { t[k] += (sd[sk] || {})[k] || 0; }); });
    // Recalculate ratios
    t.gpm = t.grossRev > 0 ? t.grossProfit / t.grossRev : 0;
    t.netMargin = t.grossRev > 0 ? t.netProfit / t.grossRev : 0;
    t.repGpm = t.repRev > 0 ? t.repProfit / t.repRev : 0;
    t.accyGpm = t.accyRev > 0 ? t.accyProfit / t.accyRev : 0;
    t.revPerHour = t.hours > 0 ? t.grossRev / t.hours : 0;
    t.profPerHour = t.hours > 0 ? t.grossProfit / t.hours : 0;
    return t;
  }, [records, period]);

  var periodLabel = period ? new Date(parseInt(period.split("-")[0]), parseInt(period.split("-")[1]) - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "";

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>Loading...</div>;

  // Open a store's entry form and jump straight to one field. The form mounts on
  // the next render, so the focus is deferred; it retries briefly because the
  // first paint can land after the initial timeout on a cold load.
  function openEditorField(storeKey, fieldKey) {
    setEditStore(storeKey);
    var tries = 0;
    var seek = function() {
      var el = document.querySelector('input[data-field="' + fieldKey + '"]');
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
        el.select();
        return;
      }
      if (++tries < 12) setTimeout(seek, 80);
    };
    setTimeout(seek, 80);
  }

  // ═══ TABLE HELPERS ═══
  var cs = { padding: "7px 12px", fontSize: 12, borderBottom: "1px solid var(--border-light)" };
  var hc = Object.assign({}, cs, { color: "var(--text-secondary)", fontSize: 10, textTransform: "uppercase", fontWeight: 700 });

  function Row(props) {
    var label = props.label;
    var values = props.values; // array of numbers for each store + company
    var color = props.color || "var(--text-primary)";
    var bold = props.bold;
    var indent = props.indent;
    var indent2 = props.indent2; // one level deeper — a breakdown under an indented row
    var isPct = props.isPct;
    var bg = props.bg || "transparent";
    var borderTop = props.borderTop;
    var prefix = props.prefix || ""; // e.g. "+" to show "+$120.00" for additive lines
    // editField: makes this row's per-store cells clickable, opening that store's
    // entry form focused on the matching input. Without this the statement looks
    // editable but isn't, which is how both Eric and Matt got stuck.
    var editField = props.editField;
    return (
      <tr style={{ background: bg, borderTop: borderTop || "none" }}>
        <td style={Object.assign({}, cs, { color: (indent || indent2) ? "var(--text-secondary)" : color, fontWeight: bold ? 800 : (indent || indent2) ? 400 : 600, paddingLeft: indent2 ? 44 : indent ? 28 : 12, fontSize: bold ? 13 : indent2 ? 11 : 12 })}>
          {label}
          {editField && <span style={{ color: "var(--text-faint)", fontSize: 9, marginLeft: 6, whiteSpace: "nowrap" }}>click to edit</span>}
        </td>
        {values.map(function(v, i) {
          var c = isPct ? pctColor(v) : (typeof color === "function" ? color(v) : color);
          var displayVal = isPct ? fmtPct(v) : fmt(v);
          // Only apply prefix to non-zero values so empty rows don't show "+$0.00"
          if (prefix && !isPct && v) displayVal = prefix + displayVal;
          // The last column is the company roll-up, which has no store to edit.
          var storeKey = editField && i < STORE_KEYS.length ? STORE_KEYS[i] : null;
          var tdStyle = Object.assign({}, cs, { textAlign: "right", color: c, fontWeight: bold ? 800 : 600, fontSize: bold ? 13 : 12 });
          if (storeKey) {
            tdStyle.cursor = "pointer";
            tdStyle.textDecoration = "underline";
            tdStyle.textDecorationStyle = "dotted";
            tdStyle.textDecorationColor = "var(--text-faint)";
            tdStyle.textUnderlineOffset = "3px";
          }
          return <td key={i} style={tdStyle}
            title={storeKey ? "Edit " + label + " for " + STORES[storeKey].name.replace("CPR ", "") : undefined}
            onClick={storeKey ? function() { openEditorField(storeKey, editField); } : undefined}>{displayVal}</td>;
        })}
      </tr>
    );
  }

  function SectionRow(props) {
    return (
      <tr><td colSpan={STORE_KEYS.length + 2} style={{ padding: "14px 12px 6px", fontSize: 11, color: props.color || "var(--purple)", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", borderBottom: "1px solid " + (props.color || "var(--purple)") + "22", background: (props.color || "var(--purple)") + "06" }}>{props.label}</td></tr>
    );
  }

  function vals(key) {
    var arr = STORE_KEYS.map(function(k) { return sd[k][key] || 0; });
    arr.push(co[key] || 0);
    return arr;
  }

  return (
    <div>
      {/* Controls */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <select value={period} onChange={function(e) { setPeriod(e.target.value); }}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)", fontSize: 13 }}>
            {periods.map(function(p) {
              var label = new Date(parseInt(p.split("-")[0]), parseInt(p.split("-")[1]) - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
              return <option key={p} value={p}>{label}</option>;
            })}
          </select>
          <span style={{ color: "var(--text-primary)", fontSize: 18, fontWeight: 800 }}>Profit & Loss</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #00D4FF33", background: "#00D4FF08", color: "var(--cyan)", fontSize: 11, cursor: payrollImporting ? "wait" : "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {payrollImporting ? "Processing payroll..." : "\uD83D\uDCCB Import Payroll PDF"}
            <input type="file" accept=".pdf" onChange={handlePayrollImport} disabled={payrollImporting} style={{ display: "none" }} />
          </label>
          <label style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #7B2FFF33", background: "#7B2FFF08", color: "var(--purple)", fontSize: 11, cursor: amexImporting ? "wait" : "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {amexImporting ? "Processing Amex..." : "\uD83D\uDCB3 Import Amex PDF"}
            <input type="file" accept=".pdf" onChange={handleAmexImport} disabled={amexImporting} style={{ display: "none" }} />
          </label>
          <button onClick={copyForward} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-secondary)", fontSize: 11, cursor: "pointer" }}>
            Copy Last Month's Expenses
          </button>
        </div>
      </div>

      {msg && <div style={{ padding: "8px 14px", borderRadius: 8, marginBottom: 16, background: msg.type === "success" ? "#4ADE8012" : "#F8717112", border: "1px solid " + (msg.type === "success" ? "#4ADE8033" : "#F8717133"), color: msg.type === "success" ? "var(--green)" : "var(--red)", fontSize: 12 }}>{msg.text}</div>}

      {/* Payroll Distribution Preview */}
      {payrollResult && payrollResult.distribution && (
        <div style={{ background: "var(--bg-card)", borderRadius: 14, padding: 24, marginBottom: 20, border: "1px solid #00D4FF33" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ color: "var(--cyan)", fontSize: 14, fontWeight: 800 }}>{"\uD83D\uDCCB"} Payroll Distribution Preview</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={function() { setPayrollResult(null); }}
                style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 11, cursor: "pointer" }}>Cancel</button>
              <button onClick={applyPayroll} disabled={saving}
                style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "var(--cyan)", color: "var(--bg-card-inner)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                {saving ? "Applying..." : "Apply to All Stores"}
              </button>
            </div>
          </div>

          {payrollResult.pay_period && (
            <div style={{ color: "var(--text-muted)", fontSize: 10, marginBottom: 12 }}>Pay Period: {payrollResult.pay_period.start} to {payrollResult.pay_period.end} | {payrollResult.shifts_found} schedule shifts matched{payrollResult.period_source === "check_dates" ? " | ⚠ no pay period printed on the PDF — used the 30 days before the last check date" : ""} | Applies to the {period} P&amp;L</div>
          )}

          {/* Store distribution summary */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 16 }}>
            {STORE_KEYS.map(function(sk) {
              var st = STORES[sk];
              return (
                <div key={sk} style={{ background: "var(--bg-card-inner)", borderRadius: 8, padding: 14, textAlign: "center", border: "1px solid " + st.color + "22" }}>
                  <div style={{ color: st.color, fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{st.name.replace("CPR ", "")}</div>
                  <div style={{ color: "var(--text-primary)", fontSize: 20, fontWeight: 800 }}>{"$" + (payrollResult.distribution[sk] || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
              );
            })}
            {payrollResult.distribution.corporate > 0 && (
              <div style={{ background: "var(--bg-card-inner)", borderRadius: 8, padding: 14, textAlign: "center", border: "1px solid #7B2FFF22" }}>
                <div style={{ color: "var(--purple)", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Corporate</div>
                <div style={{ color: "var(--text-primary)", fontSize: 20, fontWeight: 800 }}>{"$" + payrollResult.distribution.corporate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
            )}
          </div>

          {/* Employee breakdown */}
          <div style={{ background: "var(--bg-card-inner)", borderRadius: 8, padding: 14 }}>
            <div style={{ color: "var(--text-secondary)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>Employee Breakdown</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  {["Employee", "Hours", "Total Expense", "Method", "Fishers", "Bloom.", "Indy", "Corp."].map(function(h, i) {
                    return <th key={i} style={{ padding: "4px 6px", textAlign: i < 1 ? "left" : "right", color: "var(--text-muted)", fontSize: 9, fontWeight: 700 }}>{h}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {payrollResult.employees.map(function(e, i) {
                  var methodColor = e.method === "schedule" ? "var(--green)" : e.method === "area_manager" ? "var(--purple)" : e.method === "roster" ? "var(--cyan)" : "var(--yellow)";
                  var methodLabel = e.method === "schedule" ? "Schedule" : e.method === "area_manager" ? "Area Mgr" : e.method === "roster" ? "Roster" : "Unassigned";
                  return (
                    <tr key={i} style={{ borderBottom: "1px solid var(--border-light)" }}>
                      <td style={{ padding: "4px 6px", color: "var(--text-primary)", fontSize: 11, fontWeight: 600 }}>{e.name}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: "var(--text-secondary)", fontSize: 11 }}>{e.hours}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: "var(--text-primary)", fontSize: 11, fontWeight: 600 }}>{"$" + e.total_expense.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right" }}><span style={{ padding: "2px 6px", borderRadius: 4, background: methodColor + "18", color: methodColor, fontSize: 9, fontWeight: 600 }}>{methodLabel}</span></td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: e.fishers > 0 ? "var(--text-primary)" : "var(--border)", fontSize: 10 }}>{e.fishers > 0 ? "$" + e.fishers.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "—"}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: e.bloomington > 0 ? "var(--text-primary)" : "var(--border)", fontSize: 10 }}>{e.bloomington > 0 ? "$" + e.bloomington.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "—"}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: e.indianapolis > 0 ? "var(--text-primary)" : "var(--border)", fontSize: 10 }}>{e.indianapolis > 0 ? "$" + e.indianapolis.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "—"}</td>
                      <td style={{ padding: "4px 6px", textAlign: "right", color: e.corporate > 0 ? "var(--purple)" : "var(--border)", fontSize: 10 }}>{e.corporate > 0 ? "$" + e.corporate.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Unassigned warning */}
          {payrollResult.unassigned && payrollResult.unassigned.length > 0 && (
            <div style={{ marginTop: 12, padding: "8px 12px", borderRadius: 6, background: "#FBBF2412", border: "1px solid #FBBF2433", color: "var(--yellow)", fontSize: 11 }}>
              {"\u26A0\uFE0F"} {payrollResult.unassigned.length} employee(s) could not be matched to a store schedule. Assign them manually or check WhenIWork data.
            </div>
          )}
        </div>
      )}

      {/* ═══ AMEX EXPENSE REVIEW ═══ */}
      {amexResult && (
        <div style={{ padding: 20, background: "var(--bg-card)", borderRadius: 12, border: "1px solid #7B2FFF33", marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ color: "var(--purple)", fontSize: 14, fontWeight: 800 }}>{"\uD83D\uDCB3"} Matt Slade — Non-Parts Expenses {amexResult.statements_imported > 1 ? "(" + amexResult.statements_imported + " statements merged)" : ""}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={function() { setAmexResult(null); }}
                style={{ padding: "4px 10px", borderRadius: 4, border: "1px solid #F8717133", background: "transparent", color: "var(--red)", fontSize: 10, cursor: "pointer" }}>Cancel</button>
              <button onClick={applyAmex} disabled={saving}
                style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: "var(--purple)", color: "#fff", fontSize: 11, fontWeight: 700, cursor: saving ? "wait" : "pointer" }}>
                {saving ? "Saving..." : "Apply $" + amexResult.non_parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 }) + " to P&L"}
              </button>
            </div>
          </div>

          {/* Summary by category */}
          <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
            {Object.entries(amexResult.by_category || {}).sort(function(a,b) { return b[1].total - a[1].total; }).map(function(entry) {
              var cat = entry[0], data = entry[1];
              var catColors = { gas: "var(--yellow)", food: "var(--orange)", shipping: "var(--cyan)", telecom: "var(--green)", travel: "var(--pink)", vehicle: "var(--red)", software: "var(--purple)", other: "var(--text-secondary)" };
              var c = catColors[cat] || "var(--text-secondary)";
              return (
                <div key={cat} style={{ padding: "8px 14px", borderRadius: 8, background: c + "12", border: "1px solid " + c + "33" }}>
                  <div style={{ fontSize: 10, color: c, textTransform: "uppercase", fontWeight: 700 }}>{cat}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>{"$" + data.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                  <div style={{ fontSize: 9, color: "var(--text-secondary)" }}>{data.count} charges</div>
                </div>
              );
            })}
          </div>

          {/* Transaction table */}
          <div style={{ maxHeight: 300, overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead><tr style={{ borderBottom: "1px solid var(--border)" }}>
                <th style={{ padding: "6px 8px", textAlign: "left", color: "var(--text-faint)", fontSize: 10 }}>Date</th>
                <th style={{ padding: "6px 8px", textAlign: "left", color: "var(--text-faint)", fontSize: 10 }}>Vendor</th>
                <th style={{ padding: "6px 8px", textAlign: "left", color: "var(--text-faint)", fontSize: 10 }}>Location</th>
                <th style={{ padding: "6px 8px", textAlign: "left", color: "var(--text-faint)", fontSize: 10 }}>Category</th>
                <th style={{ padding: "6px 8px", textAlign: "right", color: "var(--text-faint)", fontSize: 10 }}>Amount</th>
              </tr></thead>
              <tbody>
                {(amexResult.non_parts || []).map(function(t, i) {
                  var catColors = { gas: "var(--yellow)", food: "var(--orange)", shipping: "var(--cyan)", telecom: "var(--green)", travel: "var(--pink)", vehicle: "var(--red)", software: "var(--purple)", other: "var(--text-secondary)" };
                  var c = catColors[t.category] || "var(--text-secondary)";
                  return (
                    <tr key={i} style={{ borderBottom: "1px solid var(--bg-card)" }}>
                      <td style={{ padding: "4px 8px", color: "var(--text-dim)" }}>{t.date}</td>
                      <td style={{ padding: "4px 8px", color: "var(--text-primary)" }}>{t.vendor}</td>
                      <td style={{ padding: "4px 8px", color: "var(--text-dim)" }}>{t.location}</td>
                      <td style={{ padding: "4px 8px" }}><span style={{ padding: "2px 6px", borderRadius: 4, background: c + "18", color: c, fontSize: 9, fontWeight: 600 }}>{t.category}</span></td>
                      <td style={{ padding: "4px 8px", textAlign: "right", color: "var(--text-primary)", fontWeight: 600 }}>{"$" + (t.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Parts excluded info */}
          {amexResult.parts_count > 0 && (
            <div style={{ marginTop: 12, padding: "6px 12px", borderRadius: 6, background: "var(--bg-card-inner)", color: "var(--text-faint)", fontSize: 10 }}>
              {"\u2705"} {amexResult.parts_count} parts charges (${amexResult.parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 })}) excluded — already in COGS via RepairQ
            </div>
          )}

          <div style={{ marginTop: 12, padding: "6px 12px", borderRadius: 6, background: "#7B2FFF08", border: "1px solid #7B2FFF22", color: "var(--text-dim)", fontSize: 10 }}>
            Non-parts total (${amexResult.non_parts_total.toLocaleString(undefined, { minimumFractionDigits: 2 })}) will be split evenly across 3 stores as "Area Mgr Expenses" on the P&L
          </div>

          <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <label style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #7B2FFF33", background: "transparent", color: "var(--purple)", fontSize: 10, fontWeight: 600, cursor: amexImporting ? "wait" : "pointer", display: "flex", alignItems: "center", gap: 4 }}>
              {amexImporting ? "Processing..." : "+ Import Another Statement"}
              <input type="file" accept=".pdf" onChange={handleAmexImport} disabled={amexImporting} style={{ display: "none" }} />
            </label>
            <span style={{ fontSize: 9, color: "var(--text-faint)" }}>Need charges from a second billing cycle for this month?</span>
          </div>
        </div>
      )}

      {/* Store entry buttons. Labelled explicitly: the statement below is read-only,
          and without a label nobody could tell these chips were the way in. */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, alignItems: "center" }}>
        <span style={{ color: "var(--text-secondary)", fontSize: 11, fontWeight: 600, marginRight: 2 }}>Enter / edit data:</span>
        {STORE_KEYS.map(function(k) {
          var st = STORES[k];
          var hasData = records[k] && ((parseFloat(records[k].repair_revenue) || 0) > 0 || (parseFloat(records[k].rent) || 0) > 0);
          return <button key={k} onClick={function() { setEditStore(editStore === k ? null : k); }}
            style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid " + (editStore === k ? st.color + "55" : hasData ? "#4ADE8033" : "var(--border)"), background: editStore === k ? st.color + "12" : "transparent", color: editStore === k ? st.color : hasData ? "var(--green)" : "var(--text-secondary)", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {hasData && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--green)" }} />}
            {st.name.replace("CPR ", "")} {editStore === k ? "(editing)" : ""}
          </button>;
        })}
      </div>

      {/* Edit form */}
      {editStore && (
        <StoreForm store={editStore} data={records[editStore] || {}} period={period}
          onSave={function(data) { saveStore(editStore, data); }} saving={saving}
          /* One inventory report covers all three stores, so the import can fill
             a store other than the one being edited — merged into that store's
             saved record rather than replacing it. */
          onSaveControllables={function(st, vals) { saveStore(st, Object.assign({}, records[st] || {}, vals)); }} />
      )}

      {editStore && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
          <button onClick={function() { clearMonth(editStore); }} disabled={saving}
            style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #F8717133", background: "#F8717112", color: "var(--red)", fontSize: 12, fontWeight: 600, cursor: saving ? "default" : "pointer", opacity: saving ? 0.5 : 1 }}>
            Clear {STORES[editStore] ? STORES[editStore].name.replace("CPR ", "") : editStore} — {period}
          </button>
        </div>
      )}

      {/* ═══ P&L STATEMENT ═══ */}
      {/* Six-month trend, above the single-month statement. Clicking a month
          drives the period selector, so the chart is a way in, not just a picture. */}
      <div style={{ marginTop: editStore ? 20 : 0 }}>
        <ProfitabilityTrend period={period} onSelectPeriod={function(p) { setPeriod(p); }} />
      </div>
      <div style={{ background: "var(--bg-card)", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: "16px 16px 8px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ color: "var(--text-primary)", fontSize: 15, fontWeight: 800 }}>{periodLabel} — Profit & Loss Statement</div>
          <div style={{ color: "var(--text-muted)", fontSize: 10, marginTop: 2 }}>Focused Technologies — All Stores</div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={Object.assign({}, hc, { textAlign: "left", width: 220 })}></th>
              {STORE_KEYS.map(function(k) {
                return <th key={k} style={Object.assign({}, hc, { textAlign: "right", color: STORES[k].color })}>{STORES[k].name.replace("CPR ", "")}</th>;
              })}
              <th style={Object.assign({}, hc, { textAlign: "right", color: "var(--text-primary)" })}>Company</th>
            </tr>
          </thead>
          <tbody>
            {/* ── REVENUE ── */}
            <SectionRow label="Revenue" />
            <Row label="Repair Revenue" values={vals("repRev")} indent />
            <Row label="Accessory Revenue" values={vals("accyRev")} indent />
            <Row label="Device Revenue" values={vals("devRev")} indent />
            <Row label="Parts Revenue" values={vals("partsRev")} indent />
            <Row label="Services Revenue" values={vals("svcRev")} indent />
            {co.promoRev > 0 && <Row label="Promotions Revenue" values={vals("promoRev")} indent />}
            <Row label="Gross Revenue" values={vals("grossRev")} bold bg="var(--bg-card-inner)" />

            {/* ── COGS ── */}
            <SectionRow label="Cost of Goods Sold" color="var(--orange)" />
            <Row label="Repair COGS" values={vals("repCogs")} indent color="var(--orange)" />
            <Row label="Accessory COGS" values={vals("accyCogs")} indent color="var(--orange)" />
            <Row label="Other COGS" values={STORE_KEYS.map(function(k) { return sd[k].devCogs + sd[k].partsCogs + sd[k].svcCogs + sd[k].promoCogs; }).concat([co.devCogs + co.partsCogs + co.svcCogs + co.promoCogs])} indent color="var(--orange)" />
            <Row label="Total COGS" values={vals("totalCogs")} bold bg="var(--bg-card-inner)" color="var(--orange)" />

            {/* ── GROSS PROFIT ── */}
            <Row label="Gross Profit" values={vals("grossProfit")} bold bg="#4ADE8008" color={profitColor} borderTop="2px solid #4ADE8033" />
            <Row label="Gross Margin" values={vals("gpm")} isPct bg="#4ADE8008" />

            {/* ── KEY MARGINS ── */}
            <SectionRow label="Category Margins" color="var(--cyan)" />
            <Row label="Repair GPM" values={vals("repGpm")} isPct indent />
            <Row label="Accessory GPM" values={vals("accyGpm")} isPct indent />

            {/* ── OPERATING EXPENSES ── */}
            <SectionRow label="Operating Expenses" color="var(--red)" />
            <Row label="Rent" values={vals("rent")} indent color="var(--red)" />
            <Row label="Payroll" values={vals("payroll")} indent color="var(--red)" />
            <Row label="Corporate Overhead" values={vals("corporateOverhead")} indent color="var(--purple)" />
            <Row label="Area Mgr Expenses" values={vals("areaMgrExpenses")} indent color="var(--purple)" />
            {/* Category breakdown for Area Mgr Expenses */}
            {(function() {
              var raw = (records[STORE_KEYS[0]] || {}).area_manager_breakdown;
              if (!raw) return null;
              var breakdown;
              try { breakdown = typeof raw === "string" ? JSON.parse(raw) : raw; } catch(e) { return null; }
              if (!breakdown || Object.keys(breakdown).length === 0) return null;
              var catColors = { gas: "var(--yellow)", food: "var(--orange)", shipping: "var(--cyan)", telecom: "var(--green)", travel: "var(--pink)", vehicle: "var(--red)", software: "var(--purple)", other: "var(--text-secondary)" };
              var entries = Object.entries(breakdown).sort(function(a,b) { return b[1] - a[1]; });
              return (
                <tr><td colSpan={2 + STORE_KEYS.length} style={{ padding: "2px 12px 8px 28px" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {entries.map(function(e) {
                      var c = catColors[e[0]] || "var(--text-secondary)";
                      return <span key={e[0]} style={{ fontSize: 9, color: c, fontWeight: 600 }}>{e[0]} ${e[1].toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>;
                    })}
                  </div>
                </td></tr>
              );
            })()}
            <Row label="Utilities" values={vals("utilities")} indent color="var(--red)" />
            <Row label="Marketing" values={vals("marketing")} indent color="var(--red)" />
            <Row label="Store Controllables" values={vals("controllables")} indent color="var(--red)" editField="shrinkage" />
            {/* Damage / shrinkage / voided break out only once something is entered, so a
                month with no reconciliation yet stays as one clean zero line. */}
            {co.damaged > 0 && <Row label="Damage" values={vals("damaged")} indent2 color="#F8717199" editField="damaged" />}
            {co.shrinkage > 0 && <Row label="Shrinkage" values={vals("shrinkage")} indent2 color="#F8717199" editField="shrinkage" />}
            {co.voided > 0 && <Row label="Voided" values={vals("voided")} indent2 color="#F8717199" editField="voided" />}
            <Row label="Other" values={vals("otherExpenses")} indent color="var(--red)" />
            <Row label="Total Operating Expenses" values={vals("totalExpenses")} bold bg="var(--bg-card-inner)" color="var(--red)" />

            {/* ── FEES & ROYALTIES ── */}
            <SectionRow label="Fees & Royalties" color="var(--orange)" />
            <Row label="Royalties (5%)" values={vals("royalties")} indent color="var(--orange)" />
            <Row label="CPR National Ad Fee" values={vals("adFee")} indent color="var(--orange)" />
            <Row label="CPR Tech Fee" values={vals("techFee")} indent color="var(--orange)" />
            <Row label="Total Fees" values={vals("totalFees")} bold bg="var(--bg-card-inner)" color="var(--orange)" />

            {/* ── NET PROFIT ── */}
            <Row label="Profit Less Fees" values={vals("profitLessFees")} color={profitColor} bg="#1E202833" />
            {/* Other Income — adds to NET PROFIT but doesn't affect Gross Profit / GPM */}
            <SectionRow label="Other Income" color="var(--green)" />
            <Row label="Fieldprint Payout" values={vals("fieldprintPayout")} indent color="var(--green)" prefix="+" editField="fieldprint_payout" />
            <Row label="LCD Credits" values={vals("lcdCredits")} indent color="var(--green)" prefix="+" editField="lcd_credits" />
            {co.otherIncome > 0 && <Row label="Total Other Income" values={vals("otherIncome")} bold bg="var(--bg-card-inner)" color="var(--green)" prefix="+" />}
            <tr style={{ background: "linear-gradient(90deg, #7B2FFF08, #00D4FF08)", borderTop: "2px solid #7B2FFF44" }}>
              <td style={Object.assign({}, cs, { fontWeight: 900, fontSize: 15, color: "var(--text-primary)", padding: "12px" })}>NET PROFIT</td>
              {STORE_KEYS.map(function(k) {
                return <td key={k} style={Object.assign({}, cs, { textAlign: "right", fontWeight: 900, fontSize: 15, color: profitColor(sd[k].netProfit), padding: "12px" })}>{fmt(sd[k].netProfit)}</td>;
              })}
              <td style={Object.assign({}, cs, { textAlign: "right", fontWeight: 900, fontSize: 15, color: profitColor(co.netProfit), padding: "12px" })}>{fmt(co.netProfit)}</td>
            </tr>
            <Row label="Net Margin" values={vals("netMargin")} isPct bg="#7B2FFF06" />

            {/* ── LABOR ── */}
            <SectionRow label="Labor Benchmarks" color="var(--cyan)" />
            <Row label="Hours Worked" values={vals("hours")} indent color="var(--text-secondary)" />
            <Row label="Revenue / Man Hour" values={vals("revPerHour")} indent />
            <Row label="Profit / Man Hour" values={vals("profPerHour")} indent />
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ═══ STORE ENTRY FORM ═══
function StoreForm({ store, data, period, onSave, saving, onSaveControllables }) {
  var auth = useAuth();
  // The extract route is manager-gated, so this one carries the session.
  var authFetch = auth && auth.authFetch ? auth.authFetch : fetch;
  var [form, setForm] = useState({});
  var [extracting, setExtracting] = useState(false);
  var [extractMsg, setExtractMsg] = useState(null);
  var [extractedRows, setExtractedRows] = useState(null);
  // Damage / shrinkage read off RepairQ's inventory usage summary.
  var [shrink, setShrink] = useState(null);
  var [shrinkBusy, setShrinkBusy] = useState(false);
  var [shrinkErr, setShrinkErr] = useState(null);
  var [shrinkSaved, setShrinkSaved] = useState({});

  useEffect(function() { setForm(Object.assign({}, data)); }, [store, data]);

  var set = function(key, val) { setForm(function(prev) { var n = Object.assign({}, prev); n[key] = val; return n; }); };

  // Recompute category sums from rows
  var recomputeFromRows = function(rows) {
    var cats = { accessory_revenue:0, accessory_cogs:0, device_revenue:0, device_cogs:0, repair_revenue:0, repair_cogs:0, parts_revenue:0, parts_cogs:0, services_revenue:0, services_cogs:0, promotions_revenue:0, promotions_cogs:0 };
    rows.forEach(function(row) {
      var item = (row.item || "").toLowerCase().trim();
      var ns = parseFloat(row.net_sales) || 0;
      var cogs = parseFloat(row.cogs) || 0;
      if (item.startsWith("accessory")) { cats.accessory_revenue += ns; cats.accessory_cogs += cogs; }
      else if (item.startsWith("repair")) { cats.repair_revenue += ns; cats.repair_cogs += cogs; }
      else if (item.startsWith("device")) { cats.device_revenue += ns; cats.device_cogs += cogs; }
      else if (item.startsWith("part")) { cats.parts_revenue += ns; cats.parts_cogs += cogs; }
      else if (item.startsWith("service")) { cats.services_revenue += ns; cats.services_cogs += cogs; }
      else if (item.startsWith("promotion")) { cats.promotions_revenue += ns; cats.promotions_cogs += cogs; }
    });
    Object.keys(cats).forEach(function(k) { cats[k] = Math.round(cats[k] * 100) / 100; });
    return cats;
  };

  var applyRows = function(rows) {
    var cats = recomputeFromRows(rows);
    var newForm = Object.assign({}, form);
    Object.keys(cats).forEach(function(k) { newForm[k] = cats[k]; });
    setForm(newForm);
    setExtractedRows(null);
    setExtractMsg({ type: "success", text: "\u2705 Applied! Review the revenue/COGS fields below and save." });
  };

  var updateRow = function(idx, field, val) {
    setExtractedRows(function(prev) {
      var next = prev.map(function(r, i) {
        if (i !== idx) return r;
        var updated = Object.assign({}, r);
        updated[field] = parseFloat(val) || 0;
        return updated;
      });
      return next;
    });
  };

  var handleExtractFromImage = async function(e) {
    var file = e.target.files[0];
    if (!file) return;
    setExtracting(true); setExtractMsg(null); setExtractedRows(null);
    try {
      var fd = new FormData(); fd.append("image", file);
      var res = await fetch("/api/dialpad/extract-profitability", { method: "POST", body: fd });
      var json = await res.json();
      if (json.success && json.rows && json.rows.length > 0) {
        setExtractedRows(json.rows);
        var v = json.verification || {};
        setExtractMsg({ type: "info", text: v.rows_extracted + " rows extracted. Review each row below against your RepairQ report, correct any misreads, then click Apply." });
      } else if (json.success && json.data) {
        // Fallback if no rows returned
        var newForm = Object.assign({}, form);
        Object.keys(json.data).forEach(function(k) { if (json.data[k] !== undefined) newForm[k] = json.data[k]; });
        setForm(newForm);
        setExtractMsg({ type: "warning", text: "Extracted but no row detail available. Review numbers carefully." });
      } else { setExtractMsg({ type: "error", text: json.error || "Failed" }); }
    } catch(err) { setExtractMsg({ type: "error", text: err.message }); }
    setExtracting(false); e.target.value = "";
  };

  // The inventory report covers every location at once, so one upload fills
  // the store being edited and offers the other two rather than making Matt
  // screenshot the same page three times.
  var readShrinkage = async function(e) {
    var file = e.target.files[0];
    if (!file) return;
    setShrinkBusy(true); setShrinkErr(null); setShrink(null); setShrinkSaved({});
    try {
      var b64 = await new Promise(function(resolve, reject) {
        var fr = new FileReader();
        fr.onload = function() { resolve(String(fr.result).split(",")[1]); };
        fr.onerror = function() { reject(new Error("Couldn't read that file")); };
        fr.readAsDataURL(file);
      });
      var res = await authFetch("/api/dialpad/extract-shrinkage", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: period, pages: [{ data: b64, media_type: file.type || "image/png" }] }),
      });
      var j = await res.json();
      if (!j.success) throw new Error(j.error || "extraction failed");
      setShrink(j);
      var mine = (j.by_store || []).filter(function(s) { return s.store === store; })[0];
      if (mine && (mine.damaged || mine.shrinkage || mine.voided)) {
        setForm(function(p) { return Object.assign({}, p, { damaged: mine.damaged, shrinkage: mine.shrinkage, voided: mine.voided }); });
      }
    } catch (err) { setShrinkErr(err.message); }
    setShrinkBusy(false); e.target.value = "";
  };

  var storeName = STORES[store] ? STORES[store].name : store;
  var storeColor = STORES[store] ? STORES[store].color : "var(--purple)";
  var inputStyle = { width: "100%", padding: "7px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontSize: 12, outline: "none", boxSizing: "border-box", textAlign: "right" };
  var labelStyle = { color: "var(--text-secondary)", fontSize: 9, display: "block", marginBottom: 2 };

  function field(label, key) {
    return (<div>
      <label style={labelStyle}>{label}</label>
      <input type="number" step="0.01" data-field={key} value={form[key] === 0 || form[key] ? form[key] : ""} onChange={function(e) { set(key, e.target.value); }} placeholder="0.00" style={inputStyle} />
    </div>);
  }

  return (
    <div style={{ background: "var(--bg-card)", borderRadius: 14, padding: 24, border: "1px solid " + storeColor + "33" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ color: storeColor, fontSize: 16, fontWeight: 800 }}>{storeName} — {period}</div>
        <button onClick={function() { onSave(form); }} disabled={saving}
          style={{ padding: "8px 20px", borderRadius: 6, border: "none", background: saving ? "var(--text-muted)" : "var(--purple)", color: "#FFF", fontSize: 12, fontWeight: 700, cursor: saving ? "wait" : "pointer" }}>
          {saving ? "Saving..." : "Save"}
        </button>
      </div>

      {/* Revenue */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ color: "var(--purple)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>Revenue & COGS (from RepairQ)</div>
          <label style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #7B2FFF33", background: "#7B2FFF12", color: "var(--purple)", fontSize: 11, fontWeight: 600, cursor: extracting ? "wait" : "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {extracting ? "Reading screenshot..." : "\uD83D\uDCF7 Import from Screenshot"}
            <input type="file" accept="image/*" onChange={handleExtractFromImage} disabled={extracting} style={{ display: "none" }} />
          </label>
        </div>
        {extractMsg && <div style={{ padding: "8px 12px", borderRadius: 6, marginBottom: 8, background: extractMsg.type === "success" ? "#4ADE8012" : extractMsg.type === "warning" ? "#FBBF2412" : extractMsg.type === "info" ? "#7B2FFF12" : "#F8717112", border: "1px solid " + (extractMsg.type === "success" ? "#4ADE8033" : extractMsg.type === "warning" ? "#FBBF2433" : extractMsg.type === "info" ? "#7B2FFF33" : "#F8717133"), color: extractMsg.type === "success" ? "var(--green)" : extractMsg.type === "warning" ? "var(--yellow)" : extractMsg.type === "info" ? "var(--purple)" : "var(--red)", fontSize: 11 }}>{extractMsg.text}</div>}

        {/* Row review table */}
        {extractedRows && extractedRows.length > 0 && (
          <div style={{ marginBottom: 16, background: "var(--bg-card-inner)", borderRadius: 10, padding: 16, border: "1px solid #7B2FFF22" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ color: "var(--purple)", fontSize: 11, fontWeight: 700 }}>{"\uD83D\uDD0D"} VERIFY EXTRACTED ROWS — Fix any misreads, then Apply</div>
              <button onClick={function() { applyRows(extractedRows); }}
                style={{ padding: "6px 16px", borderRadius: 6, border: "none", background: "var(--purple)", color: "#FFF", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                Apply to Form
              </button>
            </div>
            <div style={{ color: "var(--text-muted)", fontSize: 9, marginBottom: 8 }}>Tip: Use PNG screenshots instead of JPG for better accuracy. Compare each row against your RepairQ report.</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "var(--text-secondary)", fontSize: 9, fontWeight: 700 }}>ITEM TYPE</th>
                  <th style={{ padding: "6px 8px", textAlign: "right", color: "var(--text-secondary)", fontSize: 9, fontWeight: 700 }}>NET SALES</th>
                  <th style={{ padding: "6px 8px", textAlign: "right", color: "var(--text-secondary)", fontSize: 9, fontWeight: 700 }}>COGS</th>
                </tr>
              </thead>
              <tbody>
                {extractedRows.map(function(row, idx) {
                  return (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--border-light)" }}>
                      <td style={{ padding: "4px 8px", color: "var(--text-body)", fontSize: 11 }}>{row.item}</td>
                      <td style={{ padding: "4px 4px" }}>
                        <input type="number" step="0.01" value={row.net_sales} onChange={function(e) { updateRow(idx, "net_sales", e.target.value); }}
                          style={{ width: "100%", padding: "4px 6px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--green)", fontSize: 11, textAlign: "right", outline: "none", boxSizing: "border-box" }} />
                      </td>
                      <td style={{ padding: "4px 4px" }}>
                        <input type="number" step="0.01" value={row.cogs} onChange={function(e) { updateRow(idx, "cogs", e.target.value); }}
                          style={{ width: "100%", padding: "4px 6px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--red)", fontSize: 11, textAlign: "right", outline: "none", boxSizing: "border-box" }} />
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ borderTop: "2px solid #7B2FFF44" }}>
                  <td style={{ padding: "6px 8px", color: "var(--text-primary)", fontSize: 11, fontWeight: 700 }}>Computed Total</td>
                  <td style={{ padding: "6px 8px", textAlign: "right", color: "var(--green)", fontSize: 11, fontWeight: 700 }}>
                    {"$" + extractedRows.reduce(function(s, r) { return s + (parseFloat(r.net_sales) || 0); }, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: "6px 8px", textAlign: "right", color: "var(--red)", fontSize: 11, fontWeight: 700 }}>
                    {"$" + extractedRows.reduce(function(s, r) { return s + (parseFloat(r.cogs) || 0); }, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
          {[
            { l: "Accessory Revenue", k: "accessory_revenue" }, { l: "Accessory COGS", k: "accessory_cogs" },
            { l: "Repair Revenue", k: "repair_revenue" }, { l: "Repair COGS", k: "repair_cogs" },
            { l: "Device Revenue", k: "device_revenue" }, { l: "Device COGS", k: "device_cogs" },
            { l: "Parts Revenue", k: "parts_revenue" }, { l: "Parts COGS", k: "parts_cogs" },
            { l: "Services Revenue", k: "services_revenue" }, { l: "Services COGS", k: "services_cogs" },
            { l: "Promotions Revenue", k: "promotions_revenue" }, { l: "Promotions COGS", k: "promotions_cogs" },
          ].map(function(f) { return <div key={f.k}>{field(f.l, f.k)}</div>; })}
        </div>
      </div>

      {/* Expenses */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ color: "var(--red)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.08em" }}>Expenses</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
          {[
            { l: "Rent", k: "rent" }, { l: "Payroll", k: "payroll" }, { l: "Corporate OH", k: "corporate_overhead" }, { l: "Area Mgr Exp", k: "area_manager_expenses" },
            { l: "Internet/Security/Dialpad", k: "internet_security" }, { l: "Electric", k: "electric" },
            { l: "Gas/Parking", k: "gas_parking" }, { l: "VOIP", k: "voip" },
            { l: "Marketing Digital", k: "marketing_digital" }, { l: "Marketing Local", k: "marketing_local" },
            { l: "Store Budget", k: "store_budget" },
            { l: "KBB Charges", k: "kbb_charges" }, { l: "Tips", k: "tips" },
            { l: "CC Fee Diff", k: "cc_fee_diff" },
          ].map(function(f) { return <div key={f.k}>{field(f.l, f.k)}</div>; })}
        </div>
      </div>

      {/* Store Controllables — entered by hand each month from RepairQ's inventory
          usage summary. Grouped separately from fixed expenses because these are the
          numbers that actually move month to month and that the team is judged on. */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 10, flexWrap: "wrap" }}>
          <div style={{ color: "var(--red)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Store Controllables
            <span style={{ color: "var(--text-secondary)", fontWeight: 500, textTransform: "none", letterSpacing: 0, marginLeft: 8 }}>
              entered monthly at reconciliation · not carried forward
            </span>
          </div>
          <label style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #F8717133", background: "#F8717112", color: "var(--red)", fontSize: 11, fontWeight: 600, cursor: shrinkBusy ? "wait" : "pointer" }}>
            {shrinkBusy ? "Reading report…" : "📷 Import from inventory report"}
            <input type="file" accept="image/*,application/pdf" onChange={readShrinkage} disabled={shrinkBusy} style={{ display: "none" }} />
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
          {field("Damage", "damaged")}
          {field("Shrinkage", "shrinkage")}
          {field("Voided", "voided")}
        </div>

        {shrinkErr && (
          <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 6, background: "#F8717112", border: "1px solid #F8717133", color: "var(--red)", fontSize: 11 }}>
            Couldn&apos;t read the report — {shrinkErr}
          </div>
        )}

        {/* What it read. Nothing is saved for the other stores until someone
            presses their button, and the fields above stay editable. */}
        {shrink && (
          <div style={{ marginTop: 10, background: "var(--bg-card-inner)", borderRadius: 10, padding: 14, border: "1px solid #F8717122" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ color: "var(--red)", fontSize: 11, fontWeight: 700 }}>What the report says — check it against RepairQ before saving</div>
              <div style={{ color: "var(--text-muted)", fontSize: 10 }}>
                {shrink.period_shown ? "report covers " + shrink.period_shown : "no date range on the report"} · {shrink.line_items.length} line{shrink.line_items.length === 1 ? "" : "s"}
              </div>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  {["Store", "Damage", "Shrinkage", "Voided", ""].map(function(h, i) {
                    return <th key={i} style={{ padding: "5px 8px", textAlign: i === 0 || i === 4 ? "left" : "right", color: "var(--text-secondary)", fontSize: 9, fontWeight: 700, textTransform: "uppercase" }}>{h}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {shrink.by_store.map(function(s) {
                  var isMine = s.store === store;
                  var empty = !s.damaged && !s.shrinkage && !s.voided;
                  return (
                    <tr key={s.store} style={{ borderBottom: "1px solid var(--border-light)", opacity: empty ? 0.5 : 1 }}>
                      <td style={{ padding: "6px 8px", color: isMine ? "var(--text-primary)" : "var(--text-body)", fontWeight: isMine ? 700 : 500 }}>
                        {STORES[s.store] ? STORES[s.store].name : s.store}{isMine ? " · editing" : ""}
                      </td>
                      {["damaged", "shrinkage", "voided"].map(function(k) {
                        return <td key={k} style={{ padding: "6px 8px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: s[k] ? "var(--text-primary)" : "var(--text-muted)" }}>{fmt(s[k])}</td>;
                      })}
                      <td style={{ padding: "6px 8px" }}>
                        {isMine ? <span style={{ color: "var(--text-muted)", fontSize: 10 }}>filled in above</span>
                          : empty ? <span style={{ color: "var(--text-muted)", fontSize: 10 }}>nothing found</span>
                          : shrinkSaved[s.store] ? <span style={{ color: "var(--green)", fontSize: 10, fontWeight: 700 }}>saved</span>
                          : <button onClick={function() { onSaveControllables(s.store, { damaged: s.damaged, shrinkage: s.shrinkage, voided: s.voided }); setShrinkSaved(function(p) { var n = Object.assign({}, p); n[s.store] = 1; return n; }); }}
                              style={{ padding: "4px 10px", borderRadius: 5, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 10, cursor: "pointer" }}>
                              Save to {STORES[s.store] ? STORES[s.store].name : s.store}
                            </button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {shrink.disagreements.length > 0 && (
              <div style={{ marginTop: 8, color: "var(--yellow)", fontSize: 10.5 }}>
                {shrink.disagreements.length} total{shrink.disagreements.length === 1 ? "" : "s"} disagree{shrink.disagreements.length === 1 ? "s" : ""} with the lines behind {shrink.disagreements.length === 1 ? "it" : "them"} — {shrink.disagreements.map(function(d) { return d.store + " " + d.bucket + ": " + fmt(d.summary) + " vs " + fmt(d.line_items); }).join(" · ")}
              </div>
            )}
            {shrink.unclassified.length > 0 && (
              <div style={{ marginTop: 6, color: "var(--yellow)", fontSize: 10.5 }}>
                {shrink.unclassified.length} loss{shrink.unclassified.length === 1 ? "" : "es"} couldn&apos;t be bucketed and {shrink.unclassified.length === 1 ? "is" : "are"} NOT in these totals — {shrink.unclassified.slice(0, 4).map(function(u) { return (u.reason || "no reason") + " " + fmt(u.cost); }).join(", ")}{shrink.unclassified.length > 4 ? "…" : ""}
              </div>
            )}
            {shrink.unmatched_locations.length > 0 && (
              <div style={{ marginTop: 6, color: "var(--yellow)", fontSize: 10.5 }}>
                Couldn&apos;t match {shrink.unmatched_locations.map(function(u) { return "“" + u.store + "”"; }).join(", ")} to one of our stores — enter those by hand.
              </div>
            )}
            {shrink.notes && <div style={{ marginTop: 6, color: "var(--text-muted)", fontSize: 10.5 }}>{shrink.notes}</div>}
          </div>
        )}
      </div>

      {/* Other Income — non-operating revenue, added to NET PROFIT */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ color: "var(--green)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.08em" }}>
          Other Income
          <span style={{ color: "var(--text-secondary)", fontWeight: 500, textTransform: "none", letterSpacing: 0, marginLeft: 8 }}>
            adds to Net Profit · does not affect Gross Profit, GPM or commissions
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
          {field("Fieldprint Payout", "fieldprint_payout")}
          {field("LCD Credits", "lcd_credits")}
        </div>
      </div>

      {/* Labor */}
      <div>
        <div style={{ color: "var(--cyan)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.08em" }}>Labor</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          {field("Hours Worked", "hours_worked")}
          {field("Revenue/Hour Goal", "revenue_per_hour_goal")}
          {field("Profit/Hour Goal", "profit_per_hour_goal")}
        </div>
      </div>
    </div>
  );
}
