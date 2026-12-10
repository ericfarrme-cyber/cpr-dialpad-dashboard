'use client';
// Full employee breakdown (Matt, 2026-12-07). ADMIN ONLY -- the route refuses
// everyone else; the tab hides it too, but the route is the gate.
//
// Two ways in, one model:
//   <EmployeeBreakdown period scorecard storeFilter />              the team board
//   <EmployeeBreakdown period scorecard openName onClose drawerOnly /> one person
//
// ACCURACY RULES this file keeps:
//   * Scores and ranks come from /api/dialpad/scorecard -- the scorecard itself,
//     for the month on screen and the two before it. Nothing is re-scored here.
//   * Everything else comes from /api/dialpad/employee-breakdown, which reads each
//     source with the rule the screen that owns it uses (see that route).
//   * A figure that could not be read says so; it is never shown as 0.
//   * Ranks: 1 = best; ties share a rank; "of" counts only people with data in
//     that category that month, so a person with no audits is not "last at phones".
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import { STORES } from "@/lib/constants";
import StoreBreakdown from "@/components/StoreBreakdown";

// ─── helpers ──────────────────────────────────────────────────────────────────
var CATS = [
  { key: "sales", label: "Sales", icon: "🛍️", hint: "Accessory profit" },
  { key: "repairs", label: "Repairs", icon: "🔧", hint: "Repairs score" },
  { key: "tickets", label: "Tickets", icon: "📋", hint: "Ticket compliance" },
  { key: "phone", label: "Phone", icon: "📞", hint: "Call audit score" },
];
function prevPeriod(p, n) {
  var y = +p.slice(0, 4), m = +p.slice(5, 7) - n;
  while (m < 1) { m += 12; y--; }
  return y + "-" + String(m).padStart(2, "0");
}
function monthName(p, short) {
  var d = new Date(+p.slice(0, 4), +p.slice(5, 7) - 1, 1);
  return d.toLocaleDateString(undefined, short ? { month: "short" } : { month: "long", year: "numeric" });
}
function dayLabel(ymd) {
  var d = new Date(ymd + "T12:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
function money(n, dp) {
  if (n == null || !isFinite(n)) return "—";
  return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
}
function initials(name) { return String(name || "?").split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase(); }
function storeOf(k) { return STORES[k] || { name: k || "—", color: "var(--text-muted)" }; }
function storeShort(k) { return storeOf(k).name.replace("CPR ", ""); }
function tenure(start, today) {
  if (!start) return null;
  var a = new Date(start + "T12:00:00"), b = new Date(today + "T12:00:00");
  var months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() < a.getDate() ? 1 : 0);
  if (months < 1) { var w = Math.max(0, Math.floor((b - a) / (7 * 86400000))); return w <= 1 ? "New this week" : w + " weeks"; }
  var y = Math.floor(months / 12), m = months % 12;
  return (y ? y + " yr" + (y > 1 ? "s" : "") : "") + (y && m ? " " : "") + (m ? m + " mo" : "");
}
function scoreColor(s) { return s == null ? "var(--text-muted)" : s >= 80 ? "var(--green)" : s >= 60 ? "var(--yellow)" : s >= 40 ? "var(--orange)" : "var(--red)"; }
function tierOf(rank, of) {
  if (!rank || !of || of < 3) return null;
  var third = Math.ceil(of / 3);
  return rank <= third ? "top" : rank > of - third ? "bottom" : "middle";
}
var TIER = {
  top: { label: "Top third", color: "var(--green)", word: "best" },
  middle: { label: "Middle", color: "var(--cyan)", word: "middle-tier" },
  bottom: { label: "Bottom third", color: "var(--red)", word: "worst" },
};
function tint(c, pct) { return "color-mix(in srgb, " + c + " " + (pct || 14) + "%, transparent)"; }
function prefersReduced() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
}

// Category value from a scorecard employee row, or null when they have no data in it.
function catValue(emp, key) {
  if (!emp) return null;
  if (key === "sales") return (emp.repairs && (emp.repairs.accy_count > 0 || emp.repairs.accy_gp !== 0)) ? emp.repairs.accy_gp : null;
  if (key === "repairs") return emp.repairs ? emp.repairs.score : null;
  if (key === "tickets") return emp.compliance && emp.compliance.tickets_graded > 0 ? emp.compliance.score : null;
  if (key === "phone") return emp.audit && emp.audit.total_audits > 0 ? emp.audit.score : null;
  return null;
}
// rank of `name` in category `key` among `names` in scorecard `sc`.
function rankIn(sc, names, name, key) {
  if (!sc) return null;
  var byName = {}; (sc.employeeScores || []).forEach(function (e) { byName[e.name] = e; });
  var vals = names.map(function (n) { return { n: n, v: catValue(byName[n], key) }; }).filter(function (x) { return x.v != null; });
  var me = vals.find(function (x) { return x.n === name; });
  if (!me) return null;
  var rank = 1 + vals.filter(function (x) { return x.v > me.v; }).length;
  return { rank: rank, of: vals.length, value: me.v, tier: tierOf(rank, vals.length), others: vals.map(function (x) { return x.v; }) };
}
function median(a) {
  var v = a.filter(function (x) { return x != null && isFinite(x); }).sort(function (x, y) { return x - y; });
  if (!v.length) return null;
  var m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// ─── the model ────────────────────────────────────────────────────────────────
function buildModel(bd, scs, periods) {
  var cur = scs[0];
  var names = bd.people.map(function (p) { return p.name; });
  var byName = {}; ((cur && cur.employeeScores) || []).forEach(function (e) { byName[e.name] = e; });
  var rates = bd.people.map(function (p) { return p.gp.per_hour; });
  var teamGpHour = median(rates);
  var rules = bd.rules;

  var people = bd.people.map(function (p) {
    var emp = byName[p.name] || null;
    var ratings = {};
    CATS.forEach(function (c) {
      var r = rankIn(cur, names, p.name, c.key);
      var history = periods.map(function (per, i) { var h = rankIn(scs[i], names, p.name, c.key); return { period: per, rank: h ? h.rank : null, of: h ? h.of : null, tier: h ? h.tier : null }; });
      var full = history.filter(function (h) { return h.tier; });
      var pattern = null;
      if (full.length === 3 && full.every(function (h) { return h.tier === full[0].tier; })) {
        // Say exactly what was measured: the third, and the ranks behind it.
        // "Graded worst" would overstate a run of #7, #8, #7.
        var ranks = full.slice().reverse().map(function (h) { return "#" + h.rank; }).join(", ");
        var ofs = full.map(function (h) { return h.of; });
        var allSame = full.every(function (h) { return h.rank === full[0].rank; });
        var lead = allSame && full[0].rank === 1 ? "Ranked #1 in the company"
          : full.every(function (h) { return h.rank === h.of; }) ? "Ranked last in the company"
          : (full[0].tier === "top" ? "Top third of the company" : full[0].tier === "bottom" ? "Bottom third of the company" : "Middle of the company");
        pattern = { tier: full[0].tier, text: lead + " at " + c.label + ", 3 months running (" + ranks + " of " + Math.max.apply(null, ofs) + ")" };
      }
      ratings[c.key] = Object.assign({ rank: null, of: null, tier: null, value: null, others: [] }, r || {}, { history: history, pattern: pattern });
    });

    var warnings = [], positives = [];
    // 1. Ticket notes
    // Present or absent, not how good (Matt, 2026-12-08). Tickets whose notes the
    // grader could not read are never counted against anyone.
    var n = p.notes;
    var judged = n.with_notes + n.none;
    if (n.none > 0) {
      var share = judged ? n.none / judged : 0;
      var sev = n.none >= 10 && share >= 0.15 ? "critical" : n.none >= 3 ? "warn" : "info";
      warnings.push({ key: "notes", sev: sev, icon: "📝", title: "Tickets with no notes",
        stat: n.none, unit: n.none === 1 ? "ticket" : "tickets",
        detail: n.none + " of " + judged + " repair tickets in the last " + rules.notes_window_days + " days have no notes on them at all (" + Math.round(share * 100) + "%)." +
          (n.unread ? " " + n.unread + " more couldn't be read by the grader and aren't counted." : "") });
    }
    // 2. Attendance
    var a = p.attendance;
    if (a && a.tracked) {
      var w30 = a.windows[30], w60 = a.windows[60], w90 = a.windows[90];
      var bad30 = w30.late + w30.no_punch;
      if (w90.late + w90.no_punch > 0) {
        var lateShare30 = w30.judged ? bad30 / w30.judged : 0;
        // One late clock-in in a month is a note; two is a pattern worth a look.
        var sevA = (w30.late >= 4 || lateShare30 >= 0.25 || w30.no_punch >= 2) ? "critical" : (bad30 >= 2 || w30.no_punch >= 1) ? "warn" : "info";
        warnings.push({ key: "late", sev: sevA, icon: "⏰", title: "Late clock-ins (more than " + rules.late_after_min + " min)",
          stat: w30.late, unit: "in 30 days",
          detail: w30.late + " late in the last 30 days · " + w60.late + " in 60 · " + w90.late + " in 90" +
            (w90.no_punch ? " · " + w90.no_punch + " shift" + (w90.no_punch > 1 ? "s" : "") + " with no clock-in at all (90 days)" : "") + "." });
      } else if (w90.judged > 0) {
        positives.push({ key: "spotless", icon: "✨", text: "No late or missed shifts in 90 days (" + w90.judged + " shifts)" });
      }
    }
    // 3. Solo close, no cash close-out
    if (p.closes.missed.length) {
      warnings.push({ key: "closeout", sev: p.closes.missed.length >= 2 ? "critical" : "warn", icon: "💵", title: "Missed cash close-out on a solo close",
        stat: p.closes.missed.length, unit: p.closes.missed.length === 1 ? "night" : "nights",
        detail: "Closed alone and no close-out was filed: " + p.closes.missed.map(function (m) { return dayLabel(m.date) + " (" + storeShort(m.store) + ")"; }).join(", ") + "." });
    } else if (p.closes.solo > 0) {
      positives.push({ key: "closes", icon: "🔒", text: "Filed the close-out on all " + p.closes.solo + " solo close" + (p.closes.solo > 1 ? "s" : "") });
    }
    CATS.forEach(function (c) { var r = ratings[c.key]; if (r.rank === 1 && r.of >= 3) positives.push({ key: "best-" + c.key, icon: "🏆", text: "#1 in the company at " + c.label + " this month" }); });
    if (p.reviews.d90 > 0) positives.push({ key: "reviews", icon: "⭐", text: "Named in " + p.reviews.d90 + " Google review" + (p.reviews.d90 > 1 ? "s" : "") + " (90 days)" });

    var SEVW = { critical: 3, warn: 1, info: 0 };
    warnings.sort(function (x, y) { return SEVW[y.sev] - SEVW[x.sev]; });
    var weight = warnings.reduce(function (s, w) { return s + SEVW[w.sev]; }, 0);
    var level = warnings.some(function (w) { return w.sev === "critical"; }) ? "critical" : warnings.some(function (w) { return w.sev === "warn"; }) ? "warn" : "clear";

    return {
      raw: p, emp: emp, name: p.name, store: p.store, role: p.role,
      overall: emp ? emp.overall : null,
      ratings: ratings, warnings: warnings, positives: positives, weight: weight, level: level,
      patterns: CATS.map(function (c) { return ratings[c.key].pattern; }).filter(Boolean),
    };
  });
  // Matt, 2026-12-10: "relist from highest rank to the top-left and worst to the
  // bottom-right". The grid fills left to right, so this is overall score, high to
  // low; nobody-scored-yet goes last. Warnings still show on every card.
  people.sort(function (x, y) { return (x.overall == null ? 1 : 0) - (y.overall == null ? 1 : 0) || (y.overall || 0) - (x.overall || 0) || y.weight - x.weight || x.name.localeCompare(y.name); });
  return { people: people, teamGpHour: teamGpHour, bd: bd, periods: periods, scs: scs };
}

function useBreakdown(period, scorecard) {
  var auth = useAuth();
  var [state, setState] = useState({ loading: true, error: null, model: null });
  var [nonce, setNonce] = useState(0);
  useEffect(function () {
    var alive = true;
    setState(function (s) { return { loading: true, error: null, model: s.model }; });
    var periods = [period, prevPeriod(period, 1), prevPeriod(period, 2)];
    function sc(p, i) {
      if (i === 0 && scorecard && scorecard.period === p) return Promise.resolve(scorecard);
      return fetch("/api/dialpad/scorecard?period=" + p).then(function (r) { return r.json(); }).then(function (j) { return j && j.success ? j : null; }).catch(function () { return null; });
    }
    Promise.all([
      auth.authFetch("/api/dialpad/employee-breakdown?period=" + period).then(function (r) {
        return r.json().then(function (j) { if (!r.ok || !j.success) throw new Error(j.error || ("HTTP " + r.status)); return j; });
      }),
      Promise.all(periods.map(sc)),
    ]).then(function (res) {
      if (!alive) return;
      if (!res[1][0]) throw new Error("The scorecard for " + monthName(period) + " could not be read.");
      setState({ loading: false, error: null, model: buildModel(res[0], res[1], periods) });
    }).catch(function (e) { if (alive) setState({ loading: false, error: e.message, model: null }); });
    return function () { alive = false; };
  }, [period, scorecard && scorecard.period, nonce]);
  return Object.assign({}, state, { reload: function () { setNonce(nonce + 1); } });
}

// ─── motion primitives ────────────────────────────────────────────────────────
function useCountUp(target, dur) {
  var [v, setV] = useState(target == null ? null : 0);
  useEffect(function () {
    if (target == null || !isFinite(target)) { setV(target); return; }
    if (prefersReduced()) { setV(target); return; }
    var raf, t0 = null, d = dur || 900;
    function step(t) {
      if (t0 == null) t0 = t;
      var k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
      setV(target * e);
      if (k < 1) raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return function () { cancelAnimationFrame(raf); };
  }, [target]);
  return v;
}
function Num({ value, fmt, dur }) {
  var v = useCountUp(value, dur);
  if (value == null) return <span>—</span>;
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt ? fmt(v) : Math.round(v)}</span>;
}
function useMounted(delay) {
  var [m, setM] = useState(false);
  useEffect(function () { var t = setTimeout(function () { setM(true); }, delay || 30); return function () { clearTimeout(t); }; }, []);
  return m;
}

function Ring({ score, size, stroke, label }) {
  var mounted = useMounted(60);
  var r = (size - stroke) / 2, c = 2 * Math.PI * r;
  var pct = score == null ? 0 : Math.max(0, Math.min(100, score));
  var col = scoreColor(score);
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }} aria-label={label ? label + " " + (score == null ? "no score" : score) : undefined}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={mounted ? c - (pct / 100) * c : c}
          style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <div style={{ color: col, fontWeight: 800, fontSize: size > 70 ? 26 : 15, lineHeight: 1 }}><Num value={score} /></div>
        {size > 70 && label && <div style={{ color: "var(--text-secondary)", fontSize: 9, letterSpacing: ".08em", textTransform: "uppercase", marginTop: 3 }}>{label}</div>}
      </div>
    </div>
  );
}

