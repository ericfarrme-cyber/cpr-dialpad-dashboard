'use client';
// Store Tasks › Tech damages (Matt's Tech Damage Policy; Eric, 2026-12-30: "build
// it, tracking only for January"). The inventory manager's monthly review: every
// part damaged out in RepairQ for the store, who it belongs to, whether it counts,
// and where each technician lands. Rules: lib/tech-damages.js. Data: damages route.
//
// The rows come from the Chrome extension's "Sweep damages" (read-only in RepairQ);
// this screen imports a finished sweep under the person's own sign-in, through the
// extension's bridge (window.postMessage, same page only).
import { useCallback, useEffect, useState } from "react";
import { STORES } from "@/lib/constants";

function usd(n) { return n == null || !isFinite(n) ? "—" : "$" + Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function day(ymd) { return ymd ? new Date(String(ymd).slice(0, 10) + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"; }
function when(iso) { return iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; }
function monthLabel(p) { return new Date(p + "-15T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" }); }
function tint(c, p) { return "color-mix(in srgb, " + c + " " + (p || 14) + "%, transparent)"; }
function sName(k) { return STORES[k] ? STORES[k].name.replace("CPR ", "") : k; }
function months() {
  var now = new Date(), out = [];
  for (var i = 0; i < 4; i++) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); }
  return out;
}

var card = { background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-light)", padding: 18 };
var lbl = { display: "block", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 5 };
var inp = { width: "100%", boxSizing: "border-box", padding: "8px 10px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit" };
var btnP = { padding: "9px 16px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" };
var btnS = { padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" };
var CSS = ".td-t{width:100%;border-collapse:separate;border-spacing:0;overflow:clip;font-size:13px}" +
  ".td-t th,.td-t td{padding:9px 10px;text-align:left;vertical-align:top;border-bottom:1px solid var(--border-light)}" +
  ".td-t thead th{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--text-secondary);font-weight:800;background:var(--bg-card-inner)}" +
  ".td-t tfoot th,.td-t tfoot td{border-bottom:none;background:var(--bg-card-inner);font-weight:800}" +
  ".td-meter{transition:width .8s cubic-bezier(.2,.8,.2,1)}@media (prefers-reduced-motion: reduce){.td-meter{transition:none}}";

async function call(auth, url, body) {
  var r = await auth.authFetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  var j = await r.json().catch(function () { return {}; });
  if (!r.ok || j.success === false) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

// The policy's brackets as a track: green to $150, amber to $200, orange to $250.
export function BracketMeter({ total, height }) {
  var pct = Math.min(100, (Number(total) || 0) / 250 * 100);
  return (
    <div>
      <div aria-hidden="true" style={{ position: "relative", height: height || 10, borderRadius: 999, background: "linear-gradient(90deg, " + tint("var(--green)", 22) + " 0 60%, " + tint("var(--yellow, #EAB308)", 25) + " 60% 80%, " + tint("var(--orange)", 28) + " 80% 100%)" }}>
        <div className="td-meter" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct + "%", borderRadius: 999, background: pct >= 100 ? "var(--red)" : pct >= 80 ? "var(--orange)" : pct >= 60 ? "var(--yellow, #EAB308)" : "var(--green)" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "var(--text-secondary)", marginTop: 3, fontVariantNumeric: "tabular-nums" }}><span>$0</span><span>$150</span><span>$200</span><span>$250</span></div>
    </div>
  );
}
export function keepText(lost) { return lost === 0 ? "keeps 100%" : lost === 100 ? "loses 100%" : "loses " + lost + "%"; }

