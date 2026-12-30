'use client';
// Store tasks for people who hold a store duty (Matt, 2026-12-09):
//   Inventory Manager  -- damage & shrinkage report every 14 days for their home
//                         store, and the store's supplies/tools expenses against
//                         its monthly budget.
//   Advanced Repair Manager -- sees every store, approves expenses over budget.
// Managers and admins see it too (any store). Everything is the store-ops route;
// the screenshot is read by extract-shrinkage, the same reader the P&L uses.
//
// Matt, 2026-12-10: damage/shrinkage and logging expenses are for the manager
// role and up. Everyone else sees the store's budget, what's spent and what's
// left -- not how the budget is worked out. Spending over budget is asked for
// BEFORE buying, and the approver is told to message the person first.
import { useEffect, useState, useCallback, useRef } from "react";
import { STORES } from "@/lib/constants";
import TechDamages from "@/components/TechDamages";

var KEYS = ["fishers", "bloomington", "indianapolis"];
function sName(k) { return k ? (STORES[k] ? STORES[k].name : k).replace("CPR ", "") : "—"; }
function sColor(k) { return STORES[k] ? STORES[k].color : "var(--text-muted)"; }
function tint(c, pct) { return "color-mix(in srgb, " + c + " " + (pct || 14) + "%, transparent)"; }
function usd(n) { return n == null || !isFinite(n) ? "—" : (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function day(iso) { return iso ? new Date(String(iso).length > 10 ? iso : iso + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"; }
function monthName(p) { return new Date(p + "-15T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" }); }
function toB64(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () { var s = String(fr.result); res({ data: s.slice(s.indexOf(",") + 1), media_type: file.type || "image/png", name: file.name }); };
    fr.onerror = function () { rej(new Error("Could not read the file.")); };
    fr.readAsDataURL(file);
  });
}

var card = { background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-light)", padding: 18 };
var h3 = { margin: 0, color: "var(--text-primary)", fontSize: 16, fontWeight: 800 };
var sub = { color: "var(--text-secondary)", fontSize: 12.5, marginTop: 3, lineHeight: 1.45 };
var inp = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit" };
var lbl = { display: "block", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 5 };
var btnP = { padding: "9px 16px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" };
var btnS = { padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer" };

async function call(auth, url, body) {
  var r = await auth.authFetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  var j = await r.json().catch(function () { return {}; });
  if (!r.ok || j.success === false) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

export default function StoreTasks({ auth, store }) {
  var isBoss = auth && (auth.role === "admin" || auth.role === "manager");
  var [pick, setPick] = useState(null);
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var load = useCallback(async function () {
    setLoading(true); setErr(null);
    try {
      // An admin or manager has no home store of their own: start on the store the page is showing.
      var s = pick || (isBoss && store ? store : "");
      var j = await call(auth, "/api/dialpad/store-ops?action=my_tasks" + (s ? "&store=" + s : ""));
      setD(j);
      if (!pick && j.store) setPick(j.store);
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }, [auth, pick, isBoss, store]);
  useEffect(function () { load(); }, [load]);

  if (loading && !d) return <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>Loading store tasks…</div>;
  if (err && !d) return <div role="alert" style={Object.assign({}, card, { color: "var(--red)" })}>Could not load store tasks: {err} <button onClick={load} style={btnS}>Retry</button></div>;
  if (d.not_configured) return <div style={card}><div style={h3}>Store tasks</div><div style={sub}>Not switched on yet. Run <b>{d.migration}</b> in Supabase.</div></div>;

  var me = d.me || {};
  var duties = me.duties || [];
  if (!d.can_manage) return <BudgetOnly d={d} />;
  // Every store: admins and the ARM. Other managers work their own store (2026-12-10).
  var canPickStore = (auth && auth.role === "admin") || duties.indexOf("advanced_repair_manager") >= 0;
  var dutyText = duties.length ? duties.map(function (k) { return d.duty_labels[k] ? d.duty_labels[k].label : k; }).join(" · ") : (isBoss ? (auth.role === "admin" ? "Admin" : "Manager") : "No store duty");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <style dangerouslySetInnerHTML={{ __html: "@keyframes st-rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}} .st-in{animation:st-rise .4s both} .st-meter{transition:width .8s cubic-bezier(.2,.8,.2,1)} @media (prefers-reduced-motion: reduce){.st-in{animation:none}.st-meter{transition:none}}" }} />
      <div className="st-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700 }}>{dutyText}</div>
          <h2 style={{ margin: "4px 0 0", color: "var(--text-primary)", fontSize: 22, fontWeight: 800 }}>Store tasks{d.store ? " · " + sName(d.store) : ""}</h2>
        </div>
        {canPickStore && (
          <div role="tablist" aria-label="Store" style={{ display: "flex", gap: 6 }}>
            {KEYS.map(function (k) {
              var on = d.store === k;
              return <button key={k} role="tab" aria-selected={on} onClick={function () { setPick(k); }} style={{ padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, border: "1px solid " + (on ? sColor(k) : "var(--border)"), background: on ? tint(sColor(k), 14) : "var(--bg-card)", color: on ? sColor(k) : "var(--text-secondary)" }}>{sName(k)}</button>;
            })}
          </div>
        )}
      </div>

      {!d.store && <div style={card}><div style={sub}>{d.records_unavailable ? "Duties are not switched on yet." : "Your login is not linked to a store. Ask an admin to set your home store under Employment."}</div></div>}
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</div>}

      {d.waiting && d.waiting.length > 0 && <Approvals auth={auth} rows={d.waiting} reload={load} />}
      {d.store && <InventoryReport auth={auth} d={d} reload={load} />}
      {d.store && <Expenses auth={auth} d={d} reload={load} />}
      {/* Tech damages (Matt's Tech Damage Policy, 2026-12-30) -- the store's inventory manager, the ARM and admins. Tracking only. */}
      {d.store && d.can_work_store && <TechDamages auth={auth} store={d.store} />}
    </div>
  );
}

// ── inventory report ───────────────────────────────────────────────────────────
function InventoryReport({ auth, d, reload }) {
  var rep = d.report;
  var can = d.can_work_store;
  var [shot, setShot] = useState(null);
  var [preview, setPreview] = useState(null);
  var [reading, setReading] = useState(false);
  var [read, setRead] = useState(null);
  var [form, setForm] = useState(null);
  var [busy, setBusy] = useState(false);
  var [msg, setMsg] = useState(null);
  var fileRef = useRef(null);

  async function choose(file) {
    if (!file) return;
    setMsg(null); setRead(null); setForm(null);
    var b = await toB64(file);
    setShot(b); setPreview(URL.createObjectURL(file));
    setReading(true);
    try {
      var j = await call(auth, "/api/dialpad/extract-shrinkage", { pages: [b] });
      var mine = (j.by_store || []).find(function (x) { return x.store === d.store; }) || { damaged: 0, shrinkage: 0, voided: 0 };
      var others = (j.by_store || []).filter(function (x) { return x.store !== d.store && (x.damaged || x.shrinkage || x.voided); });
      var unc = (j.unclassified || []).filter(function (x) { return !x.store || x.store === d.store; }).reduce(function (a, x) { return a + (x.cost || 0); }, 0);
      setRead({ j: j, others: others, multi: (j.unmatched_locations || []).length > 0 || others.length > 0 });
      setForm({ damaged: String(mine.damaged || 0), shrinkage: String(mine.shrinkage || 0), voided: String(mine.voided || 0), unclassified: String(Math.round(unc * 100) / 100), period_shown: j.period_shown || "" });
    } catch (e) {
      setMsg({ bad: true, text: "Could not read it (" + e.message + "). Type the figures in instead." });
      setForm({ damaged: "", shrinkage: "", voided: "", unclassified: "", period_shown: "" });
    }
    setReading(false);
  }
  async function save() {
    setBusy(true); setMsg(null);
    try {
      var lines = read ? (read.j.line_items || []).filter(function (l) { return !l.store || l.store === d.store; }) : null;
      var j = await call(auth, "/api/dialpad/store-ops", { action: "save_inventory_report", store: d.store, report: Object.assign({}, form, { lines: lines }), screenshot: shot });
      if (j.not_configured) throw new Error("Run " + j.migration + " in Supabase first.");
      setMsg({ text: "Report filed. The Area Manager and the Advanced Repair Manager will see it on their Morning Brief." });
      setShot(null); setPreview(null); setRead(null); setForm(null); reload();
    } catch (e) { setMsg({ bad: true, text: e.message }); }
    setBusy(false);
  }

  var due = rep;
  var state = !due ? null : due.never ? { color: "var(--orange)", text: "No report filed yet" }
    : due.overdue ? { color: "var(--red)", text: "Overdue by " + due.days_over + " day" + (due.days_over === 1 ? "" : "s") }
    : { color: "var(--green)", text: "Next due " + day(due.due_at) };
  var total = form ? ["damaged", "shrinkage", "voided"].reduce(function (a, k) { return a + (Number(form[k]) || 0); }, 0) : 0;

  return (
    <section className="st-in" style={Object.assign({}, card, { animationDelay: "60ms" })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <div style={h3}>Damage &amp; shrinkage report</div>
          <div style={sub}>Every {d.report_every_days} days. In RepairQ open <b>Inventory Usage Summary</b>, set the location to <b>{sName(d.store)} only</b> (it defaults to “3 locations selected”), and screenshot the Damaged and Shrinkage tabs.</div>
        </div>
        {state && <span style={{ padding: "5px 12px", borderRadius: 999, background: tint(state.color, 14), color: state.color, fontWeight: 800, fontSize: 12.5, whiteSpace: "nowrap" }}>{state.text}</span>}
      </div>

      {rep && rep.last && (
        <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--text-secondary)" }}>
          Last filed {day(rep.last.created_at)} by {rep.last.uploaded_by || "—"}{rep.last.period_shown ? " · covers " + rep.last.period_shown : ""} · damaged {usd(rep.last.damaged)}, shrinkage {usd(rep.last.shrinkage)}{rep.last.voided ? ", voided " + usd(rep.last.voided) : ""}.
        </div>
      )}

      {can ? (
        <div style={{ marginTop: 14 }}>
          {!form && !reading && (
            <label style={Object.assign({}, btnP, { display: "inline-block" })}>
              ＋ Upload the screenshot
              <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={function (e) { choose(e.target.files && e.target.files[0]); }} />
            </label>
          )}
          {reading && <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>Reading the report…</div>}
          {form && (
            <div style={{ display: "grid", gridTemplateColumns: preview ? "minmax(0, 1fr) minmax(0, 1.1fr)" : "1fr", gap: 16, marginTop: 4 }}>
              {preview && <img src={preview} alt="The uploaded report" style={{ width: "100%", borderRadius: 10, border: "1px solid var(--border)", maxHeight: 360, objectFit: "contain", background: "var(--bg-card-inner)" }} />}
              <div>
                {read && read.multi && (
                  <div role="alert" style={{ marginBottom: 10, padding: "9px 12px", borderRadius: 10, background: tint("var(--orange)", 12), color: "var(--text-body)", fontSize: 12.5 }}>
                    This report includes other locations{read.others.length ? " (" + read.others.map(function (o) { return sName(o.store); }).join(", ") + ")" : ""}. Only {sName(d.store)}'s figures are filled in below — set the RepairQ location filter to {sName(d.store)} only next time.
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {[["damaged", "Damaged"], ["shrinkage", "Shrinkage"], ["voided", "Voided"], ["unclassified", "Couldn't classify"]].map(function (f) {
                    return <label key={f[0]}><span style={lbl}>{f[1]}</span><input style={inp} inputMode="decimal" value={form[f[0]]} onChange={function (e) { var o = Object.assign({}, form); o[f[0]] = e.target.value; setForm(o); }} /></label>;
                  })}
                  <label style={{ gridColumn: "1 / -1" }}><span style={lbl}>Dates the report covers</span><input style={inp} value={form.period_shown} onChange={function (e) { setForm(Object.assign({}, form, { period_shown: e.target.value })); }} placeholder="e.g. Nov 24 – Dec 7" /></label>
                </div>
                <div style={{ marginTop: 10, color: "var(--text-primary)", fontWeight: 800 }}>Total loss {usd(total)}</div>
                {read && read.j.notes && <div style={{ marginTop: 6, color: "var(--text-secondary)", fontSize: 12 }}>Reader's note: {read.j.notes}</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button onClick={save} disabled={busy || !shot} style={Object.assign({}, btnP, { opacity: busy ? 0.6 : 1 })}>{busy ? "Filing…" : "File the report"}</button>
                  <button onClick={function () { setForm(null); setShot(null); setPreview(null); setRead(null); }} style={btnS}>Cancel</button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : <div style={Object.assign({}, sub, { marginTop: 12 })}>Only {sName(d.store)}'s Inventory Manager, the Advanced Repair Manager or a manager files this report.</div>}
      {msg && <div role={msg.bad ? "alert" : "status"} style={{ marginTop: 10, fontSize: 12.5, color: msg.bad ? "var(--red)" : "var(--green)" }}>{msg.text}</div>}

      {d.recent_reports && d.recent_reports.length > 1 && (
        <div style={{ marginTop: 16 }}>
          <div style={lbl}>History</div>
          <div style={{ display: "grid", gap: 4 }}>
            {d.recent_reports.map(function (r) {
              var t = Number(r.damaged) + Number(r.shrinkage) + Number(r.voided);
              return (
                <div key={r.id} style={{ display: "flex", gap: 12, fontSize: 12.5, color: "var(--text-body)", padding: "6px 0", borderTop: "1px solid var(--border-light)", fontVariantNumeric: "tabular-nums", flexWrap: "wrap" }}>
                  <span style={{ minWidth: 96 }}>{day(r.created_at)}</span>
                  <span style={{ minWidth: 120, color: "var(--text-secondary)" }}>{r.uploaded_by}</span>
                  <span>damaged {usd(Number(r.damaged))} · shrinkage {usd(Number(r.shrinkage))}</span>
                  <b style={{ marginLeft: "auto" }}>{usd(t)}</b>
                  {r.screenshot_url && <a href={r.screenshot_url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)" }}>screenshot</a>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// ── expenses + budget ───────────────────────────────────────────────────────────
// ── what everyone else sees ─────────────────────────────────────────────────────
function BudgetOnly({ d }) {
  var b = d.budget || {};
  var spent = d.spent || 0, budget = b.budget;
  var left = budget != null ? budget - spent : null;
  var pct = budget ? Math.min(100, spent / budget * 100) : 0;
  var over = budget != null && spent > budget;
  var [drawn, setDrawn] = useState(false);
  useEffect(function () { var t = setTimeout(function () { setDrawn(true); }, 80); return function () { clearTimeout(t); }; }, []);
  var color = over ? "var(--red)" : pct >= 80 ? "var(--orange)" : "var(--green)";
  if (!d.store) return <div style={card}><div style={h3}>Store budget</div><div style={sub}>Your login is not linked to a store.</div></div>;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <style dangerouslySetInnerHTML={{ __html: "@keyframes st-rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}} .st-in{animation:st-rise .4s both} .st-meter{transition:width .8s cubic-bezier(.2,.8,.2,1)} @media (prefers-reduced-motion: reduce){.st-in{animation:none}.st-meter{transition:none}}" }} />
      <section className="st-in" style={card}>
        <div style={{ color: "var(--text-secondary)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700 }}>{sName(d.store)} · {monthName(d.period)}</div>
        <h2 style={{ margin: "4px 0 14px", color: "var(--text-primary)", fontSize: 22, fontWeight: 800 }}>Store supplies budget</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          {[["Budget", budget], ["Spent", spent], [over ? "Over by" : "Left", left == null ? null : Math.abs(left)]].map(function (t, i) {
            return (
              <div key={t[0]} style={{ background: "var(--bg-card-inner)", borderRadius: 12, padding: "12px 14px" }}>
                <div style={lbl}>{t[0]}</div>
                <div style={{ color: i === 2 ? color : "var(--text-primary)", fontSize: 24, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{usd(t[1])}</div>
              </div>
            );
          })}
        </div>
        <div role="meter" aria-valuemin={0} aria-valuemax={budget || 0} aria-valuenow={spent} aria-label="Spent against budget" style={{ height: 10, borderRadius: 10, background: "var(--bg-card-inner)", marginTop: 14, overflow: "hidden" }}>
          <div className="st-meter" style={{ height: "100%", width: drawn ? pct + "%" : "0%", background: color, borderRadius: 10 }} />
        </div>
        <div style={Object.assign({}, sub, { marginTop: 10 })}>{budget == null ? (b.why || "No budget set yet.") : "Need something that would go over? Ask a manager — it has to be approved before it's bought."}</div>
      </section>
    </div>
  );
}

var CAT_COLOR = { cleaning: "var(--cyan)", repair_tools: "var(--purple)", repair_equipment: "var(--blue, #3B82F6)", soldering: "var(--orange)", office: "var(--green)", misc: "var(--text-secondary)" };
function catLabel(d, k) { var c = (d.categories || []).find(function (x) { return x.key === k; }); return c ? c.label : null; }

function Expenses({ auth, d, reload }) {
  var b = d.budget || {};
  var spent = d.spent || 0;
  var budget = b.budget;
  var pct = budget ? Math.min(100, spent / budget * 100) : 0;
  var over = budget != null && spent > budget;
  var left = budget != null ? budget - spent : null;
  var can = d.can_work_store;
  var [adding, setAdding] = useState(false);
  var [form, setForm] = useState(null);
  var [receipt, setReceipt] = useState(null);
  var [reading, setReading] = useState(false);
  var [busy, setBusy] = useState(false);
  var [msg, setMsg] = useState(null);
  var [drawn, setDrawn] = useState(false);
  useEffect(function () { var t = setTimeout(function () { setDrawn(true); }, 80); return function () { clearTimeout(t); }; }, []);
  var today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" });

  function start() { setForm({ spent_on: today, vendor: "", what: "", amount: "", category: "" }); setReceipt(null); setMsg(null); setAdding(true); }
  async function chooseReceipt(file) {
    if (!file) return;
    var r = await toB64(file);
    setReceipt(r); setReading(true); setMsg(null);
    try {
      var j = await call(auth, "/api/dialpad/store-ops", { action: "read_receipt", image: r });
      var f = j.fields || {};
      setForm(Object.assign({}, form, { vendor: f.vendor || form.vendor, what: f.what || form.what, amount: f.amount != null ? String(f.amount) : form.amount, spent_on: f.spent_on && f.spent_on <= today ? f.spent_on : form.spent_on, category: f.category || form.category }));
      if (j.notes) setMsg({ text: "Read from the receipt — check it. " + j.notes });
    } catch (e) { setMsg({ bad: true, text: e.message }); }
    setReading(false);
  }
  var amt = form ? Number(String(form.amount).replace(/[$,\s]/g, "")) || 0 : 0;
  var wouldNeed = budget == null || spent + amt > budget + 0.005;
  async function save() {
    setBusy(true); setMsg(null);
    try {
      var j = await call(auth, "/api/dialpad/store-ops", { action: "add_expense", store: d.store, expense: form, receipt: receipt });
      if (j.not_configured) throw new Error("Run " + j.migration + " in Supabase first.");
      setMsg({ text: j.requested ? "Sent for approval. Don't buy it yet — the Area Manager or the Advanced Repair Manager will reply first." : "Logged." });
      setAdding(false); setForm(null); setReceipt(null); reload();
    } catch (e) { setMsg({ bad: true, text: e.message }); }
    setBusy(false);
  }
  async function remove(id) {
    if (!window.confirm("Remove this expense?")) return;
    try { await call(auth, "/api/dialpad/store-ops", { action: "delete_expense", id: id }); reload(); }
    catch (e) { setMsg({ bad: true, text: e.message }); }
  }

  var meterColor = over ? "var(--red)" : pct >= 80 ? "var(--orange)" : "var(--green)";
  return (
    <section className="st-in" style={Object.assign({}, card, { animationDelay: "120ms" })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <div style={h3}>Store expenses · {monthName(d.period)}</div>
          <div style={sub}>Supplies and tools. The budget is the most the store spends in a month without the Area Manager or the Advanced Repair Manager approving it — it is not a target. Anything over it is asked for before it's bought.</div>
        </div>
        {can && !adding && <button onClick={start} style={btnP}>＋ Log an expense</button>}
      </div>

      <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ color: "var(--text-primary)", fontSize: 26, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{usd(spent)}</span>
            <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>{budget != null ? "of " + usd(budget) + " budget" : "spent — no budget yet"}</span>
          </div>
          <div role="meter" aria-valuemin={0} aria-valuemax={budget || 0} aria-valuenow={spent} aria-label="Spent against budget" style={{ height: 10, borderRadius: 10, background: "var(--bg-card-inner)", marginTop: 8, overflow: "hidden" }}>
            <div className="st-meter" style={{ height: "100%", width: drawn ? pct + "%" : "0%", background: meterColor, borderRadius: 10 }} />
          </div>
          <div style={{ marginTop: 6, fontSize: 12.5, color: over ? "var(--red)" : "var(--text-secondary)", fontWeight: over ? 700 : 400 }}>
            {budget == null ? b.why || "No budget set." : over ? usd(-left).replace("−", "") + " over budget" : usd(left) + " left this month"}
          </div>
        </div>
        {d.tiers && <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.6 }}>
          {b.net_profit != null ? <>Set by the {monthName(b.basis_period)} P&amp;L: net profit <b style={{ color: b.net_profit < 0 ? "var(--red)" : "var(--text-primary)" }}>{usd(b.net_profit)}</b> → <b style={{ color: "var(--text-primary)" }}>{usd(b.budget)}</b>{b.fallback ? <span style={{ display: "block", color: "var(--orange)" }}>{monthName(b.expected_period)}'s P&amp;L isn't entered yet, so the latest one is used.</span> : null}</> : null}
          <div style={{ marginTop: 4 }}>
            {(d.tiers || []).map(function (t) { var on = b.budget === t.budget && b.net_profit != null; return <div key={t.budget} style={{ color: on ? "var(--text-primary)" : "var(--text-muted)", fontWeight: on ? 800 : 400 }}>{on ? "› " : ""}{t.label}: {usd(t.budget)}</div>; })}
          </div>
        </div>}
      </div>

      {adding && form && (
        <div style={{ marginTop: 16, padding: 16, borderRadius: 14, border: "1px solid " + tint("var(--purple)", 35), background: "var(--bg-card-inner)" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
            <label style={Object.assign({}, btnS, { display: "inline-block", color: "var(--cyan)", fontWeight: 700 })}>
              {receipt ? "Receipt attached ✓ — replace" : "Attach a receipt (fills the boxes)"}
              <input type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={function (e) { chooseReceipt(e.target.files && e.target.files[0]); }} />
            </label>
            {reading && <span style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>Reading the receipt…</span>}
            {!receipt && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>or type it in</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label><span style={lbl}>What was bought</span><input style={inp} value={form.what} onChange={function (e) { setForm(Object.assign({}, form, { what: e.target.value })); }} placeholder="e.g. Isopropyl alcohol, paper towels" /></label>
            <label><span style={lbl}>Where</span><input style={inp} value={form.vendor} onChange={function (e) { setForm(Object.assign({}, form, { vendor: e.target.value })); }} placeholder="e.g. Walmart, Amazon" /></label>
            <label><span style={lbl}>Amount (with tax)</span><input style={inp} inputMode="decimal" value={form.amount} onChange={function (e) { setForm(Object.assign({}, form, { amount: e.target.value })); }} placeholder="$" /></label>
            <label><span style={lbl}>Date</span><input style={inp} type="date" max={today} value={form.spent_on} onChange={function (e) { setForm(Object.assign({}, form, { spent_on: e.target.value })); }} /></label>
          </div>
          <div style={{ marginTop: 12 }}>
            <span style={lbl}>Category{receipt && form.category ? " · picked from the receipt" : ""}</span>
            <div role="radiogroup" aria-label="Category" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(d.categories || []).map(function (c) {
                var on = form.category === c.key, col = CAT_COLOR[c.key] || "var(--cyan)";
                return <button key={c.key} type="button" role="radio" aria-checked={on} title={c.hint || ""} onClick={function () { setForm(Object.assign({}, form, { category: c.key })); }}
                  style={{ padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontSize: 12, fontWeight: 700, border: "1px solid " + (on ? col : "var(--border)"), background: on ? tint(col, 16) : "transparent", color: on ? col : "var(--text-secondary)", transition: "all .15s" }}>{on ? "✓ " : ""}{c.label}</button>;
              })}
            </div>
          </div>
          {amt > 0 && wouldNeed && <div role="alert" style={{ marginTop: 10, padding: "10px 12px", borderRadius: 10, background: tint("var(--orange)", 14), border: "1px solid " + tint("var(--orange)", 40), color: "var(--text-body)", fontSize: 12.5 }}><b style={{ color: "var(--orange)" }}>Over budget — don't buy it yet.</b> This takes the store {budget != null ? "to " + usd(spent + amt) + " of its " + usd(budget) + " budget" : "past a budget that isn't set yet"}. It goes to the Area Manager and the Advanced Repair Manager, who will message you before approving.</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={save} disabled={busy || reading || !form.category} title={!form.category ? "Pick a category" : ""} style={Object.assign({}, btnP, { opacity: busy || !form.category ? 0.6 : 1, background: wouldNeed && amt > 0 ? "var(--orange)" : "var(--purple)" })}>{busy ? "Saving…" : wouldNeed && amt > 0 ? "Ask for approval" : "Log it"}</button>
            <button onClick={function () { setAdding(false); setForm(null); setReceipt(null); }} style={btnS}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <div role={msg.bad ? "alert" : "status"} style={{ marginTop: 10, fontSize: 12.5, color: msg.bad ? "var(--red)" : "var(--green)" }}>{msg.text}</div>}

      <div style={{ marginTop: 16 }}>
        {(d.expenses || []).length ? (d.expenses || []).map(function (x) {
          var isReq = x.kind === "request";
          var st = isReq && x.decision === "approved" ? { c: "var(--green)", t: "Approved — not bought yet" } : x.decision === "approved" ? { c: "var(--green)", t: "Approved" } : x.decision === "declined" ? { c: "var(--red)", t: "Declined" } : x.needs_approval ? { c: "var(--orange)", t: "Waiting — don't buy yet" } : { c: "var(--text-secondary)", t: "Within budget" };
          var cl = catLabel(d, x.category);
          return (
            <div key={x.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "9px 0", borderTop: "1px solid var(--border-light)", fontSize: 13, flexWrap: "wrap" }}>
              <span style={{ minWidth: 92, color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{day(x.spent_on)}</span>
              <span style={{ flex: 1, minWidth: 160, color: "var(--text-body)" }}><b style={{ color: "var(--text-primary)" }}>{x.what}</b>{x.vendor ? " · " + x.vendor : ""}<span style={{ color: "var(--text-muted)" }}> · {x.entered_by}</span>{cl && <span style={{ marginLeft: 6, padding: "1px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, color: CAT_COLOR[x.category], background: tint(CAT_COLOR[x.category] || "var(--cyan)", 12) }}>{cl}</span>}{x.decision_note ? <span style={{ display: "block", color: "var(--text-secondary)", fontSize: 12 }}>“{x.decision_note}” — {x.decided_by}</span> : null}</span>
              <span style={{ padding: "2px 9px", borderRadius: 999, background: tint(st.c, 14), color: st.c, fontWeight: 700, fontSize: 11.5 }}>{st.t}</span>
              <b style={{ minWidth: 70, textAlign: "right", fontVariantNumeric: "tabular-nums", textDecoration: x.decision === "declined" ? "line-through" : "none" }}>{usd(Number(x.amount))}</b>
              {x.receipt_url ? <a href={x.receipt_url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", fontSize: 12 }}>receipt</a> : isReq ? null : <span style={{ color: "var(--text-muted)", fontSize: 12 }}>no receipt</span>}
              {isReq && x.decision === "approved" && <Bought auth={auth} x={x} reload={reload} />}
              {!x.decision && (x.entered_email === (auth.user && auth.user.email) || auth.role === "admin") && <button onClick={function () { remove(x.id); }} aria-label="Remove expense" style={{ border: "none", background: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14 }}>✕</button>}
            </div>
          );
        }) : <div style={{ color: "var(--text-secondary)", fontSize: 12.5, borderTop: "1px solid var(--border-light)", paddingTop: 10 }}>Nothing logged for {monthName(d.period)} yet.</div>}
      </div>
    </section>
  );
}

// An approved request, once bought: what it cost and the receipt.
function Bought({ auth, x, reload }) {
  var [open, setOpen] = useState(false);
  var [amount, setAmount] = useState(String(x.amount));
  var [receipt, setReceipt] = useState(null);
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  async function go() {
    setBusy(true); setErr(null);
    try { await call(auth, "/api/dialpad/store-ops", { action: "attach_receipt", id: x.id, amount: amount, receipt: receipt }); setOpen(false); reload(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  if (!open) return <button onClick={function () { setOpen(true); }} style={Object.assign({}, btnS, { padding: "5px 10px", fontSize: 12, color: "var(--green)" })}>Mark bought</button>;
  return (
    <span style={{ display: "flex", gap: 6, alignItems: "center", flexBasis: "100%", justifyContent: "flex-end", flexWrap: "wrap" }}>
      <input aria-label="What it cost" inputMode="decimal" value={amount} onChange={function (e) { setAmount(e.target.value); }} style={Object.assign({}, inp, { width: 110 })} />
      <label style={Object.assign({}, btnS, { padding: "6px 10px", fontSize: 12, color: "var(--cyan)" })}>{receipt ? "Receipt ✓" : "Attach receipt"}<input type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={async function (e) { var f = e.target.files && e.target.files[0]; if (f) setReceipt(await toB64(f)); }} /></label>
      <button onClick={go} disabled={busy} style={Object.assign({}, btnP, { padding: "6px 12px", fontSize: 12 })}>{busy ? "Saving…" : "Save"}</button>
      <button onClick={function () { setOpen(false); }} style={Object.assign({}, btnS, { padding: "6px 10px", fontSize: 12 })}>Cancel</button>
      {err && <span role="alert" style={{ color: "var(--red)", fontSize: 12, flexBasis: "100%", textAlign: "right" }}>{err}</span>}
    </span>
  );
}

// ── approvals (Area Manager / Advanced Repair Manager) ───────────────────────────
function Approvals({ auth, rows, reload }) {
  var [note, setNote] = useState({});
  var [err, setErr] = useState(null);
  async function decide(id, decision) {
    setErr(null);
    try { await call(auth, "/api/dialpad/store-ops", { action: "decide_expense", id: id, decision: decision, note: note[id] || "" }); reload(); }
    catch (e) { setErr(e.message); }
  }
  return (
    <section className="st-in" style={Object.assign({}, card, { border: "1px solid " + tint("var(--orange)", 45) })}>
      <div style={h3}>Waiting for your approval · {rows.length}</div>
      <div style={sub}>These would take a store past its monthly budget and have not been bought. Message the person first, then approve or decline here.</div>
      {rows.map(function (x) {
        return (
          <div key={x.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 0", borderTop: "1px solid var(--border-light)", marginTop: 8 }}>
            <span style={{ color: sColor(x.store), fontWeight: 800, minWidth: 92 }}>{sName(x.store)}</span>
            <span style={{ flex: 1, minWidth: 180, fontSize: 13 }}><b>{x.what}</b>{x.vendor ? " · " + x.vendor : ""} <span style={{ color: "var(--text-muted)" }}>· {x.entered_by} · {day(x.spent_on)}</span>
              <span style={{ display: "block", fontSize: 12, marginTop: 2 }}>
                {"Message " + String(x.entered_by || "them").split(" ")[0] + ": "}
                {x.contact && x.contact.phone ? <a href={"sms:" + x.contact.phone} style={{ color: "var(--cyan)", fontWeight: 700 }}>{x.contact.phone}</a> : null}
                {x.contact && x.contact.phone && x.contact.work_email ? " · " : null}
                {x.contact && x.contact.work_email ? <a href={"mailto:" + x.contact.work_email + "?subject=" + encodeURIComponent("Store expense: " + x.what)} style={{ color: "var(--cyan)", fontWeight: 700 }}>{x.contact.work_email}</a> : null}
                {!(x.contact && (x.contact.phone || x.contact.work_email)) ? <span style={{ color: "var(--text-muted)" }}>no phone or work email on file</span> : null}
              </span>
            </span>
            <b style={{ fontVariantNumeric: "tabular-nums" }}>{usd(Number(x.amount))}</b>
            {x.receipt_url && <a href={x.receipt_url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", fontSize: 12 }}>receipt</a>}
            <input aria-label="Note" value={note[x.id] || ""} onChange={function (e) { var o = Object.assign({}, note); o[x.id] = e.target.value; setNote(o); }} placeholder="Note (required to decline)" style={Object.assign({}, inp, { width: 200 })} />
            <button onClick={function () { decide(x.id, "approved"); }} style={Object.assign({}, btnP, { background: "var(--green)", padding: "7px 12px" })}>Approve</button>
            <button onClick={function () { decide(x.id, "declined"); }} style={Object.assign({}, btnS, { color: "var(--red)", padding: "7px 12px" })}>Decline</button>
          </div>
        );
      })}
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 12.5, marginTop: 6 }}>{err}</div>}
    </section>
  );
}