// Everyone with data as a dot on a line, best on the right; this person lit.
function RankStrip({ rating, compact }) {
  var mounted = useMounted(120);
  if (!rating || !rating.rank) return <div style={{ height: compact ? 10 : 18, color: "var(--text-muted)", fontSize: 10 }}>{compact ? "" : "no data this month"}</div>;
  var of = rating.of, pos = of <= 1 ? 1 : (of - rating.rank) / (of - 1);
  var col = rating.tier ? TIER[rating.tier].color : "var(--cyan)";
  var h = compact ? 10 : 18;
  return (
    <div style={{ position: "relative", height: h, margin: compact ? "6px 4px 0" : "10px 6px 2px" }} aria-label={"rank " + rating.rank + " of " + of}>
      <div style={{ position: "absolute", left: 0, right: 0, top: h / 2 - 1, height: 2, borderRadius: 2, background: "linear-gradient(90deg, " + tint("var(--red)", 40) + ", " + tint("var(--text-muted)", 25) + ", " + tint("var(--green)", 40) + ")" }} />
      {Array.from({ length: of }).map(function (_, i) {
        var x = of <= 1 ? 100 : (i / (of - 1)) * 100;
        return <div key={i} style={{ position: "absolute", left: x + "%", top: h / 2 - 3, width: 6, height: 6, marginLeft: -3, borderRadius: 6, background: "var(--border-heavy)" }} />;
      })}
      <div className="eb-rankdot" style={{ position: "absolute", left: (mounted ? pos * 100 : 0) + "%", top: h / 2 - (compact ? 5 : 7), width: compact ? 10 : 14, height: compact ? 10 : 14, marginLeft: compact ? -5 : -7, borderRadius: 14, background: col, boxShadow: "0 0 0 3px " + tint(col, 25) + ", 0 0 14px " + tint(col, 55), transition: "left 1s cubic-bezier(.2,.9,.25,1.15)" }} />
    </div>
  );
}

function Avatar({ name, store, size }) {
  var col = storeOf(store).color;
  return (
    <div style={{ width: size, height: size, borderRadius: size, flex: "none", padding: 2, background: "conic-gradient(from 210deg, " + col + ", var(--purple), " + col + ")" }}>
      <div style={{ width: "100%", height: "100%", borderRadius: size, background: "var(--bg-card)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-primary)", fontWeight: 800, fontSize: size * 0.36, letterSpacing: ".02em" }}>{initials(name)}</div>
    </div>
  );
}

var SEV = {
  critical: { color: "var(--red)", label: "Needs attention" },
  warn: { color: "var(--orange)", label: "Watch" },
  info: { color: "var(--text-muted)", label: "Note" },
  clear: { color: "var(--green)", label: "All clear" },
};

var CSS = "\n" +
  "@keyframes eb-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } to { opacity: 1; transform: none; } }\n" +
  "@keyframes eb-fade { from { opacity: 0; } to { opacity: 1; } }\n" +
  "@keyframes eb-slide { from { transform: translateX(48px); opacity: 0; } to { transform: none; opacity: 1; } }\n" +
  "@keyframes eb-up { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }\n" +
  "@keyframes eb-stripe { from { transform: scaleY(0); } to { transform: scaleY(1); } }\n" +
  "@keyframes eb-shimmer { from { background-position: -320px 0; } to { background-position: 320px 0; } }\n" +
  "@keyframes eb-pulse { 0%,100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--red) 45%, transparent); } 50% { box-shadow: 0 0 0 6px transparent; } }\n" +
  ".eb-card { animation: eb-rise .55s cubic-bezier(.2,.8,.2,1) both; transition: transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s, border-color .25s; }\n" +
  ".eb-card:hover { transform: translateY(-3px); box-shadow: 0 14px 34px -16px rgba(0,0,0,.55); border-color: var(--border-heavy) !important; }\n" +
  ".eb-card:focus-visible, .eb-btn:focus-visible, .eb-chip:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }\n" +
  ".eb-stripe { transform-origin: top; animation: eb-stripe .7s .15s cubic-bezier(.2,.8,.2,1) both; }\n" +
  ".eb-btn { transition: background .2s, color .2s, transform .15s, border-color .2s; }\n" +
  ".eb-btn:hover { transform: translateY(-1px); }\n" +
  ".eb-btn:active { transform: translateY(0) scale(.98); }\n" +
  ".eb-section { animation: eb-rise .5s cubic-bezier(.2,.8,.2,1) both; }\n" +
  ".eb-shimmer { background: linear-gradient(90deg, var(--bg-card-inner) 0, var(--bg-hover) 160px, var(--bg-card-inner) 320px); background-size: 640px 100%; animation: eb-shimmer 1.3s linear infinite; border-radius: 8px; }\n" +
  ".eb-pulse { animation: eb-pulse 2.2s ease-in-out infinite; }\n" +
  ".eb-panel { animation: eb-slide .42s cubic-bezier(.16,1,.3,1) both; }\n" +
  "@media (max-width: 720px) { .eb-panel { animation-name: eb-up; } .eb-grid2 { grid-template-columns: 1fr !important; } .eb-grid4 { grid-template-columns: 1fr 1fr !important; } }\n" +
  ".eb-row:hover { background: var(--bg-hover); }\n";

function StyleTag() { return <style dangerouslySetInnerHTML={{ __html: CSS }} />; }

// ─── board ────────────────────────────────────────────────────────────────────
// A month a few days old ranks people on a handful of tickets and calls. Say so,
// and offer the last full month, rather than letting a week read as a verdict.
function EarlyMonth({ bd, period, onPeriod, compact }) {
  if (!bd || !bd.is_current) return null;
  var day = +bd.today.slice(8, 10);
  if (day > 10) return null;
  var last = prevPeriod(period, 1);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: compact ? "10px 12px" : "12px 16px", borderRadius: 12, marginBottom: compact ? 12 : 14,
      background: tint("var(--cyan)", 9), border: "1px solid " + tint("var(--cyan)", 35) }}>
      <span style={{ fontSize: 18 }}>🗓️</span>
      <div style={{ flex: 1, minWidth: 220, fontSize: 12.5, color: "var(--text-body)", lineHeight: 1.45 }}>
        <b style={{ color: "var(--text-primary)" }}>{monthName(period).split(" ")[0]} is {day} day{day > 1 ? "s" : ""} old.</b> Scores and ranks are built on a few days of work and will move a lot. Warnings (notes, attendance, close-outs) look back 30–90 days, so they are already reliable.
      </div>
      {onPeriod && (
        <button className="eb-btn" onClick={function () { onPeriod(last); }}
          style={{ padding: "8px 14px", borderRadius: 10, border: "none", cursor: "pointer", fontWeight: 800, fontSize: 12, background: "var(--cyan)", color: "#04121a", whiteSpace: "nowrap" }}>
          See {monthName(last)} →
        </button>
      )}
    </div>
  );
}

export default function EmployeeBreakdown({ period, scorecard, storeFilter, openName, onClose, drawerOnly, onPeriod, recordsOnly }) {
  var st = useBreakdown(period, scorecard);
  var [open, setOpen] = useState(openName || null);
  var [filter, setFilter] = useState("all");
  var [view, setView] = useState(recordsOnly ? "records" : "cards");
  useEffect(function () { if (openName) setOpen(openName); }, [openName]);
  // From the Employees tab (Matt, 2026-12-09: employment info "viewable and
  // editable in the employee tab"), opening a person lands on Employment.
  useEffect(function () {
    if (!recordsOnly || !open) return;
    var t = setTimeout(function () { var el = document.getElementById("eb-employment"); if (el) el.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" }); }, 650);
    return function () { clearTimeout(t); };
  }, [open, recordsOnly]);

  var model = st.model;
  var list = useMemo(function () {
    if (!model) return [];
    return model.people.filter(function (p) { return !storeFilter || storeFilter === "all" || p.store === storeFilter; });
  }, [model, storeFilter]);
  var shown = list.filter(function (p) { return filter === "all" || (filter === "attention" ? p.level !== "clear" : p.level === "clear"); });

  function close() { setOpen(null); if (onClose) onClose(); }

  if (drawerOnly) {
    return (
      <>
        <StyleTag />
        <Drawer name={open} model={model} loading={st.loading} error={st.error} list={model ? model.people : []} onNav={setOpen} onClose={close} period={period} reload={st.reload} onPeriod={onPeriod} />
      </>
    );
  }

  var counts = { critical: 0, warn: 0, clear: 0 };
  list.forEach(function (p) { counts[p.level]++; });

  return (
    <div>
      <StyleTag />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18 }}>
        <div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700 }}>{monthName(period)}</div>
          <h2 style={{ color: "var(--text-primary)", fontSize: 22, fontWeight: 800, margin: "4px 0 2px", letterSpacing: "-.01em" }}>{recordsOnly ? "Employment info" : view === "stores" ? "Store breakdown" : "Team breakdown"}</h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>{recordsOnly ? "Position, duties, pay, benefits, contacts and offer letters. Click a person to view or edit. Admins only." : view === "stores" ? "The three stores side by side: profit, hours, efficiency, phones, reviews and the cash log." : "Everyone on the roster, highest overall score at the top left down to the lowest at the bottom right. Click a person for the full breakdown."}</div>
        </div>
        {model && !recordsOnly && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div role="tablist" aria-label="View" style={{ display: "flex", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 999, padding: 3 }}>
            {[{ id: "cards", label: "Warnings" }, { id: "records", label: "Team records" }, { id: "stores", label: "Stores" }].map(function (v) {
              var on = view === v.id;
              return <button key={v.id} role="tab" aria-selected={on} className="eb-btn eb-chip" onClick={function () { setView(v.id); }} style={{ padding: "7px 14px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 800, background: on ? "var(--purple)" : "transparent", color: on ? "#fff" : "var(--text-secondary)" }}>{v.label}</button>;
            })}
          </div>
          {view === "cards" && <div role="tablist" aria-label="Filter people" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "Everyone", n: list.length, color: "var(--text-primary)" },
              { id: "attention", label: "Needs a look", n: counts.critical + counts.warn, color: counts.critical ? "var(--red)" : "var(--orange)" },
              { id: "clear", label: "All clear", n: counts.clear, color: "var(--green)" },
            ].map(function (f) {
              var on = filter === f.id;
              return (
                <button key={f.id} role="tab" aria-selected={on} className="eb-btn eb-chip" onClick={function () { setFilter(f.id); }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12, fontWeight: 700,
                    border: "1px solid " + (on ? f.color : "var(--border)"), background: on ? tint(f.color, 12) : "var(--bg-card)", color: on ? f.color : "var(--text-secondary)" }}>
                  {f.label}
                  <span style={{ minWidth: 20, padding: "1px 7px", borderRadius: 999, background: on ? tint(f.color, 22) : "var(--bg-card-inner)", fontVariantNumeric: "tabular-nums" }}>{f.n}</span>
                </button>
              );
            })}
          </div>}
          </div>
        )}
      </div>

      {view === "stores" && <StoreBreakdown period={period} />}
      {model && view !== "stores" && !recordsOnly && <EarlyMonth bd={model.bd} period={period} onPeriod={onPeriod} />}
      {model && view !== "stores" && !recordsOnly && <Notices bd={model.bd} hideRecords={view === "records"} />}

      {st.error && !model && <ErrorBox text={st.error} onRetry={st.reload} />}
      {st.loading && !model && <BoardSkeleton />}

      {model && view === "records" && <TeamRecords model={model} list={list} onOpen={setOpen} />}

      {model && view === "cards" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14, opacity: st.loading ? 0.6 : 1, transition: "opacity .3s" }}>
          {shown.map(function (p, i) { return <PersonCard key={p.name} p={p} i={i} onOpen={function () { setOpen(p.name); }} />; })}
          {!shown.length && (
            <div style={{ gridColumn: "1 / -1", padding: 40, textAlign: "center", color: "var(--text-secondary)", background: "var(--bg-card)", borderRadius: 14 }}>
              {filter === "attention" ? "Nobody has a warning right now." : filter === "clear" ? "Everyone has at least one thing to look at." : "Nobody on the roster for this store."}
            </div>
          )}
        </div>
      )}

      {open && <Drawer name={open} model={model} loading={st.loading} error={st.error} list={view === "records" ? list : (shown.length ? shown : list)} onNav={setOpen} onClose={close} period={period} reload={st.reload} onPeriod={onPeriod} />}
    </div>
  );
}

