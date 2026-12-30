'use client';
// My Performance › My Damages (Matt's Tech Damage Policy, 2026-12-30). A technician's
// own damages for the month, once their inventory manager has shared them, where
// they land against the policy's steps, and a written dispute within 3 days.
// Tracking only in January: nothing here changes pay. An admin using "View as
// employee" passes `name` to see that person's view.
import { useCallback, useEffect, useState } from "react";
import { BracketMeter, keepText } from "@/components/TechDamages";

function usd(n) { return n == null || !isFinite(n) ? "—" : "$" + Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function day(ymd) { return ymd ? new Date(String(ymd).slice(0, 10) + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"; }
function monthLabel(p) { return new Date(p + "-15T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" }); }
function months() { var now = new Date(), out = []; for (var i = 0; i < 4; i++) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); } return out; }
function tint(c, p) { return "color-mix(in srgb, " + c + " " + (p || 14) + "%, transparent)"; }
var card = { background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-light)", padding: 18 };
var inp = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit" };

export default function MyDamages({ auth, name }) {
  var [period, setPeriod] = useState(months()[0]);
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var load = useCallback(async function () {
    setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/damages?action=mine&period=" + period + (name ? "&name=" + encodeURIComponent(name) : ""));
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setD(j);
    } catch (e) { setErr(e.message); }
  }, [auth, period, name]);
  useEffect(function () { setD(null); load(); }, [load]);

  return (
    <div style={{ display: "grid", gap: 14, maxWidth: 720 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: 20, fontWeight: 800 }}>My damages</h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 3 }}>Parts damaged on your repairs that your inventory manager counted, by month.</div>
        </div>
        <select aria-label="Month" value={period} onChange={function (e) { setPeriod(e.target.value); }} style={Object.assign({}, inp, { width: "auto" })}>{months().map(function (p) { return <option key={p} value={p}>{monthLabel(p)}</option>; })}</select>
      </div>
      <div role="status" style={{ padding: "10px 14px", borderRadius: 12, background: tint("var(--cyan)", 9), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 13 }}><b>Tracking only.</b> Nothing here changes your pay yet.</div>
      {err && <div role="alert" style={Object.assign({}, card, { color: "var(--red)" })}>Couldn't load your damages: {err}</div>}
      {!d && !err && <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>Loading…</div>}
      {d && d.not_configured && <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>Damage tracking isn't switched on yet.</div>}
      {d && d.note && <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>{d.note}</div>}
      {d && !d.not_configured && !d.note && <Body d={d} auth={auth} reload={load} period={period} />}
      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>Only the raw part cost counts, never shipping. Defective parts sent back as an RMA, board-level solder parts and small parts around $5 don't count. The full rules are the Tech Damage Policy in the Knowledge Hub.</div>
    </div>
  );
}

function Body({ d, auth, reload, period }) {
  var t = d.totals || { counted: 0, bracket_lost: 0, to_next: 150 };
  var rows = d.rows || [];
  return (
    <>
      <section style={Object.assign({}, card, { display: "grid", gap: 10 })}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>Counted in {monthLabel(period)}</span><b style={{ color: "var(--text-primary)", fontSize: 28, fontVariantNumeric: "tabular-nums" }}>{usd(t.counted)}</b></div>
        <BracketMeter total={t.counted} height={12} />
        <div style={{ fontSize: 13.5, color: t.bracket_lost ? "var(--orange)" : "var(--green)", fontWeight: 700 }}>{t.counted < 150 ? "Under $150: you " : "You "}{keepText(t.bracket_lost)} of your Tech Bonus.</div>
        {t.to_next != null && <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{usd(t.to_next)} before the next step. The total resets on the 1st.</div>}
      </section>
      {!rows.length && <div style={Object.assign({}, card, { color: "var(--text-secondary)", textAlign: "center" })}>Nothing shared with you for {monthLabel(period)}.</div>}
      {rows.map(function (r) { return <Item key={r.id + ":" + (r.updated_at || "")} r={r} d={d} auth={auth} reload={reload} />; })}
    </>
  );
}

function Item({ r, d, auth, reload }) {
  var [open, setOpen] = useState(false);
  var [text, setText] = useState("");
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var counts = r.decision === "counts";
  var daysLeft = r.shared_at ? Math.max(0, Math.ceil((new Date(r.shared_at).getTime() + d.dispute_days * 86400000 - Date.now()) / 86400000)) : 0;
  async function send() {
    setBusy(true); setErr(null);
    try {
      var res = await auth.authFetch("/api/dialpad/damages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "dispute", id: r.id, text: text }) });
      var j = await res.json().catch(function () { return {}; });
      if (!res.ok || !j.success) throw new Error(j.error || "HTTP " + res.status);
      reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  return (
    <article style={Object.assign({}, card, { padding: 16, display: "grid", gap: 6 })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><b style={{ color: "var(--text-primary)" }}>{r.catalog_item}</b><b style={{ color: counts ? "var(--text-primary)" : "var(--text-secondary)", textDecoration: counts ? "none" : "line-through", fontVariantNumeric: "tabular-nums" }}>{usd(r.cost)}</b></div>
      <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{day(r.damaged_on)}{r.ticket_number ? " · ticket #" + r.ticket_number : ""}{counts ? " · counts" : " · doesn't count" + (r.exclude_reason && d.exclude_reasons[r.exclude_reason] ? " (" + d.exclude_reasons[r.exclude_reason] + ")" : "")}{r.decided_by && r.decided_by !== "auto" ? " · decided by " + r.decided_by : ""}</div>
      {r.note && <div style={{ fontSize: 12.5, color: "var(--text-body)" }}>Note: “{r.note}”</div>}
      {r.dispute_status && <div style={{ fontSize: 12.5, color: r.dispute_status === "open" ? "var(--orange)" : "var(--text-body)" }}>Your dispute: {r.dispute_status === "open" ? "waiting for Matt" : r.dispute_status === "upheld" ? "upheld — it no longer counts" : "rejected — it still counts"}{r.dispute_ruling ? ". " + r.dispute_ruling : ""}</div>}
      {r.can_dispute && !open && <button onClick={function () { setOpen(true); }} style={{ justifySelf: "start", minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-body)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Dispute this · {daysLeft} day{daysLeft === 1 ? "" : "s"} left</button>}
      {open && <div style={{ display: "grid", gap: 8 }}>
        <textarea rows={3} value={text} onChange={function (e) { setText(e.target.value); }} placeholder="Why you disagree (in writing — Matt reviews it)" style={Object.assign({}, inp, { resize: "vertical" })} />
        <div style={{ display: "flex", gap: 8 }}><button disabled={busy || !text.trim()} onClick={send} style={{ padding: "9px 16px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer", opacity: busy || !text.trim() ? .5 : 1, fontFamily: "inherit" }}>{busy ? "Sending…" : "Send dispute"}</button><button onClick={function () { setOpen(false); }} style={{ padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button></div>
        {err && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</div>}
      </div>}
    </article>
  );
}