export default function TechDamages({ auth, store }) {
  var [period, setPeriod] = useState(months()[0]);
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [msg, setMsg] = useState(null);
  var load = useCallback(async function () {
    setErr(null);
    try { setD(await call(auth, "/api/dialpad/damages?action=list&period=" + period + (store ? "&store=" + store : ""))); }
    catch (e) { setErr(e.message); }
  }, [auth, period, store]);
  useEffect(function () { setD(null); load(); }, [load]);
  // A message about one store's import must not follow you to another store or month.
  useEffect(function () { setMsg(null); }, [store, period]);

  if (err && !d) return <div role="alert" style={Object.assign({}, card, { color: "var(--red)" })}>Tech damages could not load: {err} <button onClick={load} style={btnS}>Retry</button></div>;
  if (!d) return <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>Loading tech damages…</div>;

  var live = (d.rows || []).filter(function (r) { return !r.gone_from_report; });
  var gone = (d.rows || []).filter(function (r) { return r.gone_from_report; });
  var counted = live.filter(function (r) { return r.decision === "counts"; });
  var excluded = live.filter(function (r) { return r.decision === "excluded"; });
  var pending = live.filter(function (r) { return !r.decision; });
  var sum = function (a) { return a.reduce(function (s, r) { return s + Number(r.cost || 0); }, 0); };

  return (
    <section style={{ display: "grid", gap: 14 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h3 style={{ margin: 0, color: "var(--text-primary)", fontSize: 18, fontWeight: 800 }}>Tech damages · {sName(d.store)}</h3>
          <div style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 3 }}>Every part damaged out in RepairQ, who it belongs to, and where each technician lands under the Tech Damage Policy.</div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-secondary)" }}>Month
          <select value={period} onChange={function (e) { setPeriod(e.target.value); }} style={Object.assign({}, inp, { width: "auto" })}>{months().map(function (p) { return <option key={p} value={p}>{monthLabel(p)}</option>; })}</select>
        </label>
      </div>

      <div role="status" style={{ padding: "11px 14px", borderRadius: 12, background: tint("var(--cyan)", 9), border: "1px solid " + tint("var(--cyan)", 30), color: "var(--text-body)", fontSize: 13 }}>
        <b>Tracking only.</b> Damages are recorded, reviewed and shared, but nobody's Tech Bonus changes{d.pay_effect_from ? " until " + monthLabel(d.pay_effect_from) : " until Eric turns the bonus cut on"}.
      </div>

      {d.not_configured && <div role="status" style={Object.assign({}, card, { fontSize: 13.5 })}>Tech damages switch on when <b>{d.not_configured}</b> is run in Supabase.</div>}
      {msg && <div role="status" style={{ padding: "10px 14px", borderRadius: 12, background: tint(msg.bad ? "var(--red)" : "var(--green)", 10), border: "1px solid " + tint(msg.bad ? "var(--red)" : "var(--green)", 32), fontSize: 13, color: "var(--text-body)" }}>{msg.text}</div>}

      {!d.not_configured && <ImportPanel auth={auth} d={d} onDone={function (t, bad) { setMsg({ text: t, bad: bad }); load(); }} />}

      {!d.not_configured && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Tile label="From RepairQ" value={d.reconcile ? usd(d.reconcile.report_total) : "—"} sub={d.sweep ? (d.reconcile.matches ? live.filter(function (r) { return r.source === "sweep"; }).length + " parts · matches RepairQ's Damaged report" : "Rows add to " + usd(d.reconcile.swept_total) + " — doesn't match the report") : "Not swept yet for " + monthLabel(period)} tone={d.sweep ? (d.reconcile.matches ? "var(--green)" : "var(--red)") : "var(--text-secondary)"} />
          <Tile label="Counts toward a tech" value={usd(sum(counted))} sub={counted.length + " part" + (counted.length === 1 ? "" : "s")} />
          <Tile label="Needs a decision" value={String(pending.length)} sub={pending.length ? usd(sum(pending)) + " · pick who caused it" : "nothing waiting"} tone={pending.length ? "var(--orange)" : "var(--green)"} />
          <Tile label="Set aside" value={usd(sum(excluded))} sub={excluded.length + " not counted (solder, small parts…)"} />
        </div>
      )}

      {(d.totals || []).length > 0 && (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15 }}>Where each technician lands</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {d.totals.map(function (t) {
              return <div key={t.technician} style={Object.assign({}, card, { flex: "1 1 230px", minWidth: 0, padding: "14px 16px", display: "grid", gap: 7, borderColor: t.pending_n ? tint("var(--orange)", 45) : "var(--border-light)" })}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}><b style={{ color: "var(--text-primary)" }}>{t.technician}</b><b style={{ color: "var(--text-primary)", fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{usd(t.counted)}</b></div>
                <BracketMeter total={t.counted} />
                <div style={{ fontSize: 12, color: "var(--text-body)" }}>{t.counted_n} counted{t.excluded_n ? " · " + t.excluded_n + " set aside (" + usd(t.excluded) + ")" : ""}{t.pending_n ? " · " + t.pending_n + " waiting" : ""}</div>
                <div style={{ fontSize: 12, color: t.no_tech_bonus ? "var(--text-secondary)" : t.bracket_lost ? "var(--orange)" : "var(--green)", fontWeight: 600 }}>{t.no_tech_bonus ? "Salaried — no Tech Bonus to cut" : (t.counted < 150 ? "Under $150 · " : "") + keepText(t.bracket_lost) + (t.to_next != null ? " · " + usd(t.to_next) + " to the next step" : "")}</div>
              </div>;
            })}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Under $150 keeps 100% · $150–199.99 loses 33% · $200–249.99 loses 75% · $250 or more loses 100%. Resets on the 1st.</div>
        </div>
      )}

      {!d.not_configured && <Rows auth={auth} d={d} rows={live} reload={load} setMsg={setMsg} period={period} />}
      {gone.length > 0 && <div style={Object.assign({}, card, { fontSize: 12.5, color: "var(--text-secondary)" })}><b style={{ color: "var(--orange)" }}>{gone.length} earlier row{gone.length > 1 ? "s" : ""} no longer in RepairQ's report</b> (corrected in RepairQ, or traced better by a later sweep). They are left out of every total: {gone.map(function (r) { return r.catalog_item.slice(0, 50) + " " + usd(r.cost); }).join(" · ")}</div>}
      {!d.not_configured && <Disputes auth={auth} d={d} reload={load} />}
    </section>
  );
}