function Notices({ bd, hideRecords }) {
  var [copied, setCopied] = useState(false);
  var items = [];
  if (bd.attendance_error) items.push({ c: "var(--red)", t: "Attendance could not be read from WhenIWork: " + bd.attendance_error + ". Late clock-ins are missing from every card until it can." });
  if (bd.reviews_error) items.push({ c: "var(--red)", t: "Named reviews could not be read: " + bd.reviews_error + "." });
  if (bd.closeouts_unavailable) items.push({ c: "var(--orange)", t: bd.closeouts_unavailable });
  if (bd.records_unavailable && !hideRecords) items.push({ c: "var(--cyan)", t: bd.records_unavailable });
  // Tickets whose Notes section the grader failed to capture: nobody is flagged for
  // them, and a re-grade in the extension (Re-grade Ticket List) reads them again.
  var unread = [];
  bd.people.forEach(function (p) { (p.notes.unread_tickets || []).forEach(function (t) { unread.push(t.ticket_number); }); });
  if (unread.length) items.push({ c: "var(--text-muted)", unread: true,
    t: unread.length + " ticket" + (unread.length > 1 ? "s" : "") + " in the last " + bd.rules.notes_window_days + " days couldn't have " + (unread.length > 1 ? "their" : "its") + " notes read by the grader, so " + (unread.length > 1 ? "they're" : "it's") + " not counted for or against anyone. Re-grade them in the extension to fill them in." });
  if (!items.length) return null;
  function copy() {
    try { navigator.clipboard.writeText(unread.join("\n")); setCopied(true); setTimeout(function () { setCopied(false); }, 2500); } catch (e) {}
  }
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
      {items.map(function (n, i) {
        return (
          <div key={i} role={n.unread ? undefined : "alert"} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "10px 14px", borderRadius: 10, border: "1px solid " + tint(n.c, 40), background: tint(n.c, 10), color: "var(--text-primary)", fontSize: 12 }}>
            <span style={{ flex: 1, minWidth: 240 }}>{n.t}</span>
            {n.unread && <button className="eb-btn" onClick={copy} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card)", color: copied ? "var(--green)" : "var(--cyan)", fontWeight: 700, fontSize: 11.5, cursor: "pointer", whiteSpace: "nowrap" }}>{copied ? "Copied ✓" : "Copy the " + unread.length + " ticket numbers"}</button>}
          </div>
        );
      })}
    </div>
  );
}

function ErrorBox({ text, onRetry }) {
  return (
    <div role="alert" style={{ padding: 22, borderRadius: 14, border: "1px solid " + tint("var(--red)", 40), background: tint("var(--red)", 8), color: "var(--text-primary)" }}>
      <div style={{ fontWeight: 800, marginBottom: 4 }}>Could not load the breakdown</div>
      <div style={{ color: "var(--text-body)", fontSize: 13, marginBottom: 12 }}>{text}</div>
      <button className="eb-btn" onClick={onRetry} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "var(--red)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Try again</button>
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: 6 }).map(function (_, i) {
        return (
          <div key={i} style={{ background: "var(--bg-card)", borderRadius: 16, padding: 18, border: "1px solid var(--border-light)" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="eb-shimmer" style={{ width: 46, height: 46, borderRadius: 46 }} />
              <div style={{ flex: 1 }}><div className="eb-shimmer" style={{ height: 14, width: "60%", marginBottom: 8 }} /><div className="eb-shimmer" style={{ height: 10, width: "40%" }} /></div>
            </div>
            <div className="eb-shimmer" style={{ height: 54, marginTop: 16 }} />
            <div className="eb-shimmer" style={{ height: 12, marginTop: 14, width: "80%" }} />
          </div>
        );
      })}
    </div>
  );
}

function PersonCard({ p, i, onOpen }) {
  var lv = SEV[p.level];
  var ten = tenure(p.raw.start_date, new Date().toISOString().slice(0, 10));
  var shownW = p.warnings.slice(0, 3);
  return (
    <div className="eb-card" role="button" tabIndex={0} onClick={onOpen} onKeyDown={function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      aria-label={"Open full breakdown for " + p.name}
      style={{ animationDelay: (i * 55) + "ms", position: "relative", overflow: "hidden", cursor: "pointer", background: "var(--bg-card)", borderRadius: 16, padding: "18px 18px 14px 22px", border: "1px solid var(--border-light)" }}>
      <div className="eb-stripe" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: lv.color }} />
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar name={p.name} store={p.store} size={46} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ color: storeOf(p.store).color, fontWeight: 700 }}>{storeShort(p.store)}</span>
            {p.role && <span>· {p.role}</span>}
            {ten && <span>· {ten}</span>}
          </div>
        </div>
        <Ring score={p.overall} size={48} stroke={4} label="Overall" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 14 }}>
        {CATS.map(function (c) {
          var r = p.ratings[c.key];
          var col = r.tier ? TIER[r.tier].color : "var(--text-muted)";
          return (
            <div key={c.key} style={{ background: "var(--bg-card-inner)", borderRadius: 10, padding: "8px 6px 7px", textAlign: "center" }} title={c.hint + (r.rank ? ": #" + r.rank + " of " + r.of : ": no data this month")}>
              <div style={{ color: "var(--text-secondary)", fontSize: 9.5, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase" }}>{c.label}</div>
              <div style={{ color: col, fontSize: 15, fontWeight: 800, marginTop: 2 }}>{r.rank ? "#" + r.rank : "—"}</div>
              <RankStrip rating={r} compact />
            </div>
          );
        })}
      </div>

      <div style={{ display: "grid", gap: 6, marginTop: 12, minHeight: 22 }}>
        {shownW.map(function (w) {
          var c = SEV[w.sev].color;
          return (
            <div key={w.key} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: "var(--text-body)" }}>
              <span className={w.sev === "critical" ? "eb-pulse" : ""} style={{ width: 8, height: 8, borderRadius: 8, background: c, flex: "none" }} />
              <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{w.title}</span>
              <span style={{ color: c, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{w.stat} <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>{w.unit}</span></span>
            </div>
          );
        })}
        {!p.warnings.length && p.positives.slice(0, 1).map(function (x) {
          return <div key={x.key} style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>{x.icon} {x.text}</div>;
        })}
        {!p.warnings.length && !p.positives.length && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>No warnings.</div>}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--border-light)" }}>
        <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: lv.color }}>{lv.label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--cyan)" }}>Full breakdown →</span>
      </div>
    </div>
  );
}

// ─── drawer ───────────────────────────────────────────────────────────────────
function Drawer({ name, model, loading, error, list, onNav, onClose, period, reload, onPeriod }) {
  var panelRef = useRef(null);
  var closeRef = useRef(null);
  var p = model ? model.people.find(function (x) { return x.name === name; }) : null;
  var idx = list.findIndex(function (x) { return x.name === name; });
  var prev = idx > 0 ? list[idx - 1] : null, next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

  useEffect(function () {
    var prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (closeRef.current) closeRef.current.focus();
    return function () { document.body.style.overflow = prevOverflow; };
  }, []);
  useEffect(function () {
    function onKey(e) {
      var tag = (e.target && e.target.tagName) || "";
      if (e.key === "Escape") onClose();
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft" && prev) onNav(prev.name);
      if (e.key === "ArrowRight" && next) onNav(next.name);
    }
    window.addEventListener("keydown", onKey);
    return function () { window.removeEventListener("keydown", onKey); };
  }, [prev, next]);
  useEffect(function () { if (panelRef.current) panelRef.current.scrollTop = 0; }, [name]);

  return (
    <div role="dialog" aria-modal="true" aria-label={"Full breakdown for " + name} style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      {/* No backdrop-filter anywhere in here: measured on Eric's machine, a
          blurred full-screen scrim took the page from ~37 fps to ~3, with
          single frames of 15 s. A solid scrim reads the same and costs nothing. */}
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(5,7,12,.68)", animation: "eb-fade .3s both" }} />
      <div ref={panelRef} className="eb-panel" style={{ position: "relative", width: "min(940px, 100vw)", height: "100%", overflowY: "auto", background: "var(--bg-page)", borderLeft: "1px solid var(--border)", boxShadow: "-8px 0 24px rgba(0,0,0,.35)", contain: "layout paint", transform: "translateZ(0)" }}>
        {/* header */}
        <div style={{ position: "sticky", top: 0, zIndex: 2, background: "var(--bg-page)", borderBottom: "1px solid var(--border-light)", padding: "12px 20px", display: "flex", alignItems: "center", gap: 8 }}>
          <button ref={closeRef} className="eb-btn" onClick={onClose} aria-label="Close" style={iconBtn()}>✕</button>
          <div style={{ flex: 1, color: "var(--text-secondary)", fontSize: 12, fontWeight: 600 }}>Full employee breakdown · {monthName(period)}</div>
          <button className="eb-btn" onClick={function () { if (prev) onNav(prev.name); }} disabled={!prev} aria-label={prev ? "Previous: " + prev.name : "No previous person"} style={iconBtn(!prev)}>←</button>
          <span style={{ color: "var(--text-muted)", fontSize: 11, fontVariantNumeric: "tabular-nums", minWidth: 38, textAlign: "center" }}>{idx >= 0 ? (idx + 1) + " / " + list.length : ""}</span>
          <button className="eb-btn" onClick={function () { if (next) onNav(next.name); }} disabled={!next} aria-label={next ? "Next: " + next.name : "No next person"} style={iconBtn(!next)}>→</button>
        </div>

        <div style={{ padding: "18px 20px 60px" }}>
          {error && !model && <ErrorBox text={error} onRetry={reload} />}
          {loading && !model && <DrawerSkeleton />}
          {model && !p && <div style={{ color: "var(--text-secondary)", padding: 30 }}>{name} is not on the active roster.</div>}
          {model && p && <EarlyMonth bd={model.bd} period={period} onPeriod={onPeriod} compact />}
          {model && p && <PersonDetail key={p.name} p={p} model={model} period={period} reload={reload} />}
        </div>
      </div>
    </div>
  );
}
function iconBtn(disabled) {
  return { width: 34, height: 34, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", color: disabled ? "var(--text-faint)" : "var(--text-primary)", cursor: disabled ? "default" : "pointer", fontSize: 14, fontWeight: 700, opacity: disabled ? 0.5 : 1 };
}
function DrawerSkeleton() {
  return (
    <div aria-busy="true">
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}><div className="eb-shimmer" style={{ width: 72, height: 72, borderRadius: 72 }} /><div style={{ flex: 1 }}><div className="eb-shimmer" style={{ height: 22, width: "40%", marginBottom: 10 }} /><div className="eb-shimmer" style={{ height: 12, width: "30%" }} /></div></div>
      <div className="eb-shimmer" style={{ height: 120, marginTop: 24 }} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>{[0, 1, 2, 3].map(function (i) { return <div key={i} className="eb-shimmer" style={{ height: 160 }} />; })}</div>
    </div>
  );
}

