"use client";
// Labor -- what each store's staff cost per day, week and month, against what
// the store made (Matt, 2026-12-05). ADMIN ONLY: it is built from individual
// pay. Cost comes from the payroll Eric uploads on the Profitability tab (pay
// + employer taxes and insurance), spread over each person's scheduled shifts.
// Rules in lib/labor.js; data from app/api/dialpad/labor.
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";

var STORES = [
  { key: "fishers", label: "Fishers", color: "#E03E3E" },
  { key: "bloomington", label: "Bloomington", color: "#1A9E8F" },
  { key: "indianapolis", label: "Indianapolis", color: "#D4A017" },
];
var TZ = "America/Indiana/Indianapolis";

function card(extra) { return Object.assign({ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px" }, extra || {}); }
function localToday() { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dayLabel(ymd) { return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }
function shortDay(ymd) { return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
function monthLabel(ym) { return new Date(ym + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }); }
function monday(ymd) { var d = new Date(ymd + "T12:00:00Z"); var w = (d.getUTCDay() + 6) % 7; return addDays(ymd, -w); }
function money(n, cents) { if (n === null || n === undefined || !isFinite(n)) return "—"; return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }); }
function pct(n) { return n === null || !isFinite(n) ? "—" : Math.round(n * 100) + "%"; }
function ratio(n) { return n === null || !isFinite(n) ? "—" : "$" + n.toFixed(2); }

function presets() {
  var t = localToday();
  var lmEnd = addDays(t.slice(0, 8) + "01", -1);
  return [
    { key: "month", label: "This month", from: t.slice(0, 8) + "01", to: t },
    { key: "last", label: "Last month", from: lmEnd.slice(0, 8) + "01", to: lmEnd },
    { key: "30", label: "Last 30 days", from: addDays(t, -29), to: t },
    { key: "90", label: "Last 90 days", from: addDays(t, -89), to: t },
    { key: "year", label: "This year", from: t.slice(0, 5) + "01-01", to: t },
  ];
}

// Sum a set of days for the chosen stores. Labor-based ratios use only the
// days that HAVE a labor figure, so a half-covered week is not flattered by
// revenue from days with no cost behind them.
function summarize(days, storeKeys) {
  var s = { labor: 0, hours: 0, revenue: 0, gp: 0, tickets: 0, coveredDays: 0, days: days.length, est: 0, covRevenue: 0, covGp: 0, covHours: 0 };
  days.forEach(function (d) {
    var has = d.basis !== "none";
    if (has) s.coveredDays++;
    if (d.basis === "estimated") s.est++;
    storeKeys.forEach(function (k) {
      var c = d.stores[k];
      s.hours += c.hours; s.revenue += c.revenue; s.gp += c.gp; s.tickets += c.tickets;
      if (has) { s.labor += c.labor || 0; s.covRevenue += c.revenue; s.covGp += c.gp; s.covHours += c.hours; }
    });
  });
  s.hasLabor = s.coveredDays > 0;
  s.laborPctRev = s.hasLabor && s.covRevenue > 0 ? s.labor / s.covRevenue : null;
  s.gpPerLabor = s.hasLabor && s.labor > 0 ? s.covGp / s.labor : null;
  s.gpPerHour = s.hours > 0 ? s.gp / s.hours : null;
  s.laborPerHour = s.hasLabor && s.covHours > 0 ? s.labor / s.covHours : null;
  return s;
}

export default function LaborTab() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var PRESETS = presets();
  var [from, setFrom] = useState(PRESETS[0].from);
  var [to, setTo] = useState(PRESETS[0].to);
  var [group, setGroup] = useState("day");
  var [store, setStore] = useState("all");
  var [sortBy, setSortBy] = useState("date");
  var [data, setData] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var [showPeople, setShowPeople] = useState(false);
  var todayKey = localToday();

  var load = useCallback(function () {
    setLoading(true);
    return af("/api/dialpad/labor?from=" + from + "&to=" + to)
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.success) throw new Error(x.j.error || "Labor could not load");
        setData(x.j); setErr(null);
      })
      .catch(function (e) { setErr(e.message); setData(null); })
      .finally(function () { setLoading(false); });
  }, [from, to]);
  useEffect(function () { load(); }, [load]);

  var storeKeys = store === "all" ? STORES.map(function (s) { return s.key; }) : [store];
  var groups = [];
  if (data) {
    var idx = {};
    data.days.forEach(function (d) {
      var k = group === "day" ? d.date : group === "week" ? monday(d.date) : d.date.slice(0, 7);
      if (!idx[k]) { idx[k] = { key: k, days: [] }; groups.push(idx[k]); }
      idx[k].days.push(d);
    });
    groups.forEach(function (g) { g.s = summarize(g.days, storeKeys); });
    if (sortBy === "date") groups.sort(function (a, b) { return a.key < b.key ? 1 : -1; });
    else if (sortBy === "labor") groups.sort(function (a, b) { return (b.s.hasLabor ? b.s.labor : -1) - (a.s.hasLabor ? a.s.labor : -1); });
    else if (sortBy === "efficiency") groups.sort(function (a, b) { return (b.s.gpPerLabor === null ? -1 : b.s.gpPerLabor) - (a.s.gpPerLabor === null ? -1 : a.s.gpPerLabor); });
  }
  function groupLabel(g) {
    if (group === "day") return dayLabel(g.key);
    if (group === "week") {
      // A week cut by the range is labelled by the days actually in it.
      var first = g.days[0].date, last = g.days[g.days.length - 1].date;
      if (g.days.length === 7) return "Week of " + shortDay(g.key);
      return shortDay(first) + (first !== last ? " – " + shortDay(last) : "") + " · part week";
    }
    return monthLabel(g.key) + (g.days.length < new Date(Date.UTC(+g.key.slice(0, 4), +g.key.slice(5, 7), 0)).getUTCDate() ? " (" + g.days.length + " days)" : "");
  }

  var chip = function (active) {
    return { padding: "6px 12px", borderRadius: 999, border: "1px solid " + (active ? "var(--cyan)" : "var(--border)"), background: active ? "rgba(0,212,255,.12)" : "transparent", color: active ? "var(--cyan)" : "var(--text-secondary)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Space Grotesk',sans-serif" };
  };
  var input = { padding: "5px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 12.5 };
  var th = { textAlign: "right", padding: "8px 10px", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--text-secondary)", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" };
  var td = { textAlign: "right", padding: "8px 10px", fontSize: 13, color: "var(--text-primary)", borderBottom: "1px solid var(--border)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
  var label = { fontSize: 11, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-secondary)" };
  var activePreset = PRESETS.find(function (p) { return p.from === from && p.to === to; });
  var cov = data ? data.coverage : null;

  return (
    <div style={{ display: "grid", gap: 16, fontFamily: "'Space Grotesk',sans-serif" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20, color: "var(--text-primary)" }}>Labor</h2>
        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Cost from the payroll you upload (pay + employer taxes), spread over each person's scheduled shifts · admins only
        </span>
      </div>

      <div style={card({ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px" })}>
        {PRESETS.map(function (p) { return <button key={p.key} onClick={function () { setFrom(p.from); setTo(p.to); }} style={chip(activePreset && activePreset.key === p.key)}>{p.label}</button>; })}
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          <input type="date" value={from} max={todayKey} onChange={function (e) { if (e.target.value) { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); } }} style={input} />
          to
          <input type="date" value={to} max={todayKey} onChange={function (e) { if (e.target.value) { setTo(e.target.value); if (e.target.value < from) setFrom(e.target.value); } }} style={input} />
        </span>
        <div style={{ flex: 1 }} />
        <button onClick={load} disabled={loading} style={chip(false)}>{loading ? "Loading…" : "Refresh"}</button>
      </div>

      {err && <div style={card({ borderLeft: "4px solid var(--red)", color: "var(--red)", fontSize: 13.5 })}>Could not load labor: {err}</div>}

      {data && (data.lines_unavailable || !data.periods.length || cov.estimated_from || cov.unpriced.length > 0 || cov.unallocated > 0) && (
        <div style={card({ borderLeft: "4px solid var(--yellow)", fontSize: 13, color: "var(--text-primary)", display: "grid", gap: 6, lineHeight: 1.5 })}>
          {data.lines_unavailable && <div><b>Labor cost isn't set up yet.</b> {data.lines_unavailable} Hours, revenue and gross profit below are already live.</div>}
          {!data.lines_unavailable && !data.periods.length && (
            <div>
              <b>No payroll covers these dates yet.</b> Apply a payroll PDF on the Profitability tab and the labor columns fill in for its pay period.
              {data.all_periods.length > 0 ? " Uploaded so far: " + data.all_periods.map(function (p) { return shortDay(p.start) + "–" + shortDay(p.end); }).join(", ") + "." : " Payrolls applied before 5 Dec 2026 kept only store totals, so to see labor for those months re-apply their PDFs."}
              {" "}Hours, revenue and gross profit below are already live.
            </div>
          )}
          {cov.estimated_from && <div><b>The last payroll applied ends {dayLabel(cov.last_payroll_day)}, so labor {cov.estimated_from > from ? "from " + dayLabel(cov.estimated_from) : "for every day shown"} is estimated</b> from the {monthLabel(cov.estimated_basis)} payroll's rates (each person's cost per scheduled hour). It becomes exact when the next payroll is applied.</div>}
          {cov.unpriced.length > 0 && <div>Scheduled but not on the last payroll, so <b>not costed</b>: {cov.unpriced.map(function (u) { return u.employee + " (" + u.hours + "h)"; }).join(", ")}.</div>}
          {cov.unallocated > 0 && <div>{money(cov.unallocated, true)} on the payroll could not be matched to any store and is in no store's labor.</div>}
          {cov.first_payroll_day && from < cov.first_payroll_day && <div>Days before {dayLabel(cov.first_payroll_day)} have no payroll uploaded and show "—" for labor.</div>}
        </div>
      )}

      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {STORES.map(function (st) {
            var s = summarize(data.days, [st.key]);
            var rows = [
              ["Labor", s.hasLabor ? money(s.labor) + (s.coveredDays < s.days ? " · " + s.coveredDays + " of " + s.days + " days" : "") + (s.est ? " · " + (s.est === s.days ? "est." : s.est + " of " + s.days + " days est.") : "") : "—"],
              ["Scheduled hours", Math.round(s.hours).toLocaleString()],
              ["Revenue · gross profit", money(s.revenue) + " · " + money(s.gp)],
              ["Labor as % of revenue", pct(s.laborPctRev)],
              ["Gross profit per $1 of labor", ratio(s.gpPerLabor)],
              ["Gross profit per labor hour", ratio(s.gpPerHour)],
              ["Labor cost per hour", ratio(s.laborPerHour)],
            ];
            return (
              <div key={st.key} style={card({ borderTop: "3px solid " + st.color })}>
                <div style={{ fontSize: 15, fontWeight: 800, color: st.color, marginBottom: 8 }}>{st.label}</div>
                {rows.map(function (r) {
                  return (
                    <div key={r[0]} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "3px 0", borderBottom: "1px dashed var(--border)" }}>
                      <span style={{ color: "var(--text-secondary)" }}>{r[0]}</span>
                      <b style={{ color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{r[1]}</b>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {data && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "12px 14px 6px" }}>
            {["day", "week", "month"].map(function (gk) { return <button key={gk} onClick={function () { setGroup(gk); }} style={chip(group === gk)}>{gk === "day" ? "Daily" : gk === "week" ? "Weekly" : "Monthly"}</button>; })}
            <span style={{ width: 8 }} />
            <button onClick={function () { setStore("all"); }} style={chip(store === "all")}>All stores</button>
            {STORES.map(function (st) { return <button key={st.key} onClick={function () { setStore(st.key); }} style={chip(store === st.key)}>{st.label}</button>; })}
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>Sort</span>
            <select value={sortBy} onChange={function (e) { setSortBy(e.target.value); }} style={input}>
              <option value="date">Newest first</option>
              <option value="labor">Highest labor</option>
              <option value="efficiency">Best gross profit per $ of labor</option>
            </select>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={Object.assign({}, th, { textAlign: "left" })}>{group === "day" ? "Day" : group === "week" ? "Week (Mon–Sun)" : "Month"}</th>
              <th style={th}>Labor</th><th style={th}>Hours</th><th style={th}>Revenue</th><th style={th}>Gross profit</th>
              <th style={th}>Labor % rev</th><th style={th}>GP per $ labor</th><th style={th}>GP per hour</th>
            </tr></thead>
            <tbody>
              {groups.map(function (g) {
                var s = g.s;
                return (
                  <tr key={g.key}>
                    <td style={Object.assign({}, td, { textAlign: "left", fontWeight: 700 })}>
                      {groupLabel(g)}
                      {/* Today carries the whole day's scheduled cost against the sales so far. */}
                      {group === "day" && g.key === todayKey && <span style={{ color: "var(--text-muted)", fontSize: 11, fontWeight: 500, marginLeft: 6 }}>today · still open</span>}
                    </td>
                    <td style={td}>
                      {s.hasLabor ? money(s.labor) : "—"}
                      {s.est > 0 && <span style={{ color: "var(--yellow)", fontSize: 11, marginLeft: 4 }}>est.</span>}
                      {s.hasLabor && s.coveredDays < s.days && <span style={{ color: "var(--text-muted)", fontSize: 11, marginLeft: 4 }}>{s.coveredDays}/{s.days}d</span>}
                    </td>
                    <td style={td}>{Math.round(s.hours * 10) / 10}</td>
                    <td style={td}>{money(s.revenue)}</td>
                    <td style={td}>{money(s.gp)}</td>
                    <td style={td}>{pct(s.laborPctRev)}</td>
                    <td style={Object.assign({}, td, { fontWeight: 700, color: s.gpPerLabor === null ? "var(--text-muted)" : s.gpPerLabor >= 1 ? "var(--green)" : "var(--red)" })}>{ratio(s.gpPerLabor)}</td>
                    <td style={td}>{ratio(s.gpPerHour)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ padding: "10px 14px", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            Revenue and gross profit are graded tickets by the day they closed — a day with tickets not yet graded reads low, as on Daily Profit.
            Hours are scheduled hours from WhenIWork. Matt's area-manager pay is 1/5 per store here, like the P&amp;L; the corporate 2/5 is not in any store.
          </div>
        </div>
      )}

      {data && data.periods.length > 0 && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ padding: "12px 14px 4px" }}>
            <b style={{ fontSize: 14, color: "var(--text-primary)" }}>Pay periods against the P&amp;L</b>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
              Each pay period's labor, by store, should equal the payroll line on that month's P&amp;L. Calendar months above won't match the P&amp;L exactly, because a pay period runs across two months.
            </div>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={Object.assign({}, th, { textAlign: "left" })}>P&amp;L month</th><th style={Object.assign({}, th, { textAlign: "left" })}>Pay period</th><th style={th}>People</th><th style={th}>Payroll</th>
              {STORES.map(function (st) { return <th key={st.key} style={th}>{st.label}</th>; })}
              <th style={th}>Corporate</th><th style={th}>Matches P&amp;L</th>
            </tr></thead>
            <tbody>
              {data.periods.slice().reverse().map(function (p) {
                var diffs = STORES.map(function (st) { return p.pnl_payroll ? Math.abs((p.pnl_payroll[st.key] || 0) - p.allocated[st.key]) : null; });
                var match = p.pnl_payroll && diffs.every(function (d) { return d !== null && d <= 1; });
                return (
                  <tr key={p.pnl_period}>
                    <td style={Object.assign({}, td, { textAlign: "left", fontWeight: 700 })}>{monthLabel(p.pnl_period)}</td>
                    <td style={Object.assign({}, td, { textAlign: "left" })}>{shortDay(p.start)} – {shortDay(p.end)}</td>
                    <td style={td}>{p.people}</td>
                    <td style={td}>{money(p.total)}</td>
                    {STORES.map(function (st, i) {
                      return <td key={st.key} style={td} title={p.pnl_payroll ? "P&L: " + money(p.pnl_payroll[st.key] || 0, true) : ""}>{money(p.allocated[st.key])}</td>;
                    })}
                    <td style={td}>{money(p.allocated.corporate)}</td>
                    <td style={Object.assign({}, td, { color: match ? "var(--green)" : "var(--red)", fontWeight: 700, whiteSpace: "normal" })}>
                      {!p.pnl_payroll ? "No P&L row" : match ? "Yes" : "No — P&L reads " + STORES.map(function (st) { return money(p.pnl_payroll[st.key] || 0); }).join(" / ")}
                      {p.unassigned > 0 && <div style={{ fontWeight: 400, color: "var(--text-secondary)", fontSize: 11.5 }}>{money(p.unassigned)} unmatched</div>}
                      {p.schedule_missing > 0 && <div style={{ fontWeight: 400, color: "var(--text-secondary)", fontSize: 11.5 }}>{p.schedule_missing} spread evenly — schedule no longer found</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.people.length > 0 && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px 6px" }}>
            <b style={{ fontSize: 14, color: "var(--text-primary)" }}>Cost per hour, by person</b>
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Total expense ÷ hours on the payroll</span>
            <div style={{ flex: 1 }} />
            <button onClick={function () { setShowPeople(!showPeople); }} style={chip(showPeople)}>{showPeople ? "Hide" : "Show"}</button>
          </div>
          {showPeople && (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>
                <th style={Object.assign({}, th, { textAlign: "left" })}>Employee</th><th style={Object.assign({}, th, { textAlign: "left" })}>P&amp;L month</th>
                <th style={th}>Hours</th><th style={th}>Total expense</th><th style={th}>Per hour</th>
              </tr></thead>
              <tbody>
                {data.people.slice().sort(function (a, b) { return a.employee.localeCompare(b.employee) || (a.pnl_period < b.pnl_period ? 1 : -1); }).map(function (p) {
                  return (
                    <tr key={p.employee + p.pnl_period}>
                      <td style={Object.assign({}, td, { textAlign: "left", fontWeight: 700 })}>{p.employee}</td>
                      <td style={Object.assign({}, td, { textAlign: "left" })}>{monthLabel(p.pnl_period)}</td>
                      <td style={td}>{p.hours || "—"}</td>
                      <td style={td}>{money(p.total_expense, true)}</td>
                      <td style={td}>{p.per_hour !== null ? money(p.per_hour, true) : p.method === "area_manager" ? "salaried" : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
