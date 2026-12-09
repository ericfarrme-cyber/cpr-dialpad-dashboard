'use client';
// Store Breakdown (Matt, 2026-12-09): the three stores side by side.
//
// Every figure is read from the route that owns it, in the browser, so this
// screen can never disagree with the screen it summarises:
//   net profit         /profitability (the P&L) -> lib/pnl compute()
//   revenue, GP, hours, labor $    /labor  (graded tickets by close date, shifts,
//                                           payroll lines -- the Labor tab)
//   answer rate        /answer-rate-bonus  (the bonus count, as on the TV)
//   reviews            /google-tracking?action=tracking (the review tier count)
//   cash log accuracy  /cash-closeout?action=list
//   phone, email       /store-ops?action=store_info
// A figure that could not be read says so; it is never a 0.
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import { STORES } from "@/lib/constants";
import { compute } from "@/lib/pnl";

var KEYS = ["fishers", "bloomington", "indianapolis"];
function sName(k) { return (STORES[k] ? STORES[k].name : k).replace("CPR ", ""); }
function sColor(k) { return STORES[k] ? STORES[k].color : "var(--text-muted)"; }
function tint(c, pct) { return "color-mix(in srgb, " + c + " " + (pct || 14) + "%, transparent)"; }
function prevMonth(p, n) { var y = +p.slice(0, 4), m = +p.slice(5, 7) - (n == null ? 1 : n); while (m < 1) { m += 12; y--; } return y + "-" + String(m).padStart(2, "0"); }
function monthEnd(p) { var y = +p.slice(0, 4), m = +p.slice(5, 7); return p + "-" + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0"); }
function monthName(p) { return new Date(p + "-15T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" }); }
function shortMonth(p) { return new Date(p + "-15T12:00:00").toLocaleDateString(undefined, { month: "short" }); }
function indyToday() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function usd(n, dp) { if (n == null || !isFinite(n)) return "—"; var neg = n < 0; return (neg ? "−" : "") + "$" + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 }); }
function num(n, dp) { return n == null || !isFinite(n) ? "—" : Number(n).toLocaleString(undefined, { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 }); }
function reduced() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }

