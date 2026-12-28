'use client';
// 3-month rolling audit trend (Matt, 2026-12-22): "Aggregate 3-month average audit
// scores, and indicate the current month's trend ... a colored arrow: red, grey,
// or green (green being improving, grey neutral, red regressing)."
//
// Display only -- nothing here feeds a score, tier or bonus.
//
//   3-month average  = mean of the monthly Audit scores (the scorecard's own
//                      emp.audit.score) for this month and the two before, over
//                      the months the person has audits in.
//   trend            = this month's Audit score against the average of the three
//                      months BEFORE it. Within ±TREND_BAND points is grey.
//                      Needs this month and at least one earlier month.
//
// The earlier months come from /api/dialpad/scorecard?period=YYYY-MM -- the same
// route the scorecard itself reads -- cached per period so reopening is free.
import { useEffect, useState } from "react";

export var TREND_BAND = 2;
var cache = {};

function prev(p, n) {
  var y = +p.slice(0, 4), m = +p.slice(5, 7) - 1 - n;
  var d = new Date(Date.UTC(y, m, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}
function fetchScorecard(p) {
  if (!cache[p]) {
    cache[p] = fetch("/api/dialpad/scorecard?period=" + p)
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.success) throw new Error((j && j.error) || "scorecard " + p); return j; })
      .catch(function (e) { delete cache[p]; throw e; });
  }
  return cache[p];
}
function auditOf(emp) { return emp && emp.audit && emp.audit.total_audits > 0 ? emp.audit.score : null; }
function mean(a) { var v = a.filter(function (x) { return x != null; }); return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : null; }

// trendFor(name, [m0, m1, m2, m3]) where each m is a scorecard's employeeScores.
export function trendFor(name, months) {
  var vals = months.map(function (list) { return auditOf((list || []).find(function (e) { return e.name === name; })); });
  var rolling = mean(vals.slice(0, 3));
  var before = mean(vals.slice(1, 4));
  var cur = vals[0];
  var dir = null, delta = null;
  if (cur != null && before != null) {
    delta = cur - before;
    dir = delta > TREND_BAND ? "up" : delta < -TREND_BAND ? "down" : "flat";
  }
  return { rolling: rolling == null ? null : Math.round(rolling), monthsUsed: vals.slice(0, 3).filter(function (v) { return v != null; }).length, current: cur, before: before == null ? null : Math.round(before), delta: delta == null ? null : Math.round(delta), dir: dir, values: vals };
}

// Returns { ready, error, months: [m0..m3 employeeScores], periods }.
export function useAuditTrend(period, currentEmployeeScores) {
  var [state, setState] = useState({ ready: false, error: null, earlier: null });
  useEffect(function () {
    var alive = true;
    setState({ ready: false, error: null, earlier: null });
    var ps = [prev(period, 1), prev(period, 2), prev(period, 3)];
    Promise.all(ps.map(fetchScorecard)).then(function (rs) {
      if (alive) setState({ ready: true, error: null, earlier: rs.map(function (r) { return r.employeeScores || []; }) });
    }).catch(function (e) { if (alive) setState({ ready: true, error: e.message, earlier: null }); });
    return function () { alive = false; };
  }, [period]);
  return {
    ready: state.ready, error: state.error,
    periods: [period, prev(period, 1), prev(period, 2), prev(period, 3)],
    months: state.earlier ? [currentEmployeeScores || []].concat(state.earlier) : null,
  };
}

var DIR = {
  up: { glyph: "▲", color: "var(--green)", word: "improving" },
  down: { glyph: "▼", color: "var(--red)", word: "slipping" },
  flat: { glyph: "▬", color: "var(--text-secondary)", word: "holding steady" },
};
function monthShort(p) { return new Date(+p.slice(0, 4), +p.slice(5, 7) - 1, 1).toLocaleDateString(undefined, { month: "short" }); }

export function explain(t, periods) {
  if (!t || t.rolling == null) return "No audited calls in the last 3 months.";
  var parts = periods.slice(0, 3).map(function (p, i) { return monthShort(p) + " " + (t.values[i] == null ? "—" : t.values[i]); });
  var s = "3-month average " + t.rolling + " (" + parts.join(", ") + ").";
  if (t.dir) s += " This month " + t.current + " vs " + t.before + " over the 3 months before: " + DIR[t.dir].word + ".";
  else s += t.current == null ? " No audited calls this month yet." : " Not enough earlier months to show a trend.";
  return s;
}

// Compact: arrow + "3-mo 62". Used in the scorecard row.
export function TrendBadge({ trend, periods }) {
  if (!trend) return null;
  var d = trend.dir ? DIR[trend.dir] : null;
  return (
    <span title={explain(trend, periods)} aria-label={explain(trend, periods)} style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, color: "var(--text-secondary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      {d && <span style={{ color: d.color, fontSize: 10 }}>{d.glyph}</span>}
      <span>3-mo {trend.rolling == null ? "—" : trend.rolling}</span>
    </span>
  );
}

// Full sentence with the three months. Used in the expanded Phone Audit card.
export function TrendLine({ trend, periods }) {
  if (!trend) return null;
  var d = trend.dir ? DIR[trend.dir] : null;
  return (
    <div style={{ marginTop: 10, padding: "8px 10px", borderRadius: 6, background: "var(--bg-card-inner)", display: "grid", gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <span style={{ color: "var(--text-secondary)", fontSize: 10, textTransform: "uppercase", letterSpacing: ".06em", fontWeight: 700 }}>3-month average</span>
        <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6 }}>
          {d && <span style={{ color: d.color, fontSize: 11, fontWeight: 800 }}>{d.glyph} {d.word}{trend.delta != null ? " (" + (trend.delta > 0 ? "+" : "") + trend.delta + ")" : ""}</span>}
          <span style={{ color: "var(--text-primary)", fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{trend.rolling == null ? "—" : trend.rolling}</span>
        </span>
      </div>
      <div style={{ display: "flex", gap: 10, fontSize: 10.5, color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
        {periods.slice(0, 3).reverse().map(function (p, i) { var v = trend.values[2 - i]; return <span key={p}>{monthShort(p)} <b style={{ color: "var(--text-body)" }}>{v == null ? "—" : v}</b></span>; })}
      </div>
      <div style={{ fontSize: 10, color: "var(--text-secondary)" }}>Arrow: this month against the average of the 3 months before it. Within ±{TREND_BAND} is steady.</div>
    </div>
  );
}