function Tile({ label, value, sub, tone }) {
  return <div style={Object.assign({}, card, { flex: "1 1 200px", padding: "13px 15px", display: "grid", gap: 3 })}>
    <div style={{ fontSize: 11, letterSpacing: ".07em", textTransform: "uppercase", color: "var(--text-secondary)", fontWeight: 700 }}>{label}</div>
    <div style={{ fontSize: 23, fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{value}</div>
    <div style={{ fontSize: 12.5, color: tone || "var(--text-secondary)", fontWeight: 600 }}>{sub}</div>
  </div>;
}

// Finished sweeps the extension is holding, offered for import.
function ImportPanel({ auth, d, onDone }) {
  var [ext, setExt] = useState(null); // null = not heard from yet
  var [sweeps, setSweeps] = useState([]);
  var [busy, setBusy] = useState(null);
  var [importedIds] = useState(function () { return {}; });
  useEffect(function () {
    function on(e) {
      if (e.source !== window || !e.data || e.data.source !== "ft-extension") return;
      if (e.data.type === "hello") setExt({ version: e.data.version });
      // A poll answered before the extension recorded an import would put the
      // sweep back on the list for a few seconds; imported ids stay filtered out.
      if (e.data.type === "damage-sweeps") { setExt({ version: e.data.version }); setSweeps((e.data.sweeps || []).filter(function (x) { return !importedIds[x.id]; })); }
    }
    window.addEventListener("message", on);
    var ask = function () { window.postMessage({ source: "ft-dashboard", type: "get-damage-sweeps" }, window.location.origin); };
    ask();
    var t = setTimeout(function () { setExt(function (x) { return x || { missing: true }; }); }, 1500);
    var iv = setInterval(ask, 8000);
    return function () { window.removeEventListener("message", on); clearTimeout(t); clearInterval(iv); };
  }, []);
  var mine = sweeps.filter(function (s) { return s.store === d.store; });
  async function imp(s) {
    setBusy(s.id);
    try {
      var j = await call(auth, "/api/dialpad/damages", { action: "import", sweep: s });
      importedIds[s.id] = true;
      window.postMessage({ source: "ft-dashboard", type: "mark-imported", id: s.id }, window.location.origin);
      setSweeps(function (xs) { return xs.filter(function (x) { return x.id !== s.id; }); });
      onDone("Imported " + sName(s.store) + " · " + monthLabel(s.period) + ": " + j.traced + " traced, " + j.untraced + " to name" + (j.marked_gone ? ", " + j.marked_gone + " earlier row(s) no longer in the report" : "") + ". RepairQ total " + usd(j.report_total) + ".");
    } catch (e) { onDone("Import failed: " + e.message, true); }
    setBusy(null);
  }
  return (
    <div style={Object.assign({}, card, { padding: "14px 16px", display: "grid", gap: 8 })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
        <b style={{ color: "var(--text-primary)" }}>Sweep from RepairQ</b>
        <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{d.sweep ? "Last imported " + when(d.sweep.swept_at) + (d.sweep.swept_by ? " · swept by " + d.sweep.swept_by : "") : "Nothing imported for this month yet"}</span>
      </div>
      {ext === null && <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Looking for the Chrome extension…</div>}
      {ext && ext.missing && <div style={{ fontSize: 12.5, color: "var(--text-body)" }}>The Ticket Grader extension (version 1.1 or later) isn't on this browser. Install or reload it in <b>chrome://extensions</b>, then refresh this page.</div>}
      {ext && !ext.missing && !mine.length && <div style={{ fontSize: 12.5, color: "var(--text-body)" }}>To sweep: open RepairQ set to <b>{sName(d.store)}</b>, click the extension, pick the month and press <b>Sweep damages</b>. When it says Done, come back here — the sweep shows up to import.{sweeps.length ? " (Waiting sweeps for other stores: " + sweeps.map(function (s) { return sName(s.store) + " " + s.period; }).join(", ") + ".)" : ""}</div>}
      {mine.map(function (s) {
        var nUnt = (s.untraced || []).reduce(function (a, x) { return a + (x.qty || 1); }, 0);
        return <div key={s.id} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderRadius: 12, background: "var(--bg-card-inner)" }}>
          <span style={{ fontSize: 13, color: "var(--text-body)" }}><b style={{ color: "var(--text-primary)" }}>{monthLabel(s.period)}</b> · {s.report.lines} report lines, {usd(s.report.total)} · traced {s.items.length}{nUnt ? ", " + nUnt + " to name" : ""} · swept {when(s.swept_at)}</span>
          <button disabled={busy === s.id} onClick={function () { imp(s); }} style={Object.assign({}, btnP, { opacity: busy === s.id ? .6 : 1 })}>{busy === s.id ? "Importing…" : "Import"}</button>
        </div>;
      })}
    </div>
  );
}

function Rows({ auth, d, rows, reload, setMsg, period }) {
  var [adding, setAdding] = useState(false);
  var [sharing, setSharing] = useState(false);
  var names = (d.roster || []).map(function (r) { return r.name; });
  async function share() {
    if (!window.confirm("Share " + monthLabel(period) + " totals with each technician? They'll see their own damages on My Performance and have " + d.dispute_days + " days to dispute.")) return;
    setSharing(true);
    try { var j = await call(auth, "/api/dialpad/damages", { action: "share", period: period, store: d.store }); setMsg({ text: "Shared " + j.shared + " damage" + (j.shared === 1 ? "" : "s") + " with technicians." + (j.still_undecided ? " " + j.still_undecided + " still need a decision and weren't shared." : "") }); reload(); }
    catch (e) { setMsg({ text: e.message, bad: true }); }
    setSharing(false);
  }
  var unshared = rows.filter(function (r) { return r.decision && r.technician && !r.shared_at; }).length;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15 }}>Damaged parts · {monthLabel(period)}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={function () { setAdding(!adding); }} style={btnS}>{adding ? "Cancel" : "＋ Add a damage by hand"}</button>
          <button disabled={!unshared || sharing} onClick={share} style={Object.assign({}, btnP, { opacity: !unshared || sharing ? .5 : 1 })}>{unshared ? "Share " + unshared + " with technicians" : "All decided damages shared"}</button>
        </div>
      </div>
      {adding && <AddManual auth={auth} d={d} period={period} names={names} done={function () { setAdding(false); reload(); }} setMsg={setMsg} />}
      {!rows.length ? <div style={Object.assign({}, card, { color: "var(--text-secondary)", textAlign: "center" })}>No damages recorded for {monthLabel(period)} yet. Sweep from RepairQ, or add one by hand.</div> : (
        <div style={{ overflowX: "auto", border: "1px solid var(--border-light)", borderRadius: 12 }}>
          <table className="td-t" style={{ minWidth: 900 }}>
            <thead><tr>
              <th scope="col" style={{ width: "7%" }}>Date</th><th scope="col" style={{ width: "30%" }}>Part</th><th scope="col" style={{ width: "10%" }}>Ticket</th>
              <th scope="col" style={{ width: "13%" }}>Marked by</th><th scope="col" style={{ width: "16%" }}>Technician</th><th scope="col" style={{ width: "8%", textAlign: "right" }}>Cost</th><th scope="col" style={{ width: "16%" }}>Decision</th>
            </tr></thead>
            <tbody>{rows.map(function (r) { return <Row key={r.id + ":" + (r.updated_at || "")} r={r} d={d} auth={auth} names={names} reload={reload} setMsg={setMsg} />; })}</tbody>
            <tfoot><tr><th scope="row">Total</th><td>{rows.length} parts</td><td><br /></td><td><br /></td><td><br /></td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{usd(rows.reduce(function (a, r) { return a + Number(r.cost || 0); }, 0))}</td><td style={{ color: d.reconcile && d.reconcile.matches ? "var(--green)" : "var(--text-secondary)" }}>{d.reconcile ? (d.reconcile.matches ? "= RepairQ" : "≠ RepairQ " + usd(d.reconcile.report_total)) : ""}</td></tr></tfoot>
          </table>
        </div>
      )}
      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Cost is the part's raw cost in RepairQ; shipping is never included. RMA returns don't appear (RepairQ files them separately). Parts around {usd(d.small_part_max)} or less and board-level solder parts are set aside automatically — change any of them. "Marked by" is whoever marked the part Damaged in RepairQ, which isn't always who caused it.</div>
    </div>
  );
}