function Section({ title, sub, children, delay, right, id }) {
  return (
    <section id={id} className="eb-section" style={{ animationDelay: (delay || 0) + "ms", marginTop: 26, scrollMarginTop: 70 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
        <div>
          <h3 style={{ margin: 0, color: "var(--text-primary)", fontSize: 15, fontWeight: 800, letterSpacing: "-.005em" }}>{title}</h3>
          {sub && <div style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 2 }}>{sub}</div>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function PersonDetail({ p, model, period, reload }) {
  var bd = model.bd;
  var raw = p.raw, emp = p.emp;
  var lv = SEV[p.level];
  return (
    <div>
      {/* identity */}
      <div className="eb-section" style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
        <Avatar name={p.name} store={p.store} size={72} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ color: "var(--text-primary)", fontSize: 26, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1 }}>{p.name}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 6, fontSize: 12, color: "var(--text-secondary)" }}>
            <span style={{ padding: "3px 10px", borderRadius: 999, background: tint(storeOf(p.store).color, 16), color: storeOf(p.store).color, fontWeight: 700 }}>{storeShort(p.store)}</span>
            {p.role && <span>{p.role}</span>}
            {!raw.bonus_eligible && <span style={{ padding: "3px 10px", borderRadius: 999, background: "var(--bg-card)", border: "1px solid var(--border)" }}>Salaried</span>}
            <span style={{ padding: "3px 10px", borderRadius: 999, background: tint(lv.color, 14), color: lv.color, fontWeight: 800 }}>{lv.label}</span>
            {((raw.record && raw.record.duties) || []).map(function (d) { return <Pill key={d} color={DUTY_COLOR[d] || "var(--cyan)"}>{DUTY_LABEL[d] || d}</Pill>; })}
            {raw.training && raw.training.level ? <Pill color="var(--pink)">L{raw.training.level} · {raw.training.title}</Pill> : null}
            {raw.training && raw.training.board_capable ? <Pill color="var(--orange)">🔬 Board-level</Pill> : null}
            <button className="eb-btn" onClick={function () { var el = document.getElementById("eb-employment"); if (el) el.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" }); }}
              style={{ padding: "3px 11px", borderRadius: 999, border: "1px solid " + tint("var(--purple)", 45), background: tint("var(--purple)", 10), color: "var(--purple)", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>Employment info ↓</button>
          </div>
          <TenureLine p={p} bd={bd} />
        </div>
        <Ring score={p.overall} size={96} stroke={7} label="Overall" />
      </div>

      {/* warnings */}
      <Section title={p.warnings.length ? "Needs attention" : "Warnings"} sub={p.warnings.length ? "Worst first. Open one to see exactly which tickets, nights or shifts." : null} delay={60}>
        {p.warnings.length ? (
          <div style={{ display: "grid", gap: 10 }}>
            {p.warnings.map(function (w, i) { return <WarningCard key={w.key} w={w} p={p} bd={bd} defaultOpen={i === 0 && w.sev === "critical"} />; })}
          </div>
        ) : (
          <div style={{ padding: "16px 18px", borderRadius: 14, background: tint("var(--green)", 10), border: "1px solid " + tint("var(--green)", 35), color: "var(--text-primary)", fontSize: 13, fontWeight: 600 }}>
            ✓ Nothing flagged — no ticket-notes, attendance or close-out warnings.
          </div>
        )}
        {p.positives.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            {p.positives.map(function (x) { return <span key={x.key} style={{ padding: "6px 12px", borderRadius: 999, background: tint("var(--green)", 12), color: "var(--green)", fontSize: 12, fontWeight: 700 }}>{x.icon} {x.text}</span>; })}
          </div>
        )}
      </Section>

      {/* AI overview */}
      <Overview p={p} model={model} period={period} />

      {/* ratings */}
      <Section title="Ratings" sub={"Ranked against everyone on the roster with data that month. #1 is best."} delay={180}>
        <div className="eb-grid2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {CATS.map(function (c, i) { return <RatingTile key={c.key} c={c} r={p.ratings[c.key]} p={p} bd={bd} i={i} />; })}
        </div>
      </Section>

      {/* numbers */}
      <Section title="The numbers" sub={monthName(period) + (bd.is_current ? " so far" : "")} delay={240}>
        <div className="eb-grid4" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          <Stat label="Calls answered" value={emp && emp.audit ? emp.audit.total_audits : null}
            foot={emp && emp.audit && emp.audit.total_audits ? emp.audit.opp_audits + " were new-customer calls" : "No calls with their name on the recording"}
            note="Counted when they say their name on the recording" />
          <Stat label="Gross profit / hour" value={raw.gp.per_hour} fmt={function (v) { return money(v); }}
            foot={raw.gp.per_hour == null ? "No scheduled hours yet" : "Team median " + money(model.teamGpHour)}
            footColor={raw.gp.per_hour != null && model.teamGpHour != null ? (raw.gp.per_hour >= model.teamGpHour ? "var(--green)" : "var(--orange)") : null}
            note={"Profit credited " + money(raw.gp.rate_window_gp) + " ÷ " + raw.hours.rate_window + " scheduled hrs" + (bd.gp_rate_window && bd.gp_rate_window.to ? ", through " + dayLabel(bd.gp_rate_window.to) : "")} />
          <Stat label="Named reviews" value={raw.reviews.month}
            foot={raw.reviews.d90 + " in 90 days · " + raw.reviews.all_time + " all time"}
            note={bd.reviews_error ? "Could not be read" : "Google reviews that name them (1★ excluded)"} />
          <Stat label="Hours scheduled" value={raw.hours.month} fmt={function (v) { return (Math.round(v * 10) / 10).toLocaleString(); }}
            foot={raw.gp.tickets + " tickets credited · " + money(raw.gp.month) + " profit"} note={"WhenIWork schedule, " + (bd.is_current ? "this month to date" : monthName(period))} />
        </div>
        {raw.reviews.recent.length > 0 && (
          <div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 12, background: "var(--bg-card)", border: "1px solid var(--border-light)" }}>
            <div style={{ color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>Latest review naming {p.name.split(" ")[0]}</div>
            <div style={{ color: "var(--text-body)", fontSize: 13, lineHeight: 1.5 }}>
              <span style={{ color: "var(--yellow)" }}>{"★".repeat(raw.reviews.recent[0].rating || 0)}</span>{" "}
              “{raw.reviews.recent[0].text}” <span style={{ color: "var(--text-secondary)" }}>— {raw.reviews.recent[0].author || "a customer"}, {raw.reviews.recent[0].date ? dayLabel(raw.reviews.recent[0].date) : ""}</span>
            </div>
          </div>
        )}
      </Section>

      <Attendance p={p} bd={bd} />

      <Employment p={p} bd={bd} reload={reload} />

      <Discipline p={p} bd={bd} reload={reload} />
      <CoachNotes p={p} />

      <div style={{ marginTop: 28, color: "var(--text-muted)", fontSize: 11, lineHeight: 1.6 }}>
        Scores and ranks are the Store Scorecard's own. Accessory figures are the Sales & Repairs import{bd.accessories_imported_at ? " (last imported " + new Date(bd.accessories_imported_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ")" : ""}. Profit is credited to whoever repaired the ticket. Read {new Date(bd.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}.
      </div>
    </div>
  );
}

// ─── employment record + disciplinary marks (Matt, 2026-12-08) ────────────────
// Stored in employee_records / employee_discipline (RLS on, no policies), read and
// written only through the admin route. Pay is hidden until asked for, so the panel
// can be on screen in front of the person it is about. Neither is sent to the AI.
var LEVELS = {
  coaching: { label: "Coaching", color: "var(--cyan)", hint: "A conversation, written down" },
  verbal: { label: "Verbal warning", color: "var(--yellow)", hint: "First formal step" },
  written: { label: "Written warning", color: "var(--orange)", hint: "Signed and kept on file" },
  final: { label: "Final warning", color: "var(--red)", hint: "Next step is separation" },
};
var LEVEL_ORDER = ["coaching", "verbal", "written", "final"];
function payLabel(r) {
  if (!r || r.pay_rate == null) return null;
  var n = Number(r.pay_rate);
  return r.pay_type === "salary" ? money(n) + " / year" : money(n, 2) + " / hour";
}
function longDay(ymd) { return ymd ? new Date(ymd + "T12:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null; }
function monthsBetween(a, b) {
  var x = new Date(a + "T12:00:00"), y = new Date(b + "T12:00:00");
  return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()) - (y.getDate() < x.getDate() ? 1 : 0);
}
async function post(auth, body) {
  var r = await auth.authFetch("/api/dialpad/employee-breakdown", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  var j = await r.json().catch(function () { return {}; });
  if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
  return j;
}
var inputStyle = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit" };
var labelStyle = { display: "block", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 5 };
function Field({ label, children, hint }) {
  return <label style={{ display: "block" }}><span style={labelStyle}>{label}</span>{children}{hint && <span style={{ display: "block", color: "var(--text-muted)", fontSize: 11, marginTop: 4 }}>{hint}</span>}</label>;
}
function Info({ label, value, note, muted }) {
  return (
    <div className="eb-section" style={{ background: "var(--bg-card)", borderRadius: 14, padding: "14px 14px 12px", border: "1px solid var(--border-light)" }}>
      <div style={{ color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" }}>{label}</div>
      <div style={{ color: muted ? "var(--text-muted)" : "var(--text-primary)", fontSize: 16, fontWeight: 800, marginTop: 6, lineHeight: 1.25 }}>{value}</div>
      {note && <div style={{ color: "var(--text-secondary)", fontSize: 11.5, marginTop: 6, lineHeight: 1.4 }}>{note}</div>}
    </div>
  );
}
function Pill({ color, children }) {
  return <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, background: tint(color, 16), color: color, fontWeight: 800, fontSize: 11.5, whiteSpace: "nowrap" }}>{children}</span>;
}

// One line under the name: how long they've been here, from the record.
function TenureLine({ p, bd }) {
  var r = p.raw.record;
  if (bd.records_unavailable) return null;
  if (!r || !r.start_date) return <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-secondary)" }}>Start date not set — add it under <b>Employment</b> below.</div>;
  return (
    <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-secondary)" }}>
      With the company <b style={{ color: "var(--text-primary)" }}>{tenure(r.start_date, bd.today)}</b> · since {longDay(r.start_date)}
      {r.position ? <span> · {r.position}</span> : null}
    </div>
  );
}

var DUTY_LABEL = { advanced_repair_manager: "Advanced Repair Manager", inventory_manager: "Inventory Manager", device_technician: "Device Technician" };
var DUTY_COLOR = { advanced_repair_manager: "var(--purple)", inventory_manager: "var(--cyan)", device_technician: "var(--green)" };
// Estimated yearly gross (Matt, 2026-12-10): the "real" average hourly cost from
// uploaded payroll x 36 hours a week (full time) x 52 weeks.
var FULL_TIME_HOURS = 36;
function yearlyFromHourly(h) { return h == null || !isFinite(h) ? null : Math.round(h * FULL_TIME_HOURS * 52); }
function fileToB64(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () { var s = String(fr.result); res({ data: s.slice(s.indexOf(",") + 1), media_type: file.type || "application/pdf", name: file.name }); };
    fr.onerror = function () { rej(new Error("Could not read the file.")); };
    fr.readAsDataURL(file);
  });
}
function SubHead({ children }) {
  return <div style={{ gridColumn: "1 / -1", marginTop: 6, color: "var(--text-primary)", fontSize: 12.5, fontWeight: 800, borderTop: "1px solid var(--border-light)", paddingTop: 12 }}>{children}</div>;
}

// Average pay over the last ~3 months of uploaded payroll. Blurred with pay.
function AvgPay({ a, bd, showPay, toggle }) {
  var tile = { background: "var(--bg-card)", borderRadius: 14, padding: "14px 14px 12px", border: "1px solid var(--border-light)" };
  var lab = { color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" };
  function d(x) { return new Date(x + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
  if (!a) {
    return <div className="eb-section" style={tile}><div style={lab}>Average pay · last 3 months</div><div style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 6 }}>{bd.avg_pay_unavailable || "Not on an uploaded payroll in the last 3 months."}</div></div>;
  }
  var blur = { filter: showPay ? "none" : "blur(7px)", transition: "filter .25s", cursor: "pointer", userSelect: showPay ? "auto" : "none" };
  return (
    <div className="eb-section" style={tile}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
        <div style={lab}>Average pay · last 3 months</div>
        <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{a.periods} pay period{a.periods === 1 ? "" : "s"} · {d(a.from)} – {d(a.to)}</div>
      </div>
      <div onClick={toggle} title={showPay ? "Click to hide" : "Click to show"} style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 8 }}>
        {a.per_hour != null && <div><div style={Object.assign({ color: "var(--text-primary)", fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }, blur)}>{money(a.per_hour, 2)}</div><div style={{ color: "var(--text-secondary)", fontSize: 11 }}>per hour worked</div></div>}
        {a.per_week != null && <div><div style={Object.assign({ color: "var(--text-primary)", fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }, blur)}>{money(a.per_week)}</div><div style={{ color: "var(--text-secondary)", fontSize: 11 }}>per week</div></div>}
        <div><div style={Object.assign({ color: "var(--text-primary)", fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }, blur)}>{money(a.total)}</div><div style={{ color: "var(--text-secondary)", fontSize: 11 }}>total{a.hours ? " · " + Math.round(a.hours) + " hrs" : ""}</div></div>
        {a.per_hour != null && <div style={{ paddingLeft: 18, borderLeft: "1px solid var(--border-light)" }}><div style={Object.assign({ color: "var(--purple)", fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }, blur)}>{money(yearlyFromHourly(a.per_hour))}</div><div style={{ color: "var(--text-secondary)", fontSize: 11 }}>est. per year · {FULL_TIME_HOURS} hrs/wk</div></div>}
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 8, lineHeight: 1.45 }}>From the payroll uploaded on the Profitability tab: wages plus any bonus paid through payroll, plus employer taxes — what this person costs, not their wage rate. The yearly estimate is that hourly figure × {FULL_TIME_HOURS} hours a week (full time) × 52 weeks.{a.periods < 3 ? " Fills in as more payrolls are uploaded." : ""}</div>
    </div>
  );
}

