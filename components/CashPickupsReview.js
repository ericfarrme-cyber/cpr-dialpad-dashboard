'use client';
// Cash & Controls › Pickups & deposits (Eric, 2026-12-14): every pickup, each
// envelope against its close-out, the log and slip photos, and the sign-offs —
// Matt's count, the witness, the bank statement, Eric's review. Plus what is
// still sitting in each store. Rules: app/api/dialpad/cash-pickups/route.js.
//
// Matt, 2026-12-22: sort by "deposited this month", "deposited 30 days", and by
// deposit amount per store per month. A deposit counts on the day it was picked
// up and taken to the bank (picked_up_on) -- the day on the slip.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

var LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };
function money(n) { return n == null || !isFinite(Number(n)) ? "—" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function day(ymd) { return ymd ? new Date(String(ymd).slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "—"; }
function when(iso) { return iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; }
function tint(c, p) { return "color-mix(in srgb, " + c + " " + (p || 14) + "%, transparent)"; }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function monthLabel(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }); }
var HISTORY_DAYS = 365;
var RANGES = [["month", "This month"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["all", "Last 12 months"]];
var SORTS = [["newest", "Newest first"], ["oldest", "Oldest first"], ["largest", "Largest deposit"], ["smallest", "Smallest deposit"], ["store", "By store"]];
var STORE_ORDER = ["fishers", "bloomington", "indianapolis"];
var card = { background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 14 };
var CHECK = {
  matches: { t: "Matches", c: "var(--green)" },
  log_only: { t: "Log only", c: "var(--orange)" },
  amount_differs: { t: "Amount differs", c: "var(--red)" },
  name_differs: { t: "Name differs", c: "var(--orange)" },
};
var CSS = ".pr-t{width:100%;border-collapse:separate;border-spacing:0;overflow:clip;font-size:13px}" +
  ".pr-t th,.pr-t td{padding:9px 12px;text-align:left;border-bottom:1px solid var(--border-light);vertical-align:middle}" +
  ".pr-t thead th{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--text-secondary);font-weight:700;background:var(--bg-card-inner)}" +
  ".pr-t tfoot td,.pr-t tfoot th{border-bottom:none;background:var(--bg-card-inner);font-weight:800}" +
  "@keyframes pr-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.pr-in{animation:pr-in .35s both}";

export default function CashPickupsReview() {
  var auth = useAuth();
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [range, setRange] = useState("month");
  var [sort, setSort] = useState("newest");
  var load = useCallback(async function () {
    setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/cash-pickups?action=list&days=" + HISTORY_DAYS);
      var j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setD(j);
    } catch (e) { setErr(e.message); }
  }, [auth]);
  useEffect(function () { load(); }, [load]);
  async function post(body) {
    var r = await auth.authFetch("/api/dialpad/cash-pickups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
    load();
  }

  var view = useMemo(function () {
    if (!d || d.not_configured) return null;
    var today = d.today;
    var from = range === "month" ? today.slice(0, 7) + "-01" : range === "30" ? addDays(today, -29) : range === "90" ? addDays(today, -89) : addDays(today, -(d.days - 1));
    var inRange = d.pickups.filter(function (p) { return p.picked_up_on >= from && p.picked_up_on <= today; });
    var amt = function (p) { return Number(p.bank_deposit_amount || 0); };
    var sorted = inRange.slice().sort(function (a, b) {
      if (sort === "largest") return amt(b) - amt(a) || (a.picked_up_on < b.picked_up_on ? 1 : -1);
      if (sort === "smallest") return amt(a) - amt(b) || (a.picked_up_on < b.picked_up_on ? 1 : -1);
      if (sort === "oldest") return a.picked_up_on < b.picked_up_on ? -1 : a.picked_up_on > b.picked_up_on ? 1 : 0;
      if (sort === "store") return STORE_ORDER.indexOf(a.store) - STORE_ORDER.indexOf(b.store) || (a.picked_up_on < b.picked_up_on ? 1 : -1);
      return a.picked_up_on < b.picked_up_on ? 1 : a.picked_up_on > b.picked_up_on ? -1 : 0;
    });
    var byStore = {}; STORE_ORDER.forEach(function (s) { byStore[s] = { amount: 0, count: 0 }; });
    inRange.forEach(function (p) { if (byStore[p.store]) { byStore[p.store].amount += amt(p); byStore[p.store].count++; } });
    // Month x store grid over everything loaded (12 months), independent of the range.
    var months = {};
    d.pickups.forEach(function (p) {
      var m = p.picked_up_on.slice(0, 7);
      var row = months[m] || (months[m] = { month: m, total: 0, count: 0, fishers: 0, bloomington: 0, indianapolis: 0 });
      if (row[p.store] != null) row[p.store] += amt(p);
      row.total += amt(p); row.count++;
    });
    return { from: from, inRange: inRange, sorted: sorted, total: inRange.reduce(function (a, p) { return a + amt(p); }, 0), byStore: byStore, months: Object.values(months) };
  }, [d, range, sort]);

  if (err && !d) return <div role="alert" style={Object.assign({}, card, { padding: 16, color: "var(--red)" })}>Pickups could not load: {err}</div>;
  if (!d) return <div style={{ padding: 30, color: "var(--text-secondary)", textAlign: "center" }}>Loading pickups…</div>;
  if (d.not_configured) return <div style={Object.assign({}, card, { padding: 16 })}>Run sql/migration_cash_controls.sql first.</div>;

  // Group pickups by trip (same day, same person) when sorted by date; any other
  // sort lists each store's deposit on its own so the order means what it says.
  var byTrip = sort === "newest" || sort === "oldest";
  var trips = [];
  view.sorted.forEach(function (p) {
    if (!byTrip) { trips.push({ key: "p" + p.id, date: p.picked_up_on, by: p.picked_up_by, rows: [p], single: true }); return; }
    var key = p.picked_up_on + "|" + p.picked_up_by;
    var t = trips.find(function (x) { return x.key === key; });
    if (!t) { t = { key: key, date: p.picked_up_on, by: p.picked_up_by, rows: [] }; trips.push(t); }
    t.rows.push(p);
  });
  var open = d.pickups.filter(function (p) { return p.status === "flagged"; }).length;
  var noStatement = d.pickups.filter(function (p) { return !(p.extracted && p.extracted.statement); }).length;
  var stuck = d.in_store.reduce(function (a, s) { return a + s.amount; }, 0);
  var overdue = d.in_store.filter(function (s) { return s.overdue; });

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Every envelope is checked against that night's close-out, the paper log, the count and the bank slip.</div>
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/closeout/pickup/guide" style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid var(--border)", color: "var(--text-primary)", textDecoration: "none", fontSize: 13, fontWeight: 700 }}>How it works (video)</a>
          <a href="/closeout/pickup" style={{ padding: "9px 14px", borderRadius: 10, background: "var(--purple)", color: "#fff", textDecoration: "none", fontSize: 13, fontWeight: 800 }}>＋ Record a pickup</a>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
        {[["Still in the stores", money(stuck), overdue.length ? overdue.length + " store" + (overdue.length > 1 ? "s" : "") + " over " + d.max_age_days + " days" : "nothing overdue", overdue.length ? "var(--red)" : "var(--green)"],
          ["Pickups to review", String(open), open ? "flagged, waiting on you" : "none flagged", open ? "var(--orange)" : "var(--green)"],
          ["Bank statement", String(noStatement), noStatement ? "deposit" + (noStatement > 1 ? "s" : "") + " not ticked off yet" : "all ticked off", noStatement ? "var(--orange)" : "var(--green)"],
          ["Deposited · " + (RANGES.find(function (r) { return r[0] === range; }) || RANGES[0])[1].toLowerCase(), money(view.total), view.inRange.length + " slip" + (view.inRange.length === 1 ? "" : "s") + " since " + day(view.from), "var(--text-secondary)"]].map(function (t) {
          return <div key={t[0]} className="pr-in" style={Object.assign({}, card, { padding: "14px 16px", display: "grid", gap: 3 })}>
            <div style={{ fontSize: 11, letterSpacing: ".07em", textTransform: "uppercase", color: "var(--text-secondary)", fontWeight: 700 }}>{t[0]}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{t[1]}</div>
            <div style={{ fontSize: 12.5, color: t[3], fontWeight: 600 }}>{t[2]}</div>
          </div>;
        })}
      </div>

      <div className="pr-in" style={Object.assign({}, card, { padding: 16, display: "grid", gap: 10 })}>
        <div style={{ fontWeight: 800, color: "var(--text-primary)" }}>Envelopes still in each store</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          {d.in_store.map(function (s) {
            return <div key={s.store} style={{ borderRadius: 12, padding: "12px 14px", background: "var(--bg-card-inner)", borderTop: "3px solid " + COLOR[s.store], display: "grid", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b style={{ color: COLOR[s.store] }}>{LABEL[s.store]}</b><b style={{ color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{money(s.amount)}</b></div>
              <div style={{ fontSize: 12.5, color: s.overdue ? "var(--red)" : "var(--text-secondary)", fontWeight: s.overdue ? 700 : 400 }}>{s.count ? s.count + " envelope" + (s.count > 1 ? "s" : "") + " · oldest " + day(s.oldest) + " (" + s.oldest_days + " day" + (s.oldest_days === 1 ? "" : "s") + ")" : "Nothing waiting"}</div>
              {s.count > 0 && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.envelopes.map(function (e) { return day(e.business_date).replace(/^\w+, /, "") + " " + money(e.amount); }).join(" · ")}</div>}
            </div>;
          })}
        </div>
      </div>

      <DepositsByMonth months={view.months} days={d.days} />

      <div className="pr-in" style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <div role="radiogroup" aria-label="Deposits from" style={{ display: "flex", gap: 4, background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 999, padding: 3 }}>
          {RANGES.map(function (r) {
            var on = range === r[0];
            return <button key={r[0]} role="radio" aria-checked={on} onClick={function () { setRange(r[0]); }} style={{ padding: "7px 14px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 12.5, fontWeight: 800, fontFamily: "inherit", background: on ? "var(--purple)" : "transparent", color: on ? "#fff" : "var(--text-secondary)" }}>{r[1]}</button>;
          })}
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-secondary)" }}>Sort
          <select value={sort} onChange={function (e) { setSort(e.target.value); }} style={{ minHeight: 36, padding: "0 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 13 }}>
            {SORTS.map(function (s) { return <option key={s[0]} value={s[0]}>{s[1]}</option>; })}
          </select>
        </label>
      </div>
      <div className="pr-in" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {STORE_ORDER.map(function (s) {
          var b = view.byStore[s];
          return <div key={s} style={Object.assign({}, card, { padding: "10px 14px", borderLeft: "4px solid " + COLOR[s], display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 })}>
            <span style={{ fontWeight: 800, color: COLOR[s] }}>{LABEL[s]}</span>
            <span style={{ textAlign: "right" }}><b style={{ color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{money(b.amount)}</b><div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{b.count} deposit{b.count === 1 ? "" : "s"}</div></span>
          </div>;
        })}
      </div>

      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
      {!trips.length && <div style={Object.assign({}, card, { padding: 20, color: "var(--text-secondary)", textAlign: "center" })}>No deposits {range === "month" ? "so far this month" : "since " + day(view.from)}.</div>}
      {trips.map(function (t) {
        var total = t.rows.reduce(function (a, p) { return a + Number(p.bank_deposit_amount || 0); }, 0);
        return (
          <div key={t.key} className="pr-in" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontSize: t.single ? 14 : 17, fontWeight: 800, color: "var(--text-primary)" }}>{day(t.date)} pickup · {t.by}</div>
              {!t.single && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{t.rows.length} store{t.rows.length > 1 ? "s" : ""} · {money(total)} deposited</div>}
            </div>
            {t.rows.map(function (p) { return <Pickup key={p.id} p={p} isAdmin={d.is_admin} post={post} />; })}
          </div>
        );
      })}
    </div>
  );
}

function Pickup({ p, isAdmin, post }) {
  var ex = p.extracted || {};
  var envs = ex.envelopes || [];
  var flags = ex.flags || [];
  var [open, setOpen] = useState(p.status === "flagged");
  var [note, setNote] = useState("");
  var [err, setErr] = useState(null);
  var st = p.status === "flagged" ? { t: flags.length + " to look at", c: "var(--orange)" } : p.status === "reviewed" ? { t: "Reviewed", c: "var(--text-secondary)" } : { t: "Everything matches", c: "var(--green)" };
  async function act(body) { setErr(null); try { await post(body); } catch (e) { setErr(e.message); } }
  var steps = [
    { ok: true, t: (p.picked_up_by || "—") + " counted " + money(p.envelopes_counted), s: "entered " + when(p.created_at) },
    { ok: !!ex.witness, t: ex.witness ? "Witness " + ex.witness + " initialled the count" : "No witness", s: ex.witness ? "person on shift" : "nobody initialled the count" },
    { ok: !!ex.statement, t: ex.statement ? "On the bank statement" : "Bank statement not checked", s: ex.statement ? ex.statement.by + " · " + when(ex.statement.at) : "tick it when the deposit shows on PNC", btn: isAdmin ? (ex.statement ? ["Undo", { action: "statement_checked", id: p.id, undo: true }] : ["It's on the statement", { action: "statement_checked", id: p.id }]) : null },
    { ok: p.status === "reviewed", t: p.status === "reviewed" ? "Reviewed" : "Review", s: ex.review ? ex.review.by + " · " + when(ex.review.at) + (ex.review.note ? " — " + ex.review.note : "") : p.status === "flagged" ? "waiting on the items above" : "nothing flagged" },
  ];
  return (
    <section style={Object.assign({}, card, { overflow: "hidden" })}>
      <button onClick={function () { setOpen(!open); }} aria-expanded={open} style={{ width: "100%", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "12px 16px", border: "none", borderTop: "4px solid " + COLOR[p.store], background: "transparent", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
        <span style={{ display: "grid", gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>{LABEL[p.store]}</span>
          <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{envs.length} envelope{envs.length === 1 ? "" : "s"} · {day(p.period_from)} – {day(p.period_to)} · slip {p.deposit_slip_ref ? "#" + p.deposit_slip_ref : "—"} · {money(p.bank_deposit_amount)}</span>
        </span>
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ padding: "4px 10px", borderRadius: 999, background: tint(st.c, 14), color: st.c, fontSize: 12, fontWeight: 800 }}>{st.t}</span>
          {!ex.statement && <span style={{ padding: "4px 10px", borderRadius: 999, background: "var(--bg-card-inner)", color: "var(--text-secondary)", fontSize: 12, fontWeight: 700 }}>statement ✗</span>}
          <span style={{ color: "var(--text-muted)", transform: open ? "rotate(90deg)" : "none", transition: "transform .2s" }}>›</span>
        </span>
      </button>
      {open && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, padding: "0 16px 16px" }}>
          <div style={{ flex: "999 1 520px", minWidth: 0, display: "grid", gap: 12, alignContent: "start" }}>
            {flags.length > 0 && <div style={{ borderRadius: 12, padding: "10px 12px", background: tint("var(--orange)", 9), border: "1px solid " + tint("var(--orange)", 35), display: "grid", gap: 4, fontSize: 13, color: "var(--text-primary)" }}>{flags.map(function (f, i) { return <div key={i}>• {f}</div>; })}</div>}
            <div style={{ overflowX: "auto", border: "1px solid var(--border-light)", borderRadius: 12 }}>
              <table className="pr-t">
                <thead><tr>
                  <th scope="col" style={{ width: "16%" }}>Night</th>
                  <th scope="col" style={{ width: "24%" }}>Dropped by</th>
                  <th scope="col" style={{ width: "15%", textAlign: "right" }}>Close-out</th>
                  <th scope="col" style={{ width: "14%", textAlign: "right" }}>Log</th>
                  <th scope="col" style={{ width: "14%", textAlign: "right" }}>Counted</th>
                  <th scope="col" style={{ width: "17%" }}>Check</th>
                </tr></thead>
                <tbody>
                  {envs.map(function (e, i) {
                    var c = CHECK[e.check] || CHECK.matches;
                    return <tr key={i}>
                      <th scope="row" style={{ fontWeight: 600 }}>{day(e.business_date)}</th>
                      <td>{e.dropped_by || "—"}{e.log_name && e.check === "name_differs" ? <div style={{ fontSize: 11.5, color: "var(--orange)" }}>log reads {e.log_name}</div> : null}{e.note ? <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{e.note}</div> : null}</td>
                      <td style={{ textAlign: "right", color: e.closeout_amount == null ? "var(--text-muted)" : "inherit" }}>{e.closeout_amount == null ? "none" : money(e.closeout_amount)}</td>
                      <td style={{ textAlign: "right" }}>{money(e.on_log)}</td>
                      <td style={{ textAlign: "right" }}>{money(e.counted)}</td>
                      <td><span style={{ padding: "2px 8px", borderRadius: 999, background: tint(c.c, 14), color: c.c, fontSize: 11.5, fontWeight: 800 }}>{c.t}</span></td>
                    </tr>;
                  })}
                </tbody>
                <tfoot><tr>
                  <th scope="row">Total</th>
                  <td>{envs.length} envelopes</td>
                  <td style={{ textAlign: "right" }}>{money(p.envelopes_expected)}</td>
                  <td style={{ textAlign: "right" }}>{money(envs.reduce(function (a, e) { return a + Number(e.on_log || 0); }, 0))}</td>
                  <td style={{ textAlign: "right" }}>{money(p.envelopes_counted)}</td>
                  <td style={{ color: Math.abs(Number(p.bank_deposit_amount) - Number(p.envelopes_counted)) < 0.005 ? "var(--green)" : "var(--red)" }}>Slip {money(p.bank_deposit_amount)}</td>
                </tr></tfoot>
              </table>
            </div>
            {p.note && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Note from {ex.entered_by || p.picked_up_by}: {p.note}</div>}
          </div>
          <div style={{ flex: "1 1 240px", minWidth: 0, display: "grid", gap: 12, alignContent: "start" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {(p.log_photo_urls || []).map(function (u, i) { return <a key={i} href={u} target="_blank" rel="noreferrer" style={{ display: "grid", gap: 4, fontSize: 11.5, color: "var(--cyan)", textDecoration: "none" }}><img src={u} alt={"Cash log page " + (i + 1)} style={{ width: 78, height: 96, objectFit: "cover", borderRadius: 8, border: "1px solid var(--border)" }} />Log {i + 1}</a>; })}
              {p.slip_url && <a href={p.slip_url} target="_blank" rel="noreferrer" style={{ display: "grid", gap: 4, fontSize: 11.5, color: "var(--cyan)", textDecoration: "none" }}><img src={p.slip_url} alt="Bank slip" style={{ width: 78, height: 96, objectFit: "cover", borderRadius: 8, border: "1px solid var(--border)" }} />Slip</a>}
            </div>
            {ex.slip && (ex.slip.branch || ex.slip.time) && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{[ex.slip.bank, ex.slip.branch, ex.slip.date ? day(ex.slip.date) : null, ex.slip.time].filter(Boolean).join(" · ")}</div>}
            <div style={{ display: "grid", gap: 8 }}>
              {steps.map(function (s, i) {
                return <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 10, marginTop: 4, flex: "none", background: s.ok ? "var(--green)" : i === 3 ? "var(--border)" : "var(--orange)" }} />
                  <div style={{ flex: 1, minWidth: 0 }}><b style={{ color: "var(--text-primary)" }}>{s.t}</b><div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{s.s}</div>
                    {s.btn && <button onClick={function () { act(s.btn[1]); }} style={{ marginTop: 6, minHeight: 36, padding: "0 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{s.btn[0]}</button>}
                  </div>
                </div>;
              })}
            </div>
            {isAdmin && p.status !== "reviewed" && (
              <div style={{ display: "grid", gap: 6 }}>
                <input aria-label="Review note" value={note} onChange={function (e) { setNote(e.target.value); }} placeholder={p.status === "flagged" ? "What happened? (required)" : "Note (optional)"} style={{ minHeight: 40, padding: "0 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 13 }} />
                <button disabled={p.status === "flagged" && !note.trim()} onClick={function () { act({ action: "review", id: p.id, note: note }); }} style={{ minHeight: 40, borderRadius: 8, border: "none", background: p.status === "flagged" && !note.trim() ? "var(--bg-card-inner)" : "var(--purple)", color: p.status === "flagged" && !note.trim() ? "var(--text-muted)" : "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Mark reviewed</button>
              </div>
            )}
            {err && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</div>}
          </div>
        </div>
      )}
    </section>
  );
}

// Deposits per store per month, any column sortable (Matt, 2026-12-22).
function DepositsByMonth({ months, days }) {
  var [key, setKey] = useState("month");
  var [desc, setDesc] = useState(true);
  if (!months.length) return null;
  var rows = months.slice().sort(function (a, b) {
    var x = key === "month" ? a.month : a[key], y = key === "month" ? b.month : b[key];
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1);
  });
  var cols = [["month", "Month", null]].concat(STORE_ORDER.map(function (s) { return [s, LABEL[s], COLOR[s]]; })).concat([["total", "All stores", null]]);
  var sum = function (k) { return months.reduce(function (a, m) { return a + m[k]; }, 0); };
  function th(c) {
    var on = key === c[0];
    return <th key={c[0]} scope="col" aria-sort={on ? (desc ? "descending" : "ascending") : "none"} style={{ textAlign: c[0] === "month" ? "left" : "right" }}>
      <button onClick={function () { if (on) setDesc(!desc); else { setKey(c[0]); setDesc(true); } }} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit", letterSpacing: "inherit", textTransform: "inherit", color: on ? "var(--text-primary)" : c[2] || "var(--text-secondary)", fontWeight: 800 }}>
        {c[1]} <span aria-hidden="true" style={{ opacity: on ? 1 : .35 }}>{on ? (desc ? "▼" : "▲") : "↕"}</span>
      </button>
    </th>;
  }
  return (
    <div className="pr-in" style={Object.assign({}, card, { padding: 16, display: "grid", gap: 10 })}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 800, color: "var(--text-primary)" }}>Deposits by store and month</div>
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Click a column to sort · by the day each deposit went to the bank · last {Math.round(days / 30.4)} months</div>
      </div>
      <div style={{ overflowX: "auto", border: "1px solid var(--border-light)", borderRadius: 12 }}>
        <table className="pr-t">
          <thead><tr>{cols.map(th)}</tr></thead>
          <tbody>
            {rows.map(function (m) {
              return <tr key={m.month}>
                <th scope="row" style={{ fontWeight: 700 }}>{monthLabel(m.month)}</th>
                {STORE_ORDER.map(function (s) { return <td key={s} style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: m[s] ? "var(--text-primary)" : "var(--text-muted)" }}>{m[s] ? money(m[s]) : "—"}</td>; })}
                <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>{money(m.total)}<div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 500 }}>{m.count} deposit{m.count === 1 ? "" : "s"}</div></td>
              </tr>;
            })}
          </tbody>
          {rows.length > 1 && <tfoot><tr>
            <th scope="row">Total</th>
            {STORE_ORDER.map(function (s) { return <td key={s} style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(sum(s))}</td>; })}
            <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(sum("total"))}</td>
          </tr></tfoot>}
        </table>
      </div>
    </div>
  );
}