async function getJson(fetcher, url) {
  var r = await fetcher(url);
  var j = await r.json().catch(function () { return {}; });
  if (!r.ok || j.success === false) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

function useStoreData(period) {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var [st, setSt] = useState({ loading: true });
  var load = useCallback(async function () {
    setSt(function (o) { return Object.assign({}, o, { loading: true }); });
    var today = indyToday();
    var from = period + "-01", end = monthEnd(period), to = end < today ? end : today;
    var isCurrent = today.slice(0, 7) === period;
    var errors = {};
    function safe(key, p) { return p.catch(function (e) { errors[key] = e.message; return null; }); }
    var res = await Promise.all([
      safe("labor", getJson(af, "/api/dialpad/labor?from=" + from + "&to=" + to)),
      safe("pnl", getJson(af, "/api/dialpad/profitability?action=get&period=" + period)),
      safe("pnl", getJson(af, "/api/dialpad/profitability?action=get&period=" + prevMonth(period))),
      safe("pnl", getJson(af, "/api/dialpad/profitability?action=get&period=" + prevMonth(period, 2))),
      safe("pnl", getJson(af, "/api/dialpad/profitability?action=get&period=" + prevMonth(period, 3))),
      safe("answer", getJson(af, "/api/dialpad/answer-rate-bonus?month=" + period)),
      safe("reviews", getJson(af, "/api/dialpad/google-tracking?action=tracking&period=" + period)),
      safe("reviews_hist", getJson(af, "/api/dialpad/google-tracking?action=tracking&period=" + prevMonth(period, 1))),
      safe("reviews_hist", getJson(af, "/api/dialpad/google-tracking?action=tracking&period=" + prevMonth(period, 2))),
      safe("reviews_hist", getJson(af, "/api/dialpad/google-tracking?action=tracking&period=" + prevMonth(period, 3))),
      safe("cash", getJson(af, "/api/dialpad/cash-closeout?action=list&from=" + from + "&to=" + to)),
      safe("info", getJson(af, "/api/dialpad/store-ops?action=store_info")),
    ]);
    setSt({ loading: false, period: period, from: from, to: to, isCurrent: isCurrent, today: today, errors: errors,
      labor: res[0], pnls: [res[1], res[2], res[3], res[4]], answer: res[5], reviews: res[6], reviewsHist: [res[7], res[8], res[9]], cash: res[10], info: res[11] });
  }, [period, af]);
  useEffect(function () { load(); }, [load]);
  return Object.assign({}, st, { reload: load });
}

function buildRows(d) {
  var out = {};
  KEYS.forEach(function (k) { out[k] = { store: k }; });

  // Labor tab: tickets, hours, payroll cost per day.
  var days = d.labor && d.labor.days ? d.labor.days : null;
  if (days) {
    KEYS.forEach(function (k) {
      var o = out[k], rev = 0, gp = 0, tix = 0, hrs = 0, lab = 0, gpLab = 0, labDays = 0, est = false;
      days.forEach(function (day) {
        var c = day.stores[k]; if (!c) return;
        rev += c.revenue; gp += c.gp; tix += c.tickets; hrs += c.hours;
        if (c.labor != null) { lab += c.labor; gpLab += c.gp; labDays++; if (day.basis === "estimated") est = true; }
      });
      o.revenue = rev; o.gp = gp; o.tickets = tix; o.hours = hrs; o.days = days.length;
      o.hoursPerDay = days.length ? hrs / days.length : null;
      o.hoursPerWeek = days.length ? hrs / days.length * 7 : null;
      o.gpPerHour = hrs > 0 ? gp / hrs : null;
      o.labor = labDays ? lab : null;
      o.gpPerLabor = labDays && lab > 0 ? gpLab / lab : null;
      o.laborPartial = labDays > 0 && labDays < days.length;
      o.laborEstimated = est;
    });
  }

  // P&L net profit: this month if entered, else the latest of the three before
  // it that is (revenue goes in some days after a month closes), labelled.
  function pnlFor(j, k) {
    var r = j && j.records ? j.records.find(function (x) { return x.store === k; }) : null;
    if (!r || !(Number(r.repair_revenue) > 0 || Number(r.accessory_revenue) > 0)) return null;
    return compute(r).netProfit;
  }
  KEYS.forEach(function (k) {
    out[k].net = null; out[k].netPeriod = null;
    for (var i = 0; i < d.pnls.length; i++) {
      var v = pnlFor(d.pnls[i], k);
      if (v != null) { out[k].net = v; out[k].netPeriod = prevMonth(d.period, i) || d.period; break; }
    }
  });

  if (d.answer && d.answer.stores) d.answer.stores.forEach(function (s) { if (out[s.store]) { out[s.store].answer = s.answer_rate; out[s.store].answerOf = s.total_open; } });

  function revStores(j) { var m = {}; (j && j.stores ? j.stores : []).forEach(function (s) { m[s.store] = s; }); return m; }
  var rv = revStores(d.reviews);
  var hist = d.reviewsHist.map(revStores);
  KEYS.forEach(function (k) {
    var s = rv[k];
    if (s) {
      out[k].reviewsMonth = s.gained_this_month;
      out[k].reviewsComplete = s.gain_complete !== false;
      out[k].reviewsTotal = (s.listings || []).reduce(function (a, l) { return a + (Number(l.total_reviews) || 0); }, 0);
    }
    var g = hist.map(function (h) { return h[k] ? h[k].gained_this_month : null; }).filter(function (x) { return x != null; });
    out[k].reviewsAvg = g.length ? g.reduce(function (a, b) { return a + b; }, 0) / g.length : null;
    out[k].reviewsAvgMonths = g.length;
  });

  if (d.cash && !d.cash.not_configured) {
    KEYS.forEach(function (k) {
      var rows = (d.cash.rows || []).filter(function (r) { return r.store === k; });
      var miss = (d.cash.missing || []).filter(function (r) { return r.store === k; }).length;
      var ok = rows.filter(function (r) { return r.status === "ok"; }).length;
      var expected = rows.length + miss;
      out[k].cash = { ok: ok, submitted: rows.length, missing: miss, off: rows.length - ok, expected: expected, pct: expected ? ok / expected * 100 : null };
    });
  }

  var info = {};
  (d.info && d.info.stores ? d.info.stores : []).forEach(function (s) { info[s.store] = s; });
  KEYS.forEach(function (k) { out[k].info = info[k] || null; });
  return out;
}

// metric definitions: how to read a value, format it, and which way is better
var GROUPS = [
  { title: "Money", rows: [
    { key: "net", label: "Net profit", sub: "From the P&L", fmt: function (v) { return usd(v); }, better: "high",
      foot: function (o, d) {
        if (!o.netPeriod) return "no P&L with revenue in the last 4 months";
        return o.netPeriod !== d.period ? shortMonth(o.netPeriod) + " P&L — the latest with revenue entered" : null;
      } },
    { key: "gp", label: "Gross profit", sub: "Graded tickets, by close date", fmt: function (v) { return usd(v); }, better: "high" },
    { key: "revenue", label: "Revenue", sub: "Graded tickets, by close date", fmt: function (v) { return usd(v); }, better: "high",
      foot: function (o) { return o.tickets != null ? num(o.tickets) + " tickets" : null; } },
  ] },
  { title: "Hours & efficiency", rows: [
    { key: "hoursPerDay", label: "Hours scheduled · per day", fmt: function (v) { return num(v, 1); }, better: null },
    { key: "hoursPerWeek", label: "Hours scheduled · per week", fmt: function (v) { return num(v, 0); }, better: null },
    { key: "hours", label: "Hours scheduled · month", fmt: function (v) { return num(v, 0); }, better: null, foot: function (o, d) { return d.isCurrent ? "through today" : null; } },
    { key: "gpPerHour", label: "GP per scheduled hour", fmt: function (v) { return usd(v, 2); }, better: "high" },
    { key: "gpPerLabor", label: "GP per $1 of labor", sub: "From uploaded payroll", fmt: function (v) { return usd(v, 2); }, better: "high",
      foot: function (o) { return o.labor == null ? "no payroll covers these days" : o.laborEstimated ? "labor partly estimated" : o.laborPartial ? "days without payroll left out" : null; } },
  ] },
  { title: "Phones & reviews", rows: [
    { key: "answer", label: "Answer rate", sub: "The bonus count", fmt: function (v) { return v == null ? "—" : num(v, 1) + "%"; }, better: "high",
      foot: function (o) { return o.answerOf ? "of " + num(o.answerOf) + " calls" : null; } },
    { key: "reviewsMonth", label: "Reviews this month", fmt: function (v) { return num(v); }, better: "high",
      foot: function (o) { return o.reviewsMonth != null && o.reviewsComplete === false ? "or more — a page has no baseline" : null; } },
    { key: "reviewsAvg", label: "Reviews · monthly average", fmt: function (v) { return num(v, 1); }, better: "high",
      foot: function (o) { return o.reviewsAvgMonths ? "last " + o.reviewsAvgMonths + " month" + (o.reviewsAvgMonths > 1 ? "s" : "") : "no full month tracked"; } },
    { key: "reviewsTotal", label: "Reviews · all pages", fmt: function (v) { return num(v); }, better: "high" },
  ] },
  { title: "Controls", rows: [
    { key: "cashPct", label: "Cash log accuracy", sub: "Nights that balanced", get: function (o) { return o.cash ? o.cash.pct : null; }, fmt: function (v) { return v == null ? "—" : num(v, 0) + "%"; }, better: "high",
      foot: function (o) { return o.cash ? o.cash.ok + " of " + o.cash.expected + " nights" + (o.cash.missing ? " · " + o.cash.missing + " missing" : "") + (o.cash.off ? " · " + o.cash.off + " off" : "") : null; } },
  ] },
];
function valueOf(row, o) { return row.get ? row.get(o) : o[row.key]; }

export default function StoreBreakdown({ period }) {
  var auth = useAuth();
  var d = useStoreData(period);
  var [editInfo, setEditInfo] = useState(null);
  var [infoErr, setInfoErr] = useState(null);
  var [drawn, setDrawn] = useState(false);
  useEffect(function () { if (!d.loading) { var t = setTimeout(function () { setDrawn(true); }, reduced() ? 0 : 60); return function () { clearTimeout(t); }; } setDrawn(false); }, [d.loading, period]);

  if (d.loading && !d.labor && !d.answer) {
    return <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2, 3].map(function (i) { return <div key={i} style={{ height: 64, borderRadius: 14, background: "var(--bg-card)", opacity: 0.6 - i * 0.1 }} />; })}</div>;
  }
  var rows = buildRows(d);
  var errs = d.errors || {};
  var isAdmin = auth && auth.role === "admin";

  async function saveInfo() {
    setInfoErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/store-ops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action: "set_store_info" }, editInfo)) });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      if (j.not_configured) throw new Error("Run " + j.migration + " in Supabase first.");
      setEditInfo(null); d.reload();
    } catch (e) { setInfoErr(e.message); }
  }

  var col = "minmax(190px, 1.15fr) repeat(3, minmax(150px, 1fr))";
  var cellBase = { padding: "12px 14px", borderTop: "1px solid var(--border-light)" };

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: "@keyframes sb-rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}} .sb-bar{transition:width .7s cubic-bezier(.2,.8,.2,1)} @media (prefers-reduced-motion: reduce){.sb-bar{transition:none}}" }} />
      {Object.keys(errs).length > 0 && (
        <div role="alert" style={{ marginBottom: 12, padding: "10px 14px", borderRadius: 12, background: tint("var(--orange)", 10), border: "1px solid " + tint("var(--orange)", 35), color: "var(--text-body)", fontSize: 12.5 }}>
          Some figures could not be loaded and show “—”: {Object.keys(errs).map(function (k) { return k.replace("_hist", " history") + " (" + errs[k] + ")"; }).join(" · ")}
        </div>
      )}
      {d.cash && d.cash.not_configured && <div style={{ marginBottom: 12, color: "var(--text-secondary)", fontSize: 12.5 }}>Close-outs are not set up, so cash log accuracy shows “—”.</div>}
      <div style={{ color: "var(--text-secondary)", fontSize: 12.5, marginBottom: 12 }}>
        {monthName(period)}{d.isCurrent ? " so far (through " + new Date(d.to + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ")" : ""}. The leader on each line is marked. Each number comes from the screen that owns it.
      </div>

      <div style={{ overflowX: "auto", borderRadius: 16, border: "1px solid var(--border-light)", background: "var(--bg-card)" }}>
        <div style={{ minWidth: 720 }}>
          {/* store headers */}
          <div style={{ display: "grid", gridTemplateColumns: col }}>
            <div style={{ padding: "16px 14px" }} />
            {KEYS.map(function (k, i) {
              var info = rows[k].info;
              var editing = editInfo && editInfo.store === k;
              return (
                <div key={k} style={{ padding: "16px 14px", borderLeft: "1px solid var(--border-light)", animation: "sb-rise .4s both", animationDelay: (i * 60) + "ms" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: sColor(k) }} />
                    <span style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 16 }}>{sName(k)}</span>
                  </div>
                  {editing ? (
                    <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                      <input aria-label="Store phone" value={editInfo.phone} onChange={function (e) { setEditInfo(Object.assign({}, editInfo, { phone: e.target.value })); }} placeholder="Phone" style={inp} />
                      <input aria-label="Store email" value={editInfo.email} onChange={function (e) { setEditInfo(Object.assign({}, editInfo, { email: e.target.value })); }} placeholder="Email" style={inp} />
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={saveInfo} style={btnP}>Save</button>
                        <button onClick={function () { setEditInfo(null); setInfoErr(null); }} style={btnS}>Cancel</button>
                      </div>
                      {infoErr && <div role="alert" style={{ color: "var(--red)", fontSize: 11.5 }}>{infoErr}</div>}
                    </div>
                  ) : (
                    <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.6 }}>
                      {info && info.phone ? <a href={"tel:" + info.phone} style={{ color: "var(--text-body)", display: "block" }}>{info.phone}</a> : <span style={{ color: "var(--text-muted)", display: "block" }}>No phone on file</span>}
                      {info && info.email ? <a href={"mailto:" + info.email} style={{ color: "var(--cyan)", display: "block", wordBreak: "break-all" }}>{info.email}</a> : <span style={{ color: "var(--text-muted)", display: "block" }}>No email on file</span>}
                      {isAdmin && !(d.info && d.info.not_configured) && <button onClick={function () { setEditInfo({ store: k, phone: (info && info.phone) || "", email: (info && info.email) || "" }); }} style={{ marginTop: 4, padding: 0, border: "none", background: "none", color: "var(--purple)", fontWeight: 700, fontSize: 11.5, cursor: "pointer" }}>Edit contact</button>}
                      {d.info && d.info.not_configured && <span style={{ color: "var(--text-muted)", fontSize: 11 }}>Needs {d.info.migration}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {GROUPS.map(function (g, gi) {
            return (
              <div key={g.title}>
                <div style={{ padding: "10px 14px", background: "var(--bg-card-inner)", borderTop: "1px solid var(--border-light)", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase" }}>{g.title}</div>
                {g.rows.map(function (row, ri) {
                  var vals = KEYS.map(function (k) { return valueOf(row, rows[k]); });
                  var finite = vals.filter(function (v) { return v != null && isFinite(v); });
                  var max = finite.length ? Math.max.apply(null, finite.map(function (v) { return Math.abs(v); })) : 0;
                  var best = row.better && finite.length > 1 ? Math.max.apply(null, finite) : null;
                  var tie = best != null && finite.filter(function (v) { return v === best; }).length > 1;
                  return (
                    <div key={row.label} style={{ display: "grid", gridTemplateColumns: col, animation: "sb-rise .4s both", animationDelay: (120 + gi * 60 + ri * 25) + "ms" }}>
                      <div style={cellBase}>
                        <div style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 700 }}>{row.label}</div>
                        {row.sub && <div style={{ color: "var(--text-secondary)", fontSize: 11, marginTop: 2 }}>{row.sub}</div>}
                      </div>
                      {KEYS.map(function (k, i) {
                        var v = vals[i];
                        var lead = best != null && !tie && v === best;
                        var foot = row.foot ? row.foot(rows[k], d) : null;
                        var w = v != null && isFinite(v) && max > 0 ? Math.max(2, Math.abs(v) / max * 100) : 0;
                        return (
                          <div key={k} style={Object.assign({}, cellBase, { borderLeft: "1px solid var(--border-light)", background: lead ? tint(sColor(k), 7) : "transparent" })}>
                            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                              <span style={{ color: v == null ? "var(--text-muted)" : v < 0 ? "var(--red)" : "var(--text-primary)", fontSize: 17, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{row.fmt(v)}</span>
                              {lead && <span title="Leads the three stores" style={{ color: sColor(k), fontSize: 10.5, fontWeight: 800, letterSpacing: ".05em" }}>▲ LEADS</span>}
                            </div>
                            <div aria-hidden="true" style={{ height: 4, borderRadius: 4, background: "var(--bg-card-inner)", marginTop: 6, overflow: "hidden" }}>
                              <div className="sb-bar" style={{ height: "100%", borderRadius: 4, width: drawn ? w + "%" : "0%", background: v != null && v < 0 ? "var(--red)" : sColor(k), opacity: lead ? 1 : 0.55 }} />
                            </div>
                            {foot && <div style={{ color: "var(--text-secondary)", fontSize: 11, marginTop: 5 }}>{foot}</div>}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: 11.5, marginTop: 10, lineHeight: 1.5 }}>
        Hours are WhenIWork scheduled hours, including the area manager's store shifts. Revenue and gross profit count graded tickets only, so a store with ungraded tickets reads low until they are graded. Net profit is the P&amp;L after every expense.
      </div>
    </div>
  );
}

var inp = { padding: "6px 8px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 12, fontFamily: "inherit" };
var btnP = { padding: "5px 12px", borderRadius: 7, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" };
var btnS = { padding: "5px 10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 12, cursor: "pointer" };
