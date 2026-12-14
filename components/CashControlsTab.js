"use client";
// Cash & Controls -- the admin/manager side of the nightly close-out. Every
// store, every night: what was counted against what RepairQ and Square say,
// who closed, the screenshots, and anything flagged or missing. Matt marks a
// flagged night reviewed by saying what happened. Rules in
// app/api/dialpad/cash-closeout/route.js.
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import CashPickupsReview from "@/components/CashPickupsReview";

var STORES = ["fishers", "bloomington", "indianapolis"];
var STORE_LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var STORE_COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };

function money(n) { return n === null || n === undefined || !isFinite(Number(n)) ? "—" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function signed(n) { if (n === null || n === undefined) return "—"; var v = Number(n); return (v > 0 ? "+" : v < 0 ? "−" : "") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function card(extra) { return Object.assign({ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px" }, extra || {}); }
function dayLabel(ymd) { var d = new Date(ymd + "T12:00:00Z"); return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }

var STATUS = {
  ok: { label: "matches", color: "var(--green)" },
  flagged: { label: "flagged", color: "var(--red)" },
  reviewed: { label: "reviewed", color: "var(--text-secondary)" },
};

function Row(props) {
  var r = props.row;
  var tol = Number(r.tolerance || 10);
  var [open, setOpen] = useState(r.status === "flagged");
  var [note, setNote] = useState("");
  var cashBad = r.cash_variance !== null && Math.abs(r.cash_variance) > tol;
  // A Square refund the closer said was run: Square reads high by exactly the
  // refund until it posts (3-4 hours), so that gap is not a miss.
  var exF = (r.extracted && r.extracted.form) || {};
  var refundPaid = Number(exF.card_paid_out) || 0;
  var refundGap = r.card_variance !== null && refundPaid > 0 && Math.abs(Number(r.card_variance) - refundPaid) <= 1;
  var refundPending = refundGap && exF.refund_answer === "yes";
  var cardBad = r.card_variance !== null && Math.abs(r.card_variance) > tol && !refundPending;
  var s = STATUS[r.status] || STATUS.ok;
  // Drawer figures: saved on the row since 2026-12-03; older nights fall back
  // to what the reader took off the RepairQ screenshot.
  var ex = r.extracted || {};
  var form = ex.form || {};
  var vct = ex.vct || {};
  var drawer = form.drawer_counted != null ? form.drawer_counted : (vct.cash_counted_total != null ? vct.cash_counted_total : null);
  var begin = form.beginning_balance != null ? form.beginning_balance : (vct.beginning_balance != null ? vct.beginning_balance : null);
  var left = drawer != null && r.envelope_amount != null ? Math.round((drawer - r.envelope_amount) * 100) / 100 : null;
  var carry = form.carry;
  var takenIn = drawer != null && begin != null ? Math.round((drawer - begin) * 100) / 100 : r.cash_counted;
  return (
    <div style={card({ borderLeft: "4px solid " + s.color, display: "grid", gap: 8, padding: "11px 14px" })}>
      <div onClick={function() { setOpen(!open); }} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", cursor: "pointer" }}>
        <span style={{ fontWeight: 800, color: STORE_COLOR[r.store], minWidth: 96 }}>{STORE_LABEL[r.store]}</span>
        <span style={{ color: "var(--text-primary)", fontWeight: 600, minWidth: 92 }}>{dayLabel(r.business_date)}</span>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: s.color }}>{s.label}</span>
        <span style={{ fontSize: 12.5, color: cashBad ? "var(--red)" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>cash {signed(r.cash_variance)}</span>
        <span style={{ fontSize: 12.5, color: cardBad ? "var(--red)" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>card {signed(r.card_variance)}</span>
        <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>dropped {money(r.envelope_amount)}</span>
        <span style={{ fontSize: 12.5, color: "var(--text-muted)", marginLeft: "auto" }}>{r.closed_by}</span>
      </div>
      {open ? (
        <div style={{ display: "grid", gap: 10, paddingTop: 4 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, fontSize: 12.5 }}>
            {[["Drawer counted", drawer], ["Began with", begin], ["Cash taken in", takenIn], ["RepairQ cash sales", r.repairq_cash],
              ["Dropped (envelope)", r.envelope_amount], ["Left in drawer", left],
              ["RepairQ card", r.repairq_card], ["Square Items", r.square_items]].map(function(p) {
              return <div key={p[0]} style={{ background: "var(--bg-card-inner)", borderRadius: 8, padding: "7px 10px" }}>
                <div style={{ fontSize: 10.5, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: ".05em" }}>{p[0]}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{money(p[1])}</div>
              </div>;
            })}
          </div>
          {(r.flag_reasons || []).length ? <div style={{ fontSize: 13, color: "var(--red)" }}>{r.flag_reasons.join(" · ")}</div> : null}
          {refundGap ? (
            <div style={{ fontSize: 12.5, color: refundPending ? "var(--text-secondary)" : "var(--red)" }}>
              Card refund of {money(refundPaid)} paid out in RepairQ — {refundPending ? "the closer says it was run on Square; it posts there 3–4 hours later, which is why Square reads high." : exF.refund_answer === "no" ? "the closer said it was NOT run on Square." : "the closer wasn't asked (saved before the refund question existed)."}
            </div>
          ) : null}
          {carry && carry.prev_left != null && begin != null ? (
            <div style={{ fontSize: 12.5, color: Math.abs(begin - carry.prev_left) > tol ? "var(--red)" : "var(--text-secondary)" }}>
              Overnight: {money(carry.prev_left)} was left in the drawer at the {dayLabel(carry.prev_date)} close; it started this day with {money(begin)}.
            </div>
          ) : null}
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            {Number(r.envelope_amount) === 0 ? "Nothing dropped." : r.written_on_envelope ? "Written on the envelope." : "NOT confirmed as written on the envelope."}
            {" "}Square figure {r.square_source === "screenshot" ? "read from the screenshot" : r.square_source === "typed" ? "typed by hand" : "from Square"}.
            {" "}Submitted {new Date(r.updated_at || r.created_at).toLocaleString("en-US", { timeZone: "America/Indiana/Indianapolis" })}{r.submitted_by_email ? " from " + r.submitted_by_email : ""}.
          </div>
          {r.note ? <div style={{ fontSize: 13, color: "var(--text-primary)" }}><b>Closer's note:</b> {r.note}</div> : null}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {r.vct_screenshot_url ? <a href={r.vct_screenshot_url} target="_blank" rel="noreferrer"><img src={r.vct_screenshot_url} alt="RepairQ reconciliation" style={{ height: 110, borderRadius: 6, border: "1px solid var(--border)" }} /></a> : <span style={{ fontSize: 12, color: "var(--text-muted)" }}>no RepairQ screenshot</span>}
            {r.square_screenshot_url ? <a href={r.square_screenshot_url} target="_blank" rel="noreferrer"><img src={r.square_screenshot_url} alt="Square sales summary" style={{ height: 110, borderRadius: 6, border: "1px solid var(--border)" }} /></a> : <span style={{ fontSize: 12, color: "var(--text-muted)" }}>no Square screenshot</span>}
          </div>
          {r.status === "reviewed" ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}><b>Reviewed by {r.reviewed_by}:</b> {r.review_note}</div>
          ) : r.status === "flagged" && props.canReview ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input value={note} onChange={function(e) { setNote(e.target.value); }} placeholder="What happened? e.g. $20 refund paid from the drawer, recounted, fine"
                style={{ flex: "1 1 320px", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 13 }} />
              <button disabled={!note.trim()} onClick={function() { props.onReview(r.id, note); }}
                style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", cursor: note.trim() ? "pointer" : "not-allowed", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>
                Mark reviewed
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Two views (Eric, 2026-12-14): the nightly close-outs, and the pickups that
// take those envelopes to the bank.
export default function CashControlsTab() {
  var [view, setView] = useState("closeouts");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div role="tablist" aria-label="Cash view" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["closeouts", "Nightly close-outs"], ["pickups", "Pickups & deposits"]].map(function(v) {
          var on = view === v[0];
          return <button key={v[0]} role="tab" aria-selected={on} onClick={function() { setView(v[0]); }}
            style={{ minHeight: 40, padding: "0 16px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800,
              border: "1px solid " + (on ? "var(--purple)" : "var(--border)"), background: on ? "var(--purple)" : "var(--bg-card)", color: on ? "#fff" : "var(--text-secondary)" }}>{v[1]}</button>;
        })}
      </div>
      {view === "closeouts" ? <CloseOuts /> : <CashPickupsReview />}
    </div>
  );
}

function CloseOuts() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var [data, setData] = useState(null);
  var [err, setErr] = useState(null);
  var [days, setDays] = useState(14);

  var load = useCallback(async function() {
    setErr(null);
    try {
      var to = new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" });
      var f = new Date(to + "T12:00:00Z"); f.setUTCDate(f.getUTCDate() - (days - 1));
      var r = await af("/api/dialpad/cash-closeout?action=list&from=" + f.toISOString().slice(0, 10) + "&to=" + to);
      var j = await r.json();
      if (!j.success) throw new Error(j.error || "could not load close-outs");
      setData(j);
    } catch (e) { setErr(e.message); }
  }, [af, days]);
  useEffect(function() { load(); }, [load]);

  async function review(id, note) {
    setErr(null);
    try {
      var r = await af("/api/dialpad/cash-closeout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "review", id: id, review_note: note }) });
      var j = await r.json();
      if (!j.success) throw new Error(j.error);
      load();
    } catch (e) { setErr(e.message); }
  }

  if (err) return <div style={card({ borderLeft: "3px solid var(--red)", color: "var(--red)", margin: 20 })}>Cash & Controls could not load: {err}</div>;
  if (!data) return <div style={{ padding: 40, color: "var(--text-muted)", textAlign: "center" }}>Loading close-outs…</div>;
  if (data.not_configured) return <div style={card({ margin: 20 })}>The cash tables don't exist yet — run sql/migration_cash_controls.sql.</div>;

  var flagged = data.rows.filter(function(r) { return r.status === "flagged"; });
  var rest = data.rows.filter(function(r) { return r.status !== "flagged"; });
  var canReview = auth && (auth.role === "admin" || auth.role === "manager");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>Cash & Controls</h2>
        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Nightly close-outs · cash and card must match within ${data.tolerance} · closers use <a href="/closeout" style={{ color: "var(--cyan)" }}>/closeout</a>
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {[7, 14, 30].map(function(n) {
            return <button key={n} onClick={function() { setDays(n); }} style={{ padding: "5px 10px", borderRadius: 7, border: "1px solid var(--border)", cursor: "pointer", fontFamily: "inherit", fontSize: 12,
              background: days === n ? "var(--bg-card-inner)" : "transparent", color: days === n ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: days === n ? 700 : 500 }}>{n} days</button>;
          })}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
        {[["Flagged", flagged.length, flagged.length ? "var(--red)" : "var(--green)"],
          ["Missing nights", data.missing.length, data.missing.length ? "var(--orange)" : "var(--green)"],
          ["Closed out", data.rows.length, "var(--text-primary)"]].map(function(t) {
          return <div key={t[0]} style={card()}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: ".05em" }}>{t[0]}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: t[2], fontVariantNumeric: "tabular-nums" }}>{t[1]}</div>
          </div>;
        })}
      </div>

      {data.missing.length ? (
        <div style={card({ borderLeft: "4px solid var(--orange)" })}>
          <div style={{ fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>No close-out entered</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {data.missing.map(function(m) {
              return <span key={m.store + m.business_date} style={{ fontSize: 12.5, padding: "3px 9px", borderRadius: 999, border: "1px solid var(--border)", color: STORE_COLOR[m.store] }}>
                {STORE_LABEL[m.store]} · {dayLabel(m.business_date)}
              </span>;
            })}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 6 }}>Counted from {dayLabel(data.feature_start)}, when close-outs started. Holidays and logged store closures are left out.</div>
        </div>
      ) : null}

      {flagged.length ? <div style={{ fontSize: 13, fontWeight: 800, color: "var(--red)" }}>Needs a look</div> : null}
      {flagged.map(function(r) { return <Row key={r.id} row={r} canReview={canReview} onReview={review} />; })}

      <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-primary)", marginTop: 4 }}>All close-outs</div>
      {rest.length === 0 && !flagged.length ? (
        <div style={card({ color: "var(--text-secondary)", fontSize: 13 })}>No close-outs entered in the last {days} days.</div>
      ) : rest.map(function(r) { return <Row key={r.id} row={r} canReview={canReview} onReview={review} />; })}
    </div>
  );
}