function Employment({ p, bd, reload }) {
  var auth = useAuth();
  var r = p.raw.record || {};
  var opsOff = bd.ops_fields_unavailable;
  var [editing, setEditing] = useState(false);
  var [showPay, setShowPay] = useState(false);
  var [form, setForm] = useState(null);
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var [letterBusy, setLetterBusy] = useState(false);
  var [letterMsg, setLetterMsg] = useState(null);
  var fileRef = useRef(null);
  function start() {
    var f = {
      position: r.position || p.role || "", original_position: r.original_position || "",
      promoted_on: r.promoted_on || "", start_date: r.start_date || "",
      pay_type: r.pay_type || "hourly", pay_rate: r.pay_rate == null ? "" : String(r.pay_rate), notes: r.notes || "",
    };
    if (!opsOff) Object.assign(f, {
      duties: (r.duties || []).slice(), home_store: r.home_store || p.store || "",
      last_raise_on: r.last_raise_on || "", last_raise_amount: r.last_raise_amount == null ? "" : String(r.last_raise_amount),
      health_care: r.health_care || "", pto: r.pto || "", work_email: r.work_email || "",
      emergency_name: r.emergency_name || "", emergency_relation: r.emergency_relation || "", emergency_phone: r.emergency_phone || "",
    });
    if (!opsOff && !bd.phone_unavailable) f.phone = r.phone || "";
    setForm(f); setErr(null); setEditing(true);
  }
  function set(k, v) { setForm(Object.assign({}, form, (function () { var o = {}; o[k] = v; return o; })())); }
  function toggleDuty(d) {
    var cur = form.duties || [];
    set("duties", cur.indexOf(d) >= 0 ? cur.filter(function (x) { return x !== d; }) : cur.concat([d]));
  }
  async function save() {
    setBusy(true); setErr(null);
    try { await post(auth, { action: "set_record", name: p.name, record: form }); setEditing(false); reload(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function uploadLetter(file) {
    if (!file) return;
    setLetterBusy(true); setLetterMsg(null);
    try {
      var b = await fileToB64(file);
      var j = await post(auth, { action: "offer_letter", name: p.name, file: b });
      setLetterMsg(j.responsibilities_error ? { bad: true, text: j.responsibilities_error } : { text: "Saved. Responsibilities read from the letter." });
      reload();
    } catch (e) { setLetterMsg({ bad: true, text: e.message }); }
    setLetterBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }
  var pay = payLabel(r);
  var promoted = r.promoted_on && r.original_position;
  var btn = { padding: "7px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--cyan)", fontWeight: 800, fontSize: 12, cursor: "pointer" };
  var right = !bd.records_unavailable && !editing ? (
    <button className="eb-btn" onClick={start} style={btn}>{p.raw.record ? "Edit" : "＋ Add details"}</button>
  ) : null;
  function blurred(v, size) {
    return (
      <button className="eb-btn" onClick={function () { setShowPay(!showPay); }} aria-label={showPay ? "Hide pay" : "Show pay"}
        style={{ display: "block", marginTop: 6, padding: 0, border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", fontFamily: "inherit", fontSize: size || 18, fontWeight: 800, filter: showPay ? "none" : "blur(7px)", transition: "filter .25s", userSelect: showPay ? "auto" : "none", textAlign: "left" }}>{v}</button>
    );
  }
  var tile = { background: "var(--bg-card)", borderRadius: 14, padding: "14px 14px 12px", border: "1px solid var(--border-light)" };
  var tileLabel = { color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" };

  var body;
  if (bd.records_unavailable) {
    body = <div style={{ padding: "14px 16px", borderRadius: 12, background: tint("var(--cyan)", 8), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 12.5 }}>{bd.records_unavailable}</div>;
  } else if (editing) {
    var today = bd.today;
    body = (
      <div style={{ background: "var(--bg-card)", borderRadius: 16, padding: 18, border: "1px solid " + tint("var(--purple)", 35), animation: "eb-rise .35s both" }}>
        <div className="eb-grid2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Field label="Position"><input style={inputStyle} value={form.position} onChange={function (e) { set("position", e.target.value); }} placeholder="e.g. Store Manager" autoFocus /></Field>
          <Field label="Start date"><input style={inputStyle} type="date" max={today} value={form.start_date} onChange={function (e) { set("start_date", e.target.value); }} /></Field>
          <Field label="Hired as" hint="Their original position, if it's changed"><input style={inputStyle} value={form.original_position} onChange={function (e) { set("original_position", e.target.value); }} placeholder="e.g. Device Professional" /></Field>
          <Field label="Promoted on" hint="When they moved off the original position"><input style={inputStyle} type="date" max={today} value={form.promoted_on} onChange={function (e) { set("promoted_on", e.target.value); }} /></Field>
          {!opsOff && (
            <div style={{ gridColumn: "1 / -1" }}>
              <span style={labelStyle}>Duties</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {Object.keys(DUTY_LABEL).map(function (d) {
                  var on = (form.duties || []).indexOf(d) >= 0;
                  return <button key={d} type="button" role="checkbox" aria-checked={on} className="eb-btn" onClick={function () { toggleDuty(d); }}
                    style={{ padding: "7px 13px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, border: "1px solid " + (on ? DUTY_COLOR[d] : "var(--border)"), background: on ? tint(DUTY_COLOR[d], 18) : "transparent", color: on ? DUTY_COLOR[d] : "var(--text-secondary)" }}>{on ? "✓ " : ""}{DUTY_LABEL[d]}</button>;
                })}
              </div>
              <span style={{ display: "block", color: "var(--text-muted)", fontSize: 11, marginTop: 5 }}>On top of their position. An Inventory Manager is the store's inventory lead (filing the damage &amp; shrinkage report and logging expenses also needs a manager login); the Advanced Repair Manager approves expenses over budget and runs Coaching &amp; Training; Device Technician is a label with no extra permissions yet. <b>Inventory Manager or Advanced Repair Manager makes their dashboard login a Manager; neither makes it an Employee</b> — saved with this form.</span>
            </div>
          )}
          {!opsOff && <Field label="Home store" hint="Which store their inventory duties cover">
            <select style={inputStyle} value={form.home_store} onChange={function (e) { set("home_store", e.target.value); }}>
              <option value="">Not set</option>
              {["fishers", "bloomington", "indianapolis"].map(function (s) { return <option key={s} value={s}>{storeShort(s)}</option>; })}
            </select>
          </Field>}
          {!opsOff && <Field label="Work email"><input style={inputStyle} type="email" value={form.work_email} onChange={function (e) { set("work_email", e.target.value); }} placeholder="name@cpr-stores.com" /></Field>}
          {!opsOff && !bd.phone_unavailable && <Field label="Phone" hint="Shown on the Company Directory to everyone in the company"><input style={inputStyle} inputMode="tel" value={form.phone} onChange={function (e) { set("phone", e.target.value); }} placeholder="(317) 555-0100" /></Field>}

          <SubHead>Pay</SubHead>
          <Field label="Gross pay">
            <div style={{ display: "flex", gap: 8 }}>
              <input style={Object.assign({}, inputStyle, { flex: 1 })} inputMode="decimal" value={form.pay_rate} onChange={function (e) { set("pay_rate", e.target.value); }} placeholder={form.pay_type === "salary" ? "per year" : "per hour"} />
              <div role="radiogroup" aria-label="Pay type" style={{ display: "flex", background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 9, padding: 3 }}>
                {["hourly", "salary"].map(function (t) {
                  var on = form.pay_type === t;
                  return <button key={t} type="button" role="radio" aria-checked={on} className="eb-btn" onClick={function () { set("pay_type", t); }} style={{ padding: "5px 11px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, background: on ? "var(--purple)" : "transparent", color: on ? "#fff" : "var(--text-secondary)" }}>{t === "hourly" ? "Hourly" : "Salary"}</button>;
                })}
              </div>
            </div>
          </Field>
          {!opsOff ? (
            <Field label="Last raise" hint="Date, and how much it went up by">
              <div style={{ display: "flex", gap: 8 }}>
                <input style={Object.assign({}, inputStyle, { flex: 1.2 })} type="date" max={today} value={form.last_raise_on} onChange={function (e) { set("last_raise_on", e.target.value); }} />
                <input style={Object.assign({}, inputStyle, { flex: 1 })} inputMode="decimal" value={form.last_raise_amount} onChange={function (e) { set("last_raise_amount", e.target.value); }} placeholder={form.pay_type === "salary" ? "$ / year" : "$ / hour"} />
              </div>
            </Field>
          ) : <div />}

          {!opsOff && <SubHead>Benefits</SubHead>}
          {!opsOff && <Field label="Health care offered"><input style={inputStyle} value={form.health_care} onChange={function (e) { set("health_care", e.target.value); }} placeholder="e.g. Offered, declined · or None" /></Field>}
          {!opsOff && <Field label="PTO offered"><input style={inputStyle} value={form.pto} onChange={function (e) { set("pto", e.target.value); }} placeholder="e.g. 5 days a year" /></Field>}

          {!opsOff && <SubHead>Emergency contact</SubHead>}
          {!opsOff && <Field label="Name"><input style={inputStyle} value={form.emergency_name} onChange={function (e) { set("emergency_name", e.target.value); }} /></Field>}
          {!opsOff && <Field label="Phone · relationship">
            <div style={{ display: "flex", gap: 8 }}>
              <input style={Object.assign({}, inputStyle, { flex: 1.2 })} inputMode="tel" value={form.emergency_phone} onChange={function (e) { set("emergency_phone", e.target.value); }} placeholder="Phone" />
              <input style={Object.assign({}, inputStyle, { flex: 1 })} value={form.emergency_relation} onChange={function (e) { set("emergency_relation", e.target.value); }} placeholder="e.g. Mother" />
            </div>
          </Field>}

          <div style={{ gridColumn: "1 / -1" }}><Field label="Notes"><input style={inputStyle} value={form.notes} onChange={function (e) { set("notes", e.target.value); }} placeholder="Optional" /></Field></div>
        </div>
        {opsOff && <div style={{ marginTop: 12, color: "var(--text-secondary)", fontSize: 12 }}>{opsOff}</div>}
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 16, flexWrap: "wrap" }}>
          <button className="eb-btn" onClick={save} disabled={busy} style={{ padding: "9px 18px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: busy ? "wait" : "pointer" }}>{busy ? "Saving…" : "Save"}</button>
          <button className="eb-btn" onClick={function () { setEditing(false); setErr(null); }} style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer" }}>Cancel</button>
          {err && <span role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</span>}
        </div>
      </div>
    );
  } else if (!p.raw.record) {
    body = <div style={{ padding: "16px 18px", borderRadius: 14, background: "var(--bg-card)", border: "1px dashed var(--border)", color: "var(--text-secondary)", fontSize: 13 }}>Nothing recorded yet. Add their position, start date and pay.</div>;
  } else {
    var duties = r.duties || [];
    var resp = r.responsibilities && Array.isArray(r.responsibilities.items) ? r.responsibilities : null;
    body = (
      <div style={{ display: "grid", gap: 10 }}>
        <div className="eb-grid4" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          <Info label="Position" value={r.position || "Not set"} muted={!r.position} />
          <Info label="Hired as" value={r.original_position || r.position || "Not set"} muted={!(r.original_position || r.position)}
            note={promoted ? "Promoted " + longDay(r.promoted_on) + (r.start_date ? " · after " + Math.max(0, monthsBetween(r.start_date, r.promoted_on)) + " months" : "") : (r.original_position ? "Promotion date not set" : null)} />
          <Info label="Started" value={r.start_date ? longDay(r.start_date) : "Not set"} muted={!r.start_date} note={r.start_date ? tenure(r.start_date, bd.today) + " with the company" : null} />
          <div className="eb-section" style={tile}>
            <div style={tileLabel}>Gross pay</div>
            {pay ? blurred(pay) : <div style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 6 }}>Not set</div>}
            {pay && <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 6 }}>{showPay ? "Click to hide" : "Hidden — click to show"}</div>}
          </div>
        </div>
        <AvgPay a={p.raw.avg_pay} bd={bd} showPay={showPay} toggle={function () { setShowPay(!showPay); }} />
        {opsOff ? (
          <div style={{ padding: "12px 14px", borderRadius: 12, background: tint("var(--cyan)", 8), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 12.5 }}>{opsOff}</div>
        ) : (
          <>
            <div className="eb-grid4" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
              <div className="eb-section" style={tile}>
                <div style={tileLabel}>Duties</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {duties.length ? duties.map(function (d) { return <Pill key={d} color={DUTY_COLOR[d] || "var(--cyan)"}>{DUTY_LABEL[d] || d}</Pill>; }) : <span style={{ color: "var(--text-muted)", fontSize: 13 }}>None</span>}
                </div>
              </div>
              <Info label="Home store" value={r.home_store ? storeShort(r.home_store) : "Not set"} muted={!r.home_store} note={!r.home_store && p.store ? "Roster store is " + storeShort(p.store) : null} />
              <div className="eb-section" style={tile}>
                <div style={tileLabel}>Last raise</div>
                {r.last_raise_on ? (
                  <>
                    <div style={{ color: "var(--text-primary)", fontSize: 16, fontWeight: 800, marginTop: 6 }}>{longDay(r.last_raise_on)}</div>
                    <div style={{ color: "var(--text-secondary)", fontSize: 11.5, marginTop: 4 }}>{monthsBetween(r.last_raise_on, bd.today)} months ago{r.last_raise_amount != null ? " · " : ""}{r.last_raise_amount != null ? <span style={{ filter: showPay ? "none" : "blur(6px)", transition: "filter .25s", cursor: "pointer" }} onClick={function () { setShowPay(!showPay); }}>+{money(Number(r.last_raise_amount), r.pay_type === "salary" ? 0 : 2)}</span> : null}</div>
                  </>
                ) : <div style={{ color: "var(--text-muted)", fontSize: 16, fontWeight: 800, marginTop: 6 }}>Not recorded</div>}
              </div>
              <Info label="Work email" value={r.work_email ? <a href={"mailto:" + r.work_email} style={{ color: "var(--cyan)", fontSize: 13.5, wordBreak: "break-all" }}>{r.work_email}</a> : "Not set"} muted={!r.work_email}
                note={bd.phone_unavailable ? null : r.phone ? <a href={"tel:" + r.phone} style={{ color: "var(--cyan)", fontWeight: 700 }}>📞 {r.phone}</a> : "No phone on file"} />
            </div>
            <div className="eb-grid2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="eb-section" style={tile}>
                <div style={tileLabel}>Benefits</div>
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", marginTop: 8, fontSize: 13 }}>
                  <span style={{ color: "var(--text-secondary)" }}>Health care</span><span style={{ color: r.health_care ? "var(--text-primary)" : "var(--text-muted)", fontWeight: 700 }}>{r.health_care || "Not recorded"}</span>
                  <span style={{ color: "var(--text-secondary)" }}>PTO</span><span style={{ color: r.pto ? "var(--text-primary)" : "var(--text-muted)", fontWeight: 700 }}>{r.pto || "Not recorded"}</span>
                </div>
              </div>
              <div className="eb-section" style={tile}>
                <div style={tileLabel}>Emergency contact</div>
                {r.emergency_name || r.emergency_phone ? (
                  <div style={{ marginTop: 8, fontSize: 13 }}>
                    <div style={{ color: "var(--text-primary)", fontWeight: 800 }}>{r.emergency_name || "—"}{r.emergency_relation ? <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}> · {r.emergency_relation}</span> : null}</div>
                    {r.emergency_phone && <a href={"tel:" + r.emergency_phone} style={{ color: "var(--cyan)", fontWeight: 700, display: "inline-block", marginTop: 4 }}>{r.emergency_phone}</a>}
                  </div>
                ) : <div style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 8 }}>Not recorded</div>}
              </div>
            </div>
            <div className="eb-section" style={tile}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <div style={tileLabel}>Offer letter &amp; responsibilities</div>
                  <div style={{ color: "var(--text-secondary)", fontSize: 11.5, marginTop: 4 }}>
                    {r.offer_letter_path
                      ? <>On file{r.offer_letter_at ? " since " + longDay(String(r.offer_letter_at).slice(0, 10)) : ""} · {r.offer_letter_url ? <a href={r.offer_letter_url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", fontWeight: 700 }}>Open {r.offer_letter_name || "the letter"}</a> : "link unavailable"}</>
                      : "No offer letter uploaded. Upload a PDF or a photo; the responsibilities are read from it (pay terms are not)."}
                  </div>
                </div>
                <label className="eb-btn" style={Object.assign({}, btn, { display: "inline-block", opacity: letterBusy ? 0.6 : 1, cursor: letterBusy ? "wait" : "pointer" })}>
                  {letterBusy ? "Reading the letter…" : r.offer_letter_path ? "Replace letter" : "＋ Upload offer letter"}
                  <input ref={fileRef} type="file" accept="application/pdf,image/*" disabled={letterBusy} style={{ display: "none" }} onChange={function (e) { uploadLetter(e.target.files && e.target.files[0]); }} />
                </label>
              </div>
              {letterMsg && <div role={letterMsg.bad ? "alert" : "status"} style={{ marginTop: 8, fontSize: 12.5, color: letterMsg.bad ? "var(--red)" : "var(--green)" }}>{letterMsg.text}</div>}
              {resp && (
                resp.items.length ? (
                  <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                    {resp.items.map(function (t, i) {
                      return <li key={i} style={{ display: "flex", gap: 9, fontSize: 13, color: "var(--text-body)", lineHeight: 1.45, animation: "eb-rise .35s both", animationDelay: (i * 35) + "ms" }}><span aria-hidden="true" style={{ color: "var(--purple)", fontWeight: 900 }}>›</span><span>{t}</span></li>;
                    })}
                  </ul>
                ) : <div style={{ marginTop: 10, color: "var(--text-secondary)", fontSize: 12.5 }}>The letter on file does not list any responsibilities.</div>
              )}
              {resp && resp.position && r.position && resp.position.toLowerCase() !== String(r.position).toLowerCase() && (
                <div style={{ marginTop: 10, color: "var(--orange)", fontSize: 12 }}>The letter offers “{resp.position}”; the record says “{r.position}”.</div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <Section id="eb-employment" title="Employment" sub={r.updated_by ? "Last updated by " + r.updated_by + " · " + new Date(r.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Position, duties, pay, benefits and contacts. Admins only; never sent to the AI."} delay={340} right={right}>
      {!editing && <LoginRole p={p} />}
      {body}
      {!editing && r.notes ? <div style={{ marginTop: 10, color: "var(--text-body)", fontSize: 12.5 }}>{r.notes}</div> : null}
    </Section>
  );
}

// Dashboard login. The role FOLLOWS THE DUTIES (Eric, 2026-12-10): Inventory
// Manager or Advanced Repair Manager = Manager login, otherwise Employee. Set the
// duties under Edit; the route changes the login when they are saved.
function LoginRole({ p }) {
  var logins = p.raw.logins || [];
  var l = logins[0];
  var duties = (p.raw.record && p.raw.record.duties) || [];
  var arm = duties.indexOf("advanced_repair_manager") >= 0;
  var im = duties.indexOf("inventory_manager") >= 0;
  var wrap = { display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", padding: "12px 14px", borderRadius: 14, background: "var(--bg-card)", border: "1px solid var(--border-light)", marginBottom: 10 };
  var lab = { color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" };
  if (!logins.length) return <div className="eb-section" style={wrap}><span style={lab}>Dashboard login</span><span style={{ color: "var(--text-muted)", fontSize: 13 }}>None — add one on the Admin tab.</span></div>;
  if (logins.length > 1) return <div className="eb-section" style={wrap}><span style={lab}>Dashboard login</span><span style={{ color: "var(--orange)", fontSize: 13 }}>{logins.length} logins ({logins.map(function (x) { return x.email; }).join(", ")}) — sort it out on the Admin tab.</span></div>;
  var want = l.role === "admin" ? "admin" : (arm || im) ? "manager" : "employee";
  var color = l.role === "admin" ? "var(--pink)" : l.role === "manager" ? "var(--purple)" : "var(--text-secondary)";
  return (
    <div className="eb-section" style={wrap}>
      <div style={{ minWidth: 150 }}>
        <div style={lab}>Dashboard login</div>
        <div style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 2, wordBreak: "break-all" }}>{l.email}</div>
      </div>
      <span style={{ padding: "6px 14px", borderRadius: 999, background: tint(color, 14), color: color, fontWeight: 800, fontSize: 12.5, textTransform: "capitalize" }}>{l.role}</span>
      <div style={{ flex: 1, minWidth: 220, color: "var(--text-secondary)", fontSize: 12, lineHeight: 1.45 }}>
        {l.role === "admin" ? "Sees everything. Admin access is changed on the Admin tab only."
          : arm ? "Set by the Advanced Repair Manager duty: every store, Coaching & Training, Schedule and Non-Phone Repair Traffic, plus the manager view."
          : im ? "Set by the Inventory Manager duty: Call Performance, Phone Audit, Ticket Compliance, Price & Demand, and Cash & Controls and Store Tasks for their own store."
          : "No manager duty, so an Employee login: the store dashboard and their own My Performance. Give them a duty under Edit to change it."}
        {l.role !== "admin" && want !== l.role && <div style={{ color: "var(--orange)", marginTop: 4 }}>Doesn't match their duties yet — it updates the next time Employment is saved.</div>}
      </div>
    </div>
  );
}

// Notes recorded on Coaching & Training (Matt, 2026-12-10: "As information is
// updated here, it should automatically update the full breakdown"). Read-only
// here; they are added and removed on that tab.
function CoachNotes({ p }) {
  var notes = p.raw.coach_notes || [];
  if (!notes.length) return null;
  var K = { note: ["📝", "var(--text-secondary)"], lateness: ["⏰", "var(--orange)"], praise: ["🌟", "var(--green)"] };
  return (
    <Section title="Coaching notes" sub="Added on Coaching & Training." delay={420}>
      <div style={{ display: "grid", gap: 2 }}>
        {notes.slice(0, 12).map(function (n) {
          var k = K[n.kind] || K.note;
          return <div key={n.id} style={{ display: "grid", gridTemplateColumns: "96px 22px minmax(0, 1fr)", gap: 8, padding: "8px 0", borderTop: "1px solid var(--border-light)", fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{longDay(n.note_date)}</span>
            <span>{k[0]}</span>
            <span style={{ color: "var(--text-body)" }}>{n.body}<span style={{ color: "var(--text-muted)", fontSize: 11 }}> · {n.recorded_by}</span></span>
          </div>;
        })}
        {notes.length > 12 && <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>Showing 12 of {notes.length}. The rest are on Coaching &amp; Training.</div>}
      </div>
    </Section>
  );
}

function Discipline({ p, bd, reload }) {
  var auth = useAuth();
  var marks = p.raw.marks || [];
  var [adding, setAdding] = useState(false);
  var [form, setForm] = useState({ mark_date: bd.today, level: "coaching", reason: "", note: "" });
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var [confirmId, setConfirmId] = useState(null);
  var yearAgo = (function () { var d = new Date(bd.today + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() - 1); return d.toISOString().slice(0, 10); })();
  var recent = marks.filter(function (m) { return m.mark_date >= yearAgo; });
  var top = recent.reduce(function (a, m) { return Math.max(a, LEVEL_ORDER.indexOf(m.level)); }, -1);
  function set(k, v) { var o = Object.assign({}, form); o[k] = v; setForm(o); }
  async function save() {
    setBusy(true); setErr(null);
    try { await post(auth, { action: "add_mark", name: p.name, mark: form }); setAdding(false); setForm({ mark_date: bd.today, level: "coaching", reason: "", note: "" }); reload(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function remove(id) {
    setBusy(true); setErr(null);
    try { await post(auth, { action: "remove_mark", id: id }); setConfirmId(null); reload(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  var right = !bd.records_unavailable && !adding ? (
    <button className="eb-btn" onClick={function () { setErr(null); setAdding(true); }} style={{ padding: "7px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--orange)", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>＋ Record a mark</button>
  ) : null;
  return (
    <Section title={<span>Disciplinary record <span style={{ marginLeft: 6, padding: "2px 8px", borderRadius: 999, border: "1px solid var(--border)", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 700, verticalAlign: "middle" }}>work in progress</span></span>}
      sub="Progressive discipline, oldest step first. The highest step in the last 12 months is lit." delay={380} right={right}>
      {bd.records_unavailable ? (
        <div style={{ padding: "14px 16px", borderRadius: 12, background: tint("var(--cyan)", 8), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 12.5 }}>{bd.records_unavailable}</div>
      ) : (
        <div>
          {/* the ladder */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 12 }}>
            {LEVEL_ORDER.map(function (k, i) {
              var L = LEVELS[k], reached = i <= top, here = i === top;
              var n = recent.filter(function (m) { return m.level === k; }).length;
              return (
                <div key={k} style={{ position: "relative", padding: "10px 10px 9px", borderRadius: 12, background: reached ? tint(L.color, here ? 20 : 10) : "var(--bg-card)", border: "1px solid " + (here ? L.color : "var(--border-light)"), transition: "all .3s" }}>
                  <div style={{ color: reached ? L.color : "var(--text-secondary)", fontSize: 12, fontWeight: 800 }}>{i + 1}. {L.label}</div>
                  <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 2 }}>{n ? n + " in 12 months" : L.hint}</div>
                </div>
              );
            })}
          </div>
          {adding && (
            <div style={{ background: "var(--bg-card)", borderRadius: 16, padding: 18, border: "1px solid " + tint("var(--orange)", 40), marginBottom: 12, animation: "eb-rise .35s both" }}>
              <div className="eb-grid2" style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 14 }}>
                <Field label="Date"><input style={inputStyle} type="date" max={bd.today} value={form.mark_date} onChange={function (e) { set("mark_date", e.target.value); }} /></Field>
                <Field label="Step">
                  <div role="radiogroup" aria-label="Step" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {LEVEL_ORDER.map(function (k) {
                      var on = form.level === k, L = LEVELS[k];
                      return <button key={k} type="button" role="radio" aria-checked={on} className="eb-btn" onClick={function () { set("level", k); }} style={{ padding: "8px 12px", borderRadius: 9, cursor: "pointer", fontSize: 12, fontWeight: 800, border: "1px solid " + (on ? L.color : "var(--border)"), background: on ? tint(L.color, 16) : "var(--bg-input)", color: on ? L.color : "var(--text-secondary)" }}>{L.label}</button>;
                    })}
                  </div>
                </Field>
              </div>
              <div style={{ marginTop: 14 }}><Field label="What it was for (required)"><input style={inputStyle} value={form.reason} onChange={function (e) { set("reason", e.target.value); }} placeholder="e.g. Third late clock-in this month" autoFocus /></Field></div>
              <div style={{ marginTop: 14 }}><Field label="Details"><textarea style={Object.assign({}, inputStyle, { minHeight: 70, resize: "vertical" })} value={form.note} onChange={function (e) { set("note", e.target.value); }} placeholder="What was said, what was agreed, what happens next" /></Field></div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
                <button className="eb-btn" onClick={save} disabled={busy} style={{ padding: "9px 18px", borderRadius: 10, border: "none", background: "var(--orange)", color: "#1a0d00", fontWeight: 800, fontSize: 13, cursor: busy ? "wait" : "pointer" }}>{busy ? "Saving…" : "Record it"}</button>
                <button className="eb-btn" onClick={function () { setAdding(false); setErr(null); }} style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer" }}>Cancel</button>
                {err && <span role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</span>}
              </div>
            </div>
          )}
          {marks.length ? (
            <div style={{ display: "grid", gap: 8 }}>
              {marks.map(function (m) {
                var L = LEVELS[m.level] || LEVELS.coaching, old = m.mark_date < yearAgo;
                return (
                  <div key={m.id} style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 14, alignItems: "start", padding: "12px 14px", borderRadius: 12, background: "var(--bg-card)", border: "1px solid var(--border-light)", borderLeft: "4px solid " + L.color, opacity: old ? 0.6 : 1 }}>
                    <div style={{ minWidth: 108 }}>
                      <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 12.5 }}>{longDay(m.mark_date)}</div>
                      <div style={{ marginTop: 4 }}><Pill color={L.color}>{L.label}</Pill></div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: "var(--text-primary)", fontWeight: 700, fontSize: 13 }}>{m.reason}</div>
                      {m.note && <div style={{ color: "var(--text-body)", fontSize: 12.5, marginTop: 4, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{m.note}</div>}
                      <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 6 }}>Recorded by {m.recorded_by || "—"}{old ? " · over 12 months ago" : ""}</div>
                    </div>
                    {confirmId === m.id ? (
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span style={{ color: "var(--text-secondary)", fontSize: 11.5 }}>Remove for good?</span>
                        <button className="eb-btn" onClick={function () { remove(m.id); }} disabled={busy} style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "var(--red)", color: "#fff", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>Remove</button>
                        <button className="eb-btn" onClick={function () { setConfirmId(null); }} style={{ padding: "5px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 11.5, cursor: "pointer" }}>Keep</button>
                      </div>
                    ) : (
                      <button className="eb-btn" onClick={function () { setConfirmId(m.id); }} aria-label="Remove this mark" style={{ padding: "4px 9px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-muted)", fontSize: 11, cursor: "pointer" }}>Remove</button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : !adding ? (
            <div style={{ padding: "14px 16px", borderRadius: 12, background: tint("var(--green)", 8), border: "1px solid " + tint("var(--green)", 28), color: "var(--text-primary)", fontSize: 12.5, fontWeight: 600 }}>No disciplinary marks on file.</div>
          ) : null}
          {err && !adding && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5, marginTop: 8 }}>{err}</div>}
        </div>
      )}
    </Section>
  );
}

// The whole team in one table (Matt: "a full breakdown of employees from position to
// wage, start date, and date promoted"). Pay stays blurred until asked for.
function TeamRecords({ model, list, onOpen }) {
  var [showPay, setShowPay] = useState(false);
  var bd = model.bd;
  if (bd.records_unavailable) return <div style={{ padding: 20, borderRadius: 14, background: tint("var(--cyan)", 8), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 13 }}>{bd.records_unavailable}</div>;
  var yearAgo = (function () { var d = new Date(bd.today + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() - 1); return d.toISOString().slice(0, 10); })();
  var th = { textAlign: "left", padding: "10px 12px", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", whiteSpace: "nowrap", borderBottom: "1px solid var(--border)" };
  var td = { padding: "12px", fontSize: 13, color: "var(--text-body)", borderBottom: "1px solid var(--border-light)", whiteSpace: "nowrap" };
  return (
    <div className="eb-section" style={{ background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-light)", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderBottom: "1px solid var(--border-light)", gap: 10, flexWrap: "wrap" }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>Click a row for the full breakdown and to edit the record.</div>
        <button className="eb-btn" onClick={function () { setShowPay(!showPay); }} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--cyan)", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>{showPay ? "Hide pay" : "Show pay"}</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
          <thead><tr>
            {["Employee", "Position", "Duties", "Hired as", "Promoted", "Started", "Tenure", "Gross pay", "Avg pay / hr · 3 mo", "Est. yearly · " + FULL_TIME_HOURS + " h/wk", "Last raise", "Marks · 12 mo"].map(function (h) { return <th key={h} style={th}>{h}</th>; })}
          </tr></thead>
          <tbody>
            {list.map(function (p) {
              var r = p.raw.record || {};
              var recent = (p.raw.marks || []).filter(function (m) { return m.mark_date >= yearAgo; });
              var top = recent.reduce(function (a, m) { return Math.max(a, LEVEL_ORDER.indexOf(m.level)); }, -1);
              var pay = payLabel(r);
              return (
                <tr key={p.name} className="eb-row" onClick={function () { onOpen(p.name); }} style={{ cursor: "pointer" }}>
                  <td style={td}><div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar name={p.name} store={p.store} size={30} /><div><div style={{ color: "var(--text-primary)", fontWeight: 800 }}>{p.name}</div><div style={{ color: storeOf(p.store).color, fontSize: 11, fontWeight: 700 }}>{storeShort(p.store)}</div></div></div></td>
                  <td style={td}>{r.position || <span style={{ color: "var(--text-muted)" }}>{p.role || "—"}</span>}</td>
                  <td style={td}>{(r.duties || []).length ? <div style={{ display: "flex", gap: 4 }}>{r.duties.map(function (d) { return <Pill key={d} color={DUTY_COLOR[d] || "var(--cyan)"}>{(DUTY_LABEL[d] || d).replace("Advanced Repair Manager", "ARM")}</Pill>; })}</div> : "—"}</td>
                  <td style={td}>{r.original_position || "—"}</td>
                  <td style={td}>{r.promoted_on ? longDay(r.promoted_on) : "—"}</td>
                  <td style={td}>{r.start_date ? longDay(r.start_date) : <span style={{ color: "var(--orange)" }}>Not set</span>}</td>
                  <td style={td}>{r.start_date ? tenure(r.start_date, bd.today) : "—"}</td>
                  <td style={Object.assign({}, td, { fontWeight: 700, color: "var(--text-primary)" })}>{pay ? <span style={{ filter: showPay ? "none" : "blur(6px)", transition: "filter .25s" }}>{pay}</span> : "—"}</td>
                  <td style={Object.assign({}, td, { fontWeight: 700, color: "var(--text-primary)" })}>{p.raw.avg_pay && p.raw.avg_pay.per_hour != null ? <span style={{ filter: showPay ? "none" : "blur(6px)", transition: "filter .25s" }}>{money(p.raw.avg_pay.per_hour, 2)}</span> : "—"}</td>
                  <td style={Object.assign({}, td, { fontWeight: 700, color: "var(--purple)" })}>{p.raw.avg_pay && p.raw.avg_pay.per_hour != null ? <span style={{ filter: showPay ? "none" : "blur(6px)", transition: "filter .25s" }}>{money(yearlyFromHourly(p.raw.avg_pay.per_hour))}</span> : "—"}</td>
                  <td style={td}>{r.last_raise_on ? longDay(r.last_raise_on) : "—"}</td>
                  <td style={td}>{recent.length ? <Pill color={LEVELS[LEVEL_ORDER[top]].color}>{recent.length} · {LEVELS[LEVEL_ORDER[top]].label}</Pill> : <span style={{ color: "var(--green)", fontWeight: 700 }}>None</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WarningCard({ w, p, bd, defaultOpen }) {
  var [open, setOpen] = useState(!!defaultOpen);
  var c = SEV[w.sev].color;
  var raw = p.raw;
  return (
    <div style={{ borderRadius: 14, border: "1px solid " + tint(c, 35), background: "linear-gradient(135deg, " + tint(c, 10) + ", var(--bg-card) 70%)", overflow: "hidden" }}>
      <button className="eb-btn" onClick={function () { setOpen(!open); }} aria-expanded={open}
        style={{ width: "100%", textAlign: "left", display: "flex", gap: 14, alignItems: "center", padding: "14px 16px", background: "transparent", border: "none", cursor: "pointer", color: "inherit", fontFamily: "inherit" }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: tint(c, 18), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flex: "none" }}>{w.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 14 }}>{w.title}</div>
          <div style={{ color: "var(--text-body)", fontSize: 12.5, marginTop: 2, lineHeight: 1.45 }}>{w.detail}</div>
        </div>
        <div style={{ textAlign: "right", flex: "none" }}>
          <div style={{ color: c, fontSize: 26, fontWeight: 800, lineHeight: 1 }}><Num value={w.stat} /></div>
          <div style={{ color: "var(--text-secondary)", fontSize: 10.5 }}>{w.unit}</div>
        </div>
        <span style={{ color: "var(--text-secondary)", transform: open ? "rotate(180deg)" : "none", transition: "transform .25s" }}>⌄</span>
      </button>
      <div style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", transition: "grid-template-rows .35s cubic-bezier(.2,.8,.2,1)" }}>
        <div style={{ overflow: "hidden" }}>
          <div style={{ padding: "0 16px 14px 74px" }}>
            {w.key === "notes" && (
              <div>
                <div style={{ display: "grid", gap: 2, maxHeight: 360, overflowY: "auto" }}>
                  {raw.notes.tickets.map(function (t) {
                    return (
                      <a key={t.ticket_number} className="eb-row" href={"https://cpr.repairq.io/ticket/" + t.ticket_number} target="_blank" rel="noreferrer"
                        style={{ display: "grid", gridTemplateColumns: "92px 1fr auto auto", gap: 10, padding: "6px 8px", borderRadius: 8, textDecoration: "none", color: "var(--text-body)", fontSize: 12, alignItems: "center" }}>
                        <span style={{ color: "var(--cyan)", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>#{t.ticket_number}</span>
                        <span style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{t.device || "—"}</span>
                        <span style={{ color: "var(--text-secondary)" }}>{dayLabel(t.date)}</span>
                        <span style={{ color: "var(--red)", fontWeight: 700, fontSize: 11 }}>no notes</span>
                      </a>
                    );
                  })}
                </div>
                <div style={{ color: "var(--text-secondary)", fontSize: 11, marginTop: 6, lineHeight: 1.5 }}>
                  All {raw.notes.tickets.length} listed. This only asks whether the ticket has any notes at all; how good they are is graded on Ticket Compliance.
                </div>
              </div>
            )}
            {w.key === "late" && <IncidentList incidents={raw.attendance.incidents} />}
            {w.key === "closeout" && (
              <div style={{ display: "grid", gap: 4 }}>
                {raw.closes.missed.map(function (m) {
                  return <div key={m.store + m.date} style={{ fontSize: 12.5, color: "var(--text-body)" }}>• {dayLabel(m.date)} — closed {storeShort(m.store)} alone, no close-out on file</div>;
                })}
                <div style={{ color: "var(--text-secondary)", fontSize: 11, marginTop: 4 }}>The closer is whoever's WhenIWork shift ends last at that store that day. Counted from {dayLabel(bd.rules.closeouts_counted_from)}; store closures and holidays are skipped.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function IncidentList({ incidents }) {
  if (!incidents || !incidents.length) return <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>None in 90 days.</div>;
  return (
    <div style={{ display: "grid", gap: 2 }}>
      {incidents.map(function (r, i) {
        var late = r.status === "late";
        var mins = late ? (r.minutes_late < 10 && r.seconds_late ? Math.floor(r.seconds_late / 60) + "m " + String(r.seconds_late % 60).padStart(2, "0") + "s" : r.minutes_late >= 60 ? Math.floor(r.minutes_late / 60) + "h " + (r.minutes_late % 60) + "m" : r.minutes_late + " min") : null;
        return (
          <div key={i} className="eb-row" style={{ display: "grid", gridTemplateColumns: "110px 1fr auto", gap: 10, padding: "6px 8px", borderRadius: 8, fontSize: 12, alignItems: "center" }}>
            <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{dayLabel(r.date)}</span>
            <span style={{ color: "var(--text-secondary)" }}>{storeShort(r.store)} · scheduled {r.scheduled}{late ? " · punched " + r.punched : ""}</span>
            <span style={{ color: late ? (r.minutes_late >= 30 ? "var(--red)" : "var(--orange)") : "var(--red)", fontWeight: 800 }}>{late ? "+" + mins : "No clock-in"}</span>
          </div>
        );
      })}
    </div>
  );
}

function RatingTile({ c, r, p, bd, i }) {
  var emp = p.emp, raw = p.raw;
  var col = r.tier ? TIER[r.tier].color : "var(--text-muted)";
  var headline, headFmt, sub = [];
  if (c.key === "sales") {
    headline = emp && emp.repairs ? emp.repairs.accy_gp : null; headFmt = function (v) { return money(v); };
    var accSales = raw.accessories.sales;
    sub = [
      ["Accessory sales", money(accSales)],
      ["Units sold", raw.accessories.units.toLocaleString()],
      ["Profit margin", accSales > 0 ? Math.round((raw.accessories.gp / accSales) * 100) + "%" : "—"],
    ];
  } else if (c.key === "repairs") {
    headline = emp && emp.repairs ? emp.repairs.score : null;
    sub = [
      ["Repairs", emp && emp.repairs ? (emp.repairs.total_repairs + " (" + emp.repairs.phone_tickets + " phone · " + emp.repairs.other_tickets + " other)") : "—"],
      ["Profit credited", money(raw.gp.month)],
      ["Cleanings", emp && emp.repairs ? emp.repairs.clean_count : "—"],
    ];
  } else if (c.key === "tickets") {
    headline = r.value;
    var cp = emp && emp.compliance;
    sub = [
      ["Tickets graded", cp ? cp.tickets_graded : "—"],
      ["As intake", cp && cp.intake_role && cp.intake_role.avg != null ? cp.intake_role.avg + " avg · " + cp.intake_role.tickets : "—"],
      ["As repairer", cp && cp.repair_role && cp.repair_role.avg != null ? cp.repair_role.avg + " avg · " + cp.repair_role.tickets : "—"],
    ];
  } else {
    headline = r.value;
    var au = emp && emp.audit;
    sub = [
      ["Avg audit score", au && au.total_audits ? au.avg_pct + "%" : "—"],
      ["Appointment offered", au && au.opp_audits ? au.appt_rate + "%" : "—"],
      ["Warranty mentioned", au && au.opp_audits ? au.warranty_rate + "%" : "—"],
    ];
  }
  var isScore = c.key !== "sales";
  return (
    <div className="eb-section" style={{ animationDelay: (200 + i * 70) + "ms", background: "var(--bg-card)", borderRadius: 16, padding: 16, border: "1px solid var(--border-light)", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: 3, background: "linear-gradient(90deg, " + col + ", transparent)" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" }}>{c.icon} {c.label}</div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>{c.hint}</div>
        </div>
        {r.rank ? (
          <div style={{ textAlign: "right" }}>
            <div style={{ display: "inline-block", padding: "4px 10px", borderRadius: 999, background: tint(col, 16), color: col, fontWeight: 800, fontSize: 13 }}>#{r.rank} <span style={{ fontWeight: 600, opacity: .8 }}>of {r.of}</span></div>
            {r.tier && <div style={{ color: col, fontSize: 10.5, fontWeight: 700, marginTop: 3 }}>{TIER[r.tier].label}</div>}
          </div>
        ) : <div style={{ color: "var(--text-muted)", fontSize: 11 }}>No data</div>}
      </div>
      <div style={{ color: isScore ? scoreColor(headline) : "var(--text-primary)", fontSize: 34, fontWeight: 800, letterSpacing: "-.02em", marginTop: 6, lineHeight: 1.1 }}>
        <Num value={headline} fmt={headFmt} />{isScore && headline != null && <span style={{ color: "var(--text-muted)", fontSize: 14, fontWeight: 600 }}> /100</span>}
      </div>
      <RankStrip rating={r} />
      <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: 9.5, margin: "0 2px 8px" }}><span>lowest</span><span>best</span></div>
      <div style={{ display: "grid", gap: 5 }}>
        {sub.map(function (s) {
          return <div key={s[0]} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}><span style={{ color: "var(--text-secondary)" }}>{s[0]}</span><span style={{ color: "var(--text-primary)", fontWeight: 700, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{s[1]}</span></div>;
        })}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--border-light)" }}>
        {r.history.slice().reverse().map(function (h) {
          var hc = h.tier ? TIER[h.tier].color : "var(--text-muted)";
          return (
            <div key={h.period} style={{ flex: 1, textAlign: "center", padding: "5px 4px", borderRadius: 8, background: h.rank ? tint(hc, 10) : "var(--bg-card-inner)" }} title={monthName(h.period) + (h.rank ? ": #" + h.rank + " of " + h.of : ": no data")}>
              <div style={{ color: "var(--text-secondary)", fontSize: 9.5, fontWeight: 700, textTransform: "uppercase" }}>{monthName(h.period, true)}</div>
              <div style={{ color: hc, fontSize: 12.5, fontWeight: 800 }}>{h.rank ? "#" + h.rank : "—"}</div>
            </div>
          );
        })}
      </div>
      {r.pattern && <div style={{ marginTop: 8, fontSize: 11.5, fontWeight: 700, color: TIER[r.pattern.tier].color }}>{r.pattern.tier === "top" ? "▲" : r.pattern.tier === "bottom" ? "▼" : "◆"} {r.pattern.text}</div>}
    </div>
  );
}

function Stat({ label, value, fmt, foot, footColor, note }) {
  return (
    <div className="eb-section" style={{ background: "var(--bg-card)", borderRadius: 14, padding: "14px 14px 12px", border: "1px solid var(--border-light)" }} title={note || undefined}>
      <div style={{ color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" }}>{label}</div>
      <div style={{ color: "var(--text-primary)", fontSize: 26, fontWeight: 800, marginTop: 4, letterSpacing: "-.02em" }}><Num value={value} fmt={fmt} /></div>
      <div style={{ color: footColor || "var(--text-secondary)", fontSize: 11.5, marginTop: 2, fontWeight: footColor ? 700 : 500 }}>{foot}</div>
      {note && <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 6, lineHeight: 1.4 }}>{note}</div>}
    </div>
  );
}

function Attendance({ p, bd }) {
  var [win, setWin] = useState(30);
  var a = p.raw.attendance;
  var body;
  if (bd.attendance_error) body = <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>WhenIWork could not be read: {bd.attendance_error}</div>;
  else if (!a) body = <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>No WhenIWork record found for {p.name}.</div>;
  else if (!a.tracked) body = <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>{p.name} does not clock in (salaried), so there is nothing to judge.</div>;
  else {
    var w = a.windows[win];
    var onTime = w.judged ? Math.round(((w.judged - w.late - w.no_punch) / w.judged) * 100) : null;
    var clean = w.late === 0 && w.no_punch === 0 && w.judged > 0;
    // Same window the route counted with: the last `win` Indiana days ending today.
    var sd = new Date(bd.today + "T12:00:00Z"); sd.setUTCDate(sd.getUTCDate() - (win - 1));
    var since = sd.toISOString().slice(0, 10);
    var inWin = (a.incidents || []).filter(function (r) { return r.date >= since; });
    body = (
      <div>
        {clean && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 12, background: tint("var(--green)", 12), border: "1px solid " + tint("var(--green)", 35), marginBottom: 10 }}>
            <span style={{ fontSize: 20 }}>✨</span>
            <span style={{ color: "var(--text-primary)", fontWeight: 700, fontSize: 13 }}>No late or missed shifts in the last {win} days — {w.judged} of {w.judged} on time.</span>
          </div>
        )}
        <div className="eb-grid4" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          <Stat label="On time" value={onTime} fmt={function (v) { return Math.round(v) + "%"; }} foot={w.judged + " shifts judged"} />
          <Stat label="Late" value={w.late} foot={w.late ? w.minutes_late + " min late in total" : "None"} footColor={w.late ? "var(--orange)" : "var(--green)"} />
          <Stat label="No clock-in" value={w.no_punch} foot={w.no_punch ? "Shift with no punch" : "None"} footColor={w.no_punch ? "var(--red)" : "var(--green)"} />
          <Stat label="Worst" value={w.worst || 0} fmt={function (v) { var m = Math.round(v); return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + "m"; }} foot={w.worst ? "latest arrival" : "—"} />
        </div>
        {inWin.length > 0 && <div style={{ marginTop: 10, background: "var(--bg-card)", borderRadius: 12, padding: 8, border: "1px solid var(--border-light)" }}><IncidentList incidents={inWin} /></div>}
      </div>
    );
  }
  return (
    <Section title="Attendance" sub={"Late means clocked in more than " + bd.rules.late_after_min + " minutes after the scheduled start, judged on the punch, not an edited timesheet."} delay={300}
      right={a && a.tracked && !bd.attendance_error ? (
        <div role="tablist" aria-label="Attendance window" style={{ display: "flex", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 10, padding: 3, position: "relative" }}>
          {bd.rules.attendance_windows.map(function (d) {
            var on = d === win;
            return <button key={d} role="tab" aria-selected={on} className="eb-btn eb-chip" onClick={function () { setWin(d); }}
              style={{ whiteSpace: "nowrap", padding: "6px 12px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, background: on ? "var(--purple)" : "transparent", color: on ? "#fff" : "var(--text-secondary)" }}>{d} days</button>;
          })}
        </div>
      ) : null}>
      {body}
    </Section>
  );
}

// ─── AI overview ──────────────────────────────────────────────────────────────
function factsFor(p, model, period) {
  var raw = p.raw, emp = p.emp, bd = model.bd;
  function rk(k) { var r = p.ratings[k]; return { rank: r.rank, of: r.of, history: r.history.map(function (h) { return { month: h.period, rank: h.rank, of: h.of }; }) }; }
  var a = raw.attendance && raw.attendance.tracked ? raw.attendance.windows : null;
  return {
    name: p.name, store: storeShort(p.store), role: p.role, month: period, month_in_progress: bd.is_current,
    tenure: tenure(raw.start_date, bd.today),
    overall_score: p.overall,
    sales: Object.assign({ accessory_profit: emp && emp.repairs ? Math.round(emp.repairs.accy_gp) : null, accessory_sales: Math.round(raw.accessories.sales), units: raw.accessories.units }, rk("sales")),
    repairs: Object.assign({ score: emp && emp.repairs ? emp.repairs.score : null, repairs: emp && emp.repairs ? emp.repairs.total_repairs : null, profit_credited: Math.round(raw.gp.month) }, rk("repairs")),
    tickets: Object.assign({ score: p.ratings.tickets.value, graded: emp && emp.compliance ? emp.compliance.tickets_graded : 0 }, rk("tickets")),
    phone: Object.assign({ score: p.ratings.phone.value, calls_answered: emp && emp.audit ? emp.audit.total_audits : 0, avg_audit_pct: emp && emp.audit ? emp.audit.avg_pct : null, appointment_offered_pct: emp && emp.audit ? emp.audit.appt_rate : null, warranty_mentioned_pct: emp && emp.audit ? emp.audit.warranty_rate : null }, rk("phone")),
    gp_per_scheduled_hour: raw.gp.per_hour, team_median_gp_per_hour: model.teamGpHour != null ? Math.round(model.teamGpHour) : null,
    attendance: a ? { last30: a[30], last60: a[60], last90: a[90] } : (raw.attendance && raw.attendance.tracked === false ? "does not clock in (salaried)" : "not available"),
    ticket_notes_last_60_days: { with_no_notes_at_all: raw.notes.none, with_notes: raw.notes.with_notes, notes_unreadable_not_counted: raw.notes.unread },
    missed_closeouts_on_solo_close: raw.closes.missed.length, solo_closes: raw.closes.solo,
    named_reviews: { this_month: raw.reviews.month, last_90_days: raw.reviews.d90 },
    warnings: p.warnings.map(function (w) { return w.title + " — " + w.detail; }),
    pattern: p.patterns.map(function (x) { return x.text; }),
  };
}

function Overview({ p, model, period }) {
  var auth = useAuth();
  var key = "eb-ai|" + p.name + "|" + period + "|" + model.bd.today;
  var [state, setState] = useState(function () {
    try { var c = sessionStorage.getItem(key); if (c) return { data: JSON.parse(c) }; } catch (e) {}
    return {};
  });
  var write = useCallback(async function () {
    setState({ loading: true });
    try {
      var r = await auth.authFetch("/api/dialpad/employee-breakdown", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "overview", name: p.name, period: period, facts: factsFor(p, model, period) }) });
      var j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      try { sessionStorage.setItem(key, JSON.stringify(j)); } catch (e) {}
      setState({ data: j });
    } catch (e) { setState({ error: e.message }); }
  }, [key]);
  var d = state.data;
  return (
    <Section title="Overview" sub="Patterns are computed from three months of the scorecard. The written read is AI, from these numbers only." delay={120}
      right={<button className="eb-btn" onClick={write} disabled={state.loading}
        style={{ padding: "8px 14px", borderRadius: 10, border: "none", cursor: state.loading ? "wait" : "pointer", fontWeight: 800, fontSize: 12, color: "#fff", background: "linear-gradient(135deg, var(--purple), var(--pink))", boxShadow: "0 8px 20px -10px var(--purple)" }}>
        {state.loading ? "Writing…" : d ? "↻ Rewrite" : "✦ Write overview"}</button>}>
      <div style={{ borderRadius: 16, padding: 16, background: "linear-gradient(135deg, " + tint("var(--purple)", 12) + ", " + tint("var(--cyan)", 6) + " 60%, var(--bg-card))", border: "1px solid " + tint("var(--purple)", 30) }}>
        {p.patterns.length > 0 ? (
          <div style={{ display: "grid", gap: 6, marginBottom: d || state.loading || state.error ? 14 : 0 }}>
            {p.patterns.map(function (x) {
              var c = TIER[x.tier].color;
              return <div key={x.text} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}><span style={{ color: c }}>{x.tier === "top" ? "▲" : x.tier === "bottom" ? "▼" : "◆"}</span>{x.text}</div>;
            })}
          </div>
        ) : (
          <div style={{ color: "var(--text-secondary)", fontSize: 12.5, marginBottom: d || state.loading || state.error ? 14 : 0 }}>No category held the same third of the company for all of {monthName(model.periods[2], true)}–{monthName(model.periods[0], true)}.</div>
        )}
        {state.loading && <div style={{ display: "grid", gap: 8 }}><div className="eb-shimmer" style={{ height: 18, width: "70%" }} /><div className="eb-shimmer" style={{ height: 12 }} /><div className="eb-shimmer" style={{ height: 12, width: "85%" }} /><div className="eb-shimmer" style={{ height: 12, width: "60%" }} /></div>}
        {state.error && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>The overview could not be written: {state.error}</div>}
        {d && !state.loading && (
          <div style={{ animation: "eb-rise .5s both" }}>
            <div style={{ color: "var(--text-primary)", fontSize: 17, fontWeight: 800, lineHeight: 1.35, letterSpacing: "-.01em" }}>{d.headline}</div>
            <div className="eb-grid2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 12 }}>
              <AiList title="Strengths" items={d.strengths} color="var(--green)" mark="+" />
              <AiList title="To improve" items={d.improve} color="var(--orange)" mark="–" />
            </div>
            {d.this_week && d.this_week.length > 0 && <div style={{ marginTop: 12 }}><AiList title="This week" items={d.this_week} color="var(--cyan)" mark="→" /></div>}
            <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 10 }}>Written {new Date(d.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} from the figures on this page. Check anything before acting on it.</div>
          </div>
        )}
        {!d && !state.loading && !state.error && <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>Press <b>Write overview</b> for a short read with recommendations.</div>}
      </div>
    </Section>
  );
}
function AiList({ title, items, color, mark }) {
  if (!items || !items.length) return null;
  return (
    <div>
      <div style={{ color: color, fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>{title}</div>
      <div style={{ display: "grid", gap: 6 }}>
        {items.map(function (t, i) { return <div key={i} style={{ display: "flex", gap: 8, fontSize: 13, color: "var(--text-body)", lineHeight: 1.45 }}><span style={{ color: color, fontWeight: 800 }}>{mark}</span><span>{t}</span></div>; })}
      </div>
    </div>
  );
}