function Row({ r, d, auth, names, reload, setMsg }) {
  var [tech, setTech] = useState(r.technician || "");
  var [dec, setDec] = useState(r.decision === "excluded" ? "x:" + (r.exclude_reason || "other") : (r.decision || ""));
  var [busy, setBusy] = useState(false);
  var dirty = (tech || "") !== (r.technician || "") || dec !== (r.decision === "excluded" ? "x:" + (r.exclude_reason || "other") : (r.decision || ""));
  async function save() {
    setBusy(true);
    try {
      var body = { action: "decide", id: r.id, technician: tech || null, decision: dec === "counts" ? "counts" : dec.indexOf("x:") === 0 ? "excluded" : null, exclude_reason: dec.indexOf("x:") === 0 ? dec.slice(2) : null };
      await call(auth, "/api/dialpad/damages", body); reload();
    } catch (e) { setMsg({ text: e.message, bad: true }); }
    setBusy(false);
  }
  var disagree = r.traced && r.ticket_repaired_by && r.damaged_by_name && r.ticket_repaired_by !== r.damaged_by_name;
  var markerNoBonus = !!(d.roster || []).find(function (p) { return p.name === r.damaged_by_name && p.no_tech_bonus; });
  var chip = r.decision === "counts" ? ["Counts", "var(--red)"] : r.decision === "excluded" ? ["Doesn't count", "var(--text-secondary)"] : ["Needs a decision", "var(--orange)"];
  return (
    <tr>
      <td style={{ color: "var(--text-body)", whiteSpace: "nowrap" }}>{day(r.damaged_on)}{r.damaged_time ? <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{r.damaged_time}</div> : null}</td>
      <th scope="row" style={{ fontWeight: 600, color: "var(--text-primary)" }}>
        {r.catalog_item}
        {r.item_type && <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 400 }}>{r.item_type}{r.source === "manual" ? " · added by hand" : !r.traced ? " · couldn't trace to a unit in RepairQ" : ""}</div>}
        {r.note && <div style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 400, marginTop: 2 }}>Note: “{r.note}”</div>}
        {(r.note_names || []).length > 0 && <div style={{ fontSize: 11.5, color: "var(--orange)", fontWeight: 600, marginTop: 2 }}>The note names {r.note_names.join(" and ")}; marked by {r.damaged_by_name || "someone else"}. Who caused it?</div>}
        {!(r.note_names || []).length && disagree && <div style={{ fontSize: 11.5, color: "var(--orange)", fontWeight: 600, marginTop: 2 }}>Marked by {r.damaged_by_name}; the repair is {r.ticket_repaired_by}'s. Who caused it?</div>}
        {!(r.note_names || []).length && !disagree && markerNoBonus && !r.decision && <div style={{ fontSize: 11.5, color: "var(--orange)", fontWeight: 600, marginTop: 2 }}>Marked by {r.damaged_by_name}, who isn't on the tech bonus. Who caused it?</div>}
        {r.dispute_status === "open" && <div style={{ fontSize: 11.5, color: "var(--orange)", fontWeight: 700, marginTop: 2 }}>Disputed by {r.disputed_by}</div>}
      </th>
      <td>{r.ticket_number ? <a href={"https://cpr.repairq.io/ticket/" + r.ticket_number} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", textDecoration: "none" }}>#{r.ticket_number}</a> : <span style={{ color: "var(--text-secondary)" }}>—</span>}</td>
      <td style={{ color: "var(--text-body)" }}>{r.damaged_by_name || r.damaged_by || "—"}</td>
      <td><select aria-label="Technician" value={tech} onChange={function (e) { setTech(e.target.value); }} style={Object.assign({}, inp, { padding: "6px 8px", fontSize: 12.5 })}><option value="">Pick who caused it</option>{names.map(function (n) { return <option key={n} value={n}>{n}</option>; })}</select></td>
      <td style={{ textAlign: "right", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{usd(r.cost)}</td>
      <td>
        <select aria-label="Decision" value={dec} onChange={function (e) { setDec(e.target.value); }} style={Object.assign({}, inp, { padding: "6px 8px", fontSize: 12.5, borderColor: tint(chip[1], 55) })}>
          <option value="">Needs a decision</option>
          <option value="counts">Counts</option>
          {Object.keys(d.exclude_reasons || {}).map(function (k) { return <option key={k} value={"x:" + k}>Doesn't count · {d.exclude_reasons[k]}</option>; })}
        </select>
        {dirty ? <button disabled={busy} onClick={save} style={Object.assign({}, btnP, { marginTop: 6, padding: "6px 12px", fontSize: 12.5 })}>{busy ? "Saving…" : "Save"}</button>
          : <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>{r.decided_by === "auto" ? "sorted automatically" : r.decided_by ? "by " + r.decided_by : ""}{r.shared_at ? " · shared" : ""}</div>}
      </td>
    </tr>
  );
}

function AddManual({ auth, d, period, names, done, setMsg }) {
  var [f, setF] = useState({ catalog_item: "", cost: "", ticket_number: "", technician: "", note: "" });
  var [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await call(auth, "/api/dialpad/damages", Object.assign({ action: "add_manual", period: period, store: d.store }, f)); setMsg({ text: "Added." }); done(); }
    catch (e) { setMsg({ text: e.message, bad: true }); }
    setBusy(false);
  }
  function set(k) { return function (e) { var o = Object.assign({}, f); o[k] = e.target.value; setF(o); }; }
  return (
    <div style={Object.assign({}, card, { display: "grid", gap: 10 })}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <label style={{ gridColumn: "span 2" }}><span style={lbl}>Part</span><input value={f.catalog_item} onChange={set("catalog_item")} placeholder="e.g. Back glass · iPhone 15" style={inp} /></label>
        <label><span style={lbl}>Raw part cost</span><input value={f.cost} onChange={set("cost")} inputMode="decimal" placeholder="no shipping" style={inp} /></label>
        <label><span style={lbl}>Ticket #</span><input value={f.ticket_number} onChange={set("ticket_number")} style={inp} /></label>
        <label><span style={lbl}>Technician</span><select value={f.technician} onChange={set("technician")} style={inp}><option value="">Decide later</option>{names.map(function (n) { return <option key={n}>{n}</option>; })}</select></label>
      </div>
      <label><span style={lbl}>Note</span><input value={f.note} onChange={set("note")} placeholder="What happened" style={inp} /></label>
      <div><button disabled={busy} onClick={go} style={btnP}>{busy ? "Adding…" : "Add damage"}</button></div>
    </div>
  );
}

function Disputes({ auth, d, reload }) {
  var open = (d.rows || []).filter(function (r) { return r.dispute_status; });
  var [ruling, setRuling] = useState({});
  var [err, setErr] = useState(null);
  async function rule(r, status) {
    setErr(null);
    try { await call(auth, "/api/dialpad/damages", { action: "rule", id: r.id, status: status, ruling: ruling[r.id] || "" }); reload(); }
    catch (e) { setErr(e.message); }
  }
  return (
    <div style={Object.assign({}, card, { display: "grid", gap: 10 })}>
      <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15 }}>Disputes</div>
      {!open.length && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>None. Once totals are shared, each technician has {d.dispute_days} days to dispute a damage in writing from My Performance; Matt decides.</div>}
      {open.map(function (r) {
        return <div key={r.id} style={{ padding: "12px 14px", borderRadius: 12, background: "var(--bg-card-inner)", display: "grid", gap: 6 }}>
          <div style={{ fontSize: 13, color: "var(--text-primary)" }}><b>{r.disputed_by}</b> · {r.catalog_item} · {usd(r.cost)} <span style={{ color: r.dispute_status === "open" ? "var(--orange)" : "var(--text-secondary)", fontWeight: 700 }}>· {r.dispute_status}</span></div>
          <div style={{ fontSize: 13, color: "var(--text-body)", whiteSpace: "pre-wrap" }}>“{r.dispute_text}”</div>
          {r.dispute_ruling && <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Ruling by {r.dispute_ruled_by}: {r.dispute_ruling}</div>}
          {r.dispute_status === "open" && d.can_rule && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input value={ruling[r.id] || ""} onChange={function (e) { var o = Object.assign({}, ruling); o[r.id] = e.target.value; setRuling(o); }} placeholder="Your ruling (the technician sees it)" style={Object.assign({}, inp, { flex: "1 1 260px", width: "auto" })} />
            <button onClick={function () { rule(r, "upheld"); }} style={btnS}>Uphold — doesn't count</button>
            <button onClick={function () { rule(r, "rejected"); }} style={btnS}>Reject — still counts</button>
          </div>}
        </div>;
      })}
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</div>}
    </div>
  );
}
