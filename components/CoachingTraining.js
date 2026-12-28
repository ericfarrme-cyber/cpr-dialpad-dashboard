'use client';
// Coaching & Training (Matt, 2026-12-10). Two sub-tabs:
//   Coaching  -- the hub for everything entered by hand: disciplinary marks (the
//                same records the Full Breakdown shows), notes, lateness, and PDFs.
//                The data-driven coaching signals that used to be this whole tab
//                sit underneath, unchanged.
//   Training  -- technician levels 1-5, sign-offs, board-level start and
//                "board-level repair capable", plan and notes.
//   Announcements -- Matt's announcements and policy changes, pasted from Slack as
//                a paper trail (Matt, 2026-12-22). Admins write; the ARM reads.
// Admins and the Advanced Repair Manager only; the route enforces it.
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import { STORES } from "@/lib/constants";
import CoachingTab from "@/components/CoachingTab";

function sName(k) { return k && STORES[k] ? STORES[k].name.replace("CPR ", "") : "—"; }
function sColor(k) { return STORES[k] ? STORES[k].color : "var(--text-muted)"; }
function tint(c, p) { return "color-mix(in srgb, " + c + " " + (p || 14) + "%, transparent)"; }
function fmt(ymd) { return ymd ? new Date(String(ymd).slice(0, 10) + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"; }
function initials(n) { return String(n || "?").split(/\s+/).map(function (x) { return x[0]; }).slice(0, 2).join("").toUpperCase(); }
function todayStr() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function toB64(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () { var s = String(fr.result); res({ data: s.slice(s.indexOf(",") + 1), media_type: file.type || "application/pdf", name: file.name }); };
    fr.onerror = function () { rej(new Error("Could not read the file.")); };
    fr.readAsDataURL(file);
  });
}
var MARK = { coaching: { label: "Coaching", color: "var(--cyan)" }, verbal: { label: "Verbal warning", color: "var(--yellow, #EAB308)" }, written: { label: "Written warning", color: "var(--orange)" }, final: { label: "Final warning", color: "var(--red)" } };
var NOTE = { note: { label: "Note", color: "var(--text-secondary)", icon: "📝" }, lateness: { label: "Lateness", color: "var(--orange)", icon: "⏰" }, praise: { label: "Praise", color: "var(--green)", icon: "🌟" } };
var LEVEL_COLOR = { 1: "var(--text-secondary)", 2: "var(--cyan)", 3: "var(--purple)", 4: "var(--orange)", 5: "var(--pink)" };

var card = { background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-light)", padding: 18 };
var lbl = { display: "block", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 5 };
var inp = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit" };
var btnP = { padding: "9px 16px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" };
var btnS = { padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer" };
var CSS = "@keyframes ct-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.ct-in{animation:ct-rise .4s cubic-bezier(.2,.8,.2,1) both}" +
  ".ct-row{transition:background .15s, border-color .15s}.ct-row:hover{background:var(--bg-card-inner)}" +
  ".ct-step{transition:transform .2s, box-shadow .2s}.ct-step:hover{transform:translateY(-2px)}" +
  "@media (prefers-reduced-motion: reduce){.ct-in{animation:none}.ct-step{transition:none}.ct-step:hover{transform:none}}";

export default function CoachingTraining() {
  var auth = useAuth();
  var [tab, setTab] = useState("coaching");
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var [sel, setSel] = useState(null);
  var load = useCallback(async function () {
    setLoading(true); setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/coaching?action=hub");
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setD(j);
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }, [auth]);
  useEffect(function () { load(); }, [load]);
  async function post(body) {
    var r = await auth.authFetch("/api/dialpad/coaching", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
    return j;
  }

  var person = d && sel ? d.people.find(function (p) { return p.name === sel; }) : null;
  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="ct-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 14, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <div style={{ color: "var(--text-secondary)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700 }}>Area Manager · Advanced Repair Manager · Admin</div>
          <h2 style={{ margin: "4px 0 2px", color: "var(--text-primary)", fontSize: 22, fontWeight: 800 }}>Coaching &amp; Training</h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>{tab === "coaching" ? "Everything recorded by hand about a person. Marks added here show on the Full Breakdown straight away." : tab === "training" ? "Technician levels, who signed each move off, and who can take board-level work." : "What was announced to staff, and when. A record only — nothing here is posted anywhere."}</div>
        </div>
        <div role="tablist" aria-label="Coaching, Training or Announcements" style={{ display: "flex", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 999, padding: 3 }}>
          {[["coaching", "🎯 Coaching"], ["training", "🎓 Training"], ["announcements", "📣 Announcements"]].map(function (t) {
            var on = tab === t[0];
            return <button key={t[0]} role="tab" aria-selected={on} onClick={function () { setTab(t[0]); }} style={{ padding: "8px 18px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 800, background: on ? "var(--purple)" : "transparent", color: on ? "#fff" : "var(--text-secondary)", transition: "background .2s, color .2s" }}>{t[1]}</button>;
          })}
        </div>
      </div>

      {err && !d && <div role="alert" style={Object.assign({}, card, { color: "var(--red)" })}>Could not load: {err} <button onClick={load} style={btnS}>Retry</button></div>}
      {loading && !d && <div style={Object.assign({}, card, { color: "var(--text-secondary)" })}>Loading…</div>}
      {d && d.not_configured && <div role="status" style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 12, background: tint("var(--orange)", 10), border: "1px solid " + tint("var(--orange)", 35), color: "var(--text-body)", fontSize: 13 }}>Notes, documents and training levels switch on when <b>{d.not_configured}</b> is run in Supabase. Disciplinary marks already work.</div>}

      {d && tab === "coaching" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 290px) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
            <People d={d} sel={sel} onSel={setSel} />
            {person ? <Hub key={person.name} p={person} d={d} post={post} reload={load} /> : <div className="ct-in" style={Object.assign({}, card, { color: "var(--text-secondary)", textAlign: "center", padding: 40 })}>Pick a person to see and add to their record.</div>}
          </div>
          <details style={{ marginTop: 22 }}>
            <summary style={{ cursor: "pointer", color: "var(--text-primary)", fontWeight: 800, fontSize: 15, padding: "8px 0" }}>Signals from the data <span style={{ color: "var(--text-secondary)", fontWeight: 500, fontSize: 12.5 }}>— who needs a word, who to recognise today (the old Coaching tab)</span></summary>
            <div style={{ marginTop: 10 }}><CoachingTab /></div>
          </details>
        </>
      )}
      {d && tab === "training" && <Training d={d} post={post} reload={load} />}
      {d && tab === "announcements" && <Announcements d={d} post={post} reload={load} />}
    </div>
  );
}

function highestMark(marks, today) {
  var cut = new Date(today + "T12:00:00"); cut.setFullYear(cut.getFullYear() - 1);
  var c = cut.toISOString().slice(0, 10);
  var order = ["coaching", "verbal", "written", "final"], hi = -1;
  (marks || []).forEach(function (m) { if (m.mark_date >= c) hi = Math.max(hi, order.indexOf(m.level)); });
  return hi;
}

function People({ d, sel, onSel }) {
  return (
    <div className="ct-in" style={Object.assign({}, card, { padding: 8 })}>
      {d.people.map(function (p, i) {
        var on = sel === p.name;
        var hi = highestMark(p.marks, d.today);
        var late = p.lateness && !p.lateness.not_tracked ? p.lateness.late + p.lateness.no_punch : null;
        return (
          <button key={p.name} className="ct-row" onClick={function () { onSel(p.name); }} aria-pressed={on}
            style={{ animationDelay: i * 30 + "ms", display: "flex", width: "100%", gap: 10, alignItems: "center", padding: "9px 10px", borderRadius: 11, border: "1px solid " + (on ? tint("var(--purple)", 50) : "transparent"), background: on ? tint("var(--purple)", 10) : "transparent", cursor: "pointer", textAlign: "left" }}>
            <span style={{ width: 34, height: 34, borderRadius: 34, flex: "none", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 12, color: sColor(p.store), background: tint(sColor(p.store), 16) }}>{initials(p.name)}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", color: "var(--text-primary)", fontWeight: 700, fontSize: 13.5 }}>{p.name}</span>
              <span style={{ display: "block", color: "var(--text-secondary)", fontSize: 11.5 }}>{sName(p.store)}{p.training && p.training.level ? " · L" + p.training.level : ""}</span>
            </span>
            {hi >= 0 && <span title={"Highest in 12 months: " + MARK[["coaching", "verbal", "written", "final"][hi]].label} style={{ width: 9, height: 9, borderRadius: 9, background: MARK[["coaching", "verbal", "written", "final"][hi]].color }} />}
            {late ? <span title={late + " late or missed clock-ins in " + d.late_days + " days"} style={{ fontSize: 11, fontWeight: 800, color: "var(--orange)" }}>⏰{late}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function Hub({ p, d, post, reload }) {
  var [kind, setKind] = useState("mark");
  var [form, setForm] = useState({ date: todayStr(), level: "coaching", reason: "", body: "" });
  var [busy, setBusy] = useState(false);
  var [msg, setMsg] = useState(null);
  var hi = highestMark(p.marks, d.today);
  var order = ["coaching", "verbal", "written", "final"];

  async function save() {
    setBusy(true); setMsg(null);
    try {
      if (kind === "mark") await post({ action: "add_mark", name: p.name, mark: { mark_date: form.date, level: form.level, reason: form.reason, note: form.body } });
      else await post({ action: "add_note", name: p.name, note: { note_date: form.date, kind: kind, body: form.body } });
      setForm({ date: todayStr(), level: "coaching", reason: "", body: "" });
      setMsg({ text: kind === "mark" ? "Mark recorded. It is on the Full Breakdown now." : "Saved." });
      reload();
    } catch (e) { setMsg({ bad: true, text: e.message }); }
    setBusy(false);
  }
  async function remove(action, id, what) {
    if (!window.confirm("Remove this " + what + "? This can't be undone.")) return;
    try { await post({ action: action, id: id }); reload(); } catch (e) { setMsg({ bad: true, text: e.message }); }
  }

  var timeline = [].concat(
    p.marks.map(function (m) { return { t: "mark", date: m.mark_date, id: m.id, x: m }; }),
    p.notes.map(function (n) { return { t: "note", date: n.note_date, id: n.id, x: n }; }),
    p.docs.filter(function (x) { return !x.mark_id; }).map(function (x) { return { t: "doc", date: String(x.uploaded_at).slice(0, 10), id: x.id, x: x }; })
  ).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id; });

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <section className="ct-in" style={card}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ width: 52, height: 52, borderRadius: 52, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 18, color: sColor(p.store), background: tint(sColor(p.store), 16) }}>{initials(p.name)}</span>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 19 }}>{p.name}</div>
            <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}><span style={{ color: sColor(p.store), fontWeight: 700 }}>{sName(p.store)}</span>{p.position ? " · " + p.position : ""}{p.training && p.training.level ? " · Level " + p.training.level + " " + p.training.title : ""}</div>
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <span style={lbl}>Progressive discipline · last 12 months</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
            {order.map(function (k, i) {
              var lit = i <= hi, c = MARK[k].color;
              return <div key={k} style={{ padding: "8px 6px", borderRadius: 10, textAlign: "center", fontSize: 11.5, fontWeight: 800, color: lit ? c : "var(--text-muted)", background: lit ? tint(c, 16) : "var(--bg-card-inner)", border: "1px solid " + (i === hi ? c : "transparent"), transition: "all .3s" }}>{MARK[k].label}</div>;
            })}
          </div>
        </div>
      </section>

      <section className="ct-in" style={Object.assign({}, card, { animationDelay: "60ms" })}>
        <span style={lbl}>Add to the record</span>
        <div role="radiogroup" aria-label="What to add" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {[["mark", "Disciplinary mark", "var(--red)"], ["note", "Note", "var(--text-primary)"], ["lateness", "Lateness", "var(--orange)"], ["praise", "Praise", "var(--green)"]].map(function (o) {
            var on = kind === o[0];
            return <button key={o[0]} role="radio" aria-checked={on} onClick={function () { setKind(o[0]); }} style={{ padding: "6px 13px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, border: "1px solid " + (on ? o[2] : "var(--border)"), background: on ? tint(o[2], 13) : "transparent", color: on ? o[2] : "var(--text-secondary)" }}>{o[1]}</button>;
          })}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: kind === "mark" ? "150px 190px minmax(0, 1fr)" : "150px minmax(0, 1fr)", gap: 10 }}>
          <label><span style={lbl}>Date</span><input type="date" max={todayStr()} value={form.date} onChange={function (e) { setForm(Object.assign({}, form, { date: e.target.value })); }} style={inp} /></label>
          {kind === "mark" && <label><span style={lbl}>Level</span><select value={form.level} onChange={function (e) { setForm(Object.assign({}, form, { level: e.target.value })); }} style={inp}>{order.map(function (k) { return <option key={k} value={k}>{MARK[k].label}</option>; })}</select></label>}
          {kind === "mark" && <label><span style={lbl}>What it was for</span><input value={form.reason} onChange={function (e) { setForm(Object.assign({}, form, { reason: e.target.value })); }} placeholder="e.g. No notes on 6 tickets this week" style={inp} /></label>}
          {kind !== "mark" && <label><span style={lbl}>{NOTE[kind].label}</span><input value={form.body} onChange={function (e) { setForm(Object.assign({}, form, { body: e.target.value })); }} placeholder={kind === "lateness" ? "e.g. 25 min late, called ahead — car trouble" : kind === "praise" ? "e.g. Stayed late to finish a PS5 for a customer" : "What happened, what was agreed"} style={inp} /></label>}
        </div>
        {kind === "mark" && <label style={{ display: "block", marginTop: 10 }}><span style={lbl}>Details (optional)</span><textarea rows={2} value={form.body} onChange={function (e) { setForm(Object.assign({}, form, { body: e.target.value })); }} style={Object.assign({}, inp, { resize: "vertical" })} /></label>}
        <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={save} disabled={busy} style={Object.assign({}, btnP, { opacity: busy ? 0.6 : 1 })}>{busy ? "Saving…" : "Save"}</button>
          <DocUpload p={p} post={post} reload={reload} />
          {msg && <span role={msg.bad ? "alert" : "status"} style={{ fontSize: 12.5, color: msg.bad ? "var(--red)" : "var(--green)" }}>{msg.text}</span>}
        </div>
      </section>

      <Lateness p={p} d={d} />

      <section className="ct-in" style={Object.assign({}, card, { animationDelay: "160ms" })}>
        <span style={lbl}>Record · newest first</span>
        {!timeline.length && <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>Nothing recorded for {p.name.split(" ")[0]} yet.</div>}
        <div style={{ position: "relative", display: "grid", gap: 2 }}>
          {timeline.map(function (it, i) {
            var c, title, body, extra = null, removeBtn = null;
            if (it.t === "mark") {
              c = MARK[it.x.level].color; title = MARK[it.x.level].label + " · " + it.x.reason; body = it.x.note;
              var attached = p.docs.filter(function (x) { return x.mark_id === it.x.id; });
              extra = attached.map(function (x) { return <a key={x.id} href={x.url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", fontSize: 12, marginRight: 10 }}>📎 {x.title}</a>; });
              if (d.me.is_admin) removeBtn = function () { remove("remove_mark", it.x.id, "mark"); };
            } else if (it.t === "note") {
              c = NOTE[it.x.kind].color; title = NOTE[it.x.kind].icon + " " + NOTE[it.x.kind].label; body = it.x.body;
              if (d.me.is_admin || it.x.recorded_by === d.me.name) removeBtn = function () { remove("remove_note", it.x.id, "note"); };
            } else {
              c = "var(--cyan)"; title = "📎 " + it.x.title; body = null;
              extra = <a href={it.x.url} target="_blank" rel="noreferrer" style={{ color: "var(--cyan)", fontSize: 12 }}>Open</a>;
              if (d.me.is_admin) removeBtn = function () { remove("remove_doc", it.x.id, "document"); };
            }
            return (
              <div key={it.t + it.id} className="ct-in" style={{ animationDelay: Math.min(i, 12) * 35 + "ms", display: "grid", gridTemplateColumns: "92px 14px minmax(0, 1fr) auto", gap: 10, alignItems: "start", padding: "9px 0", borderTop: i ? "1px solid var(--border-light)" : "none" }}>
                <span style={{ color: "var(--text-secondary)", fontSize: 12, fontVariantNumeric: "tabular-nums", paddingTop: 1 }}>{fmt(it.date)}</span>
                <span style={{ width: 10, height: 10, borderRadius: 10, background: c, marginTop: 4 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: "var(--text-primary)", fontWeight: 700, fontSize: 13 }}>{title}</div>
                  {body && <div style={{ color: "var(--text-body)", fontSize: 12.5, marginTop: 2, whiteSpace: "pre-wrap" }}>{body}</div>}
                  <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 2 }}>{it.x.recorded_by || it.x.uploaded_by || ""}</div>
                  {extra && <div style={{ marginTop: 4 }}>{extra}</div>}
                </div>
                {removeBtn ? <button onClick={removeBtn} aria-label="Remove" style={{ border: "none", background: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13 }}>✕</button> : <span />}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function DocUpload({ p, post, reload }) {
  var [open, setOpen] = useState(false);
  var [title, setTitle] = useState("");
  var [type, setType] = useState("coaching_form");
  var [mark, setMark] = useState("");
  var [file, setFile] = useState(null);
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  async function go() {
    setBusy(true); setErr(null);
    try { await post({ action: "upload_doc", name: p.name, doc: { title: title, doc_type: type, mark_id: mark || null }, file: file }); setOpen(false); setTitle(""); setFile(null); setMark(""); reload(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  if (!open) return <button onClick={function () { setOpen(true); }} style={Object.assign({}, btnS, { color: "var(--cyan)", fontWeight: 700 })}>📎 Upload a PDF</button>;
  return (
    <div style={{ flexBasis: "100%", marginTop: 6, padding: 12, borderRadius: 12, background: "var(--bg-card-inner)", display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) 160px minmax(0, 1fr)", gap: 8, alignItems: "end" }}>
      <label><span style={lbl}>Title</span><input value={title} onChange={function (e) { setTitle(e.target.value); }} placeholder="e.g. Signed written warning" style={inp} /></label>
      <label><span style={lbl}>Type</span><select value={type} onChange={function (e) { setType(e.target.value); }} style={inp}><option value="coaching_form">Coaching form</option><option value="training">Training</option><option value="other">Other</option></select></label>
      <label><span style={lbl}>Belongs to (optional)</span><select value={mark} onChange={function (e) { setMark(e.target.value); }} style={inp}><option value="">— no mark —</option>{p.marks.map(function (m) { return <option key={m.id} value={m.id}>{fmt(m.mark_date)} · {MARK[m.level].label}</option>; })}</select></label>
      <label style={Object.assign({}, btnS, { textAlign: "center", color: "var(--cyan)" })}>{file ? "✓ " + file.name : "Choose a PDF or image"}<input type="file" accept="application/pdf,image/*" style={{ display: "none" }} onChange={async function (e) { var f = e.target.files && e.target.files[0]; if (f) { var b = await toB64(f); setFile(b); if (!title) setTitle(f.name.replace(/\.[a-z0-9]+$/i, "")); } }} /></label>
      <button onClick={go} disabled={busy || !file} style={Object.assign({}, btnP, { opacity: busy || !file ? 0.6 : 1 })}>{busy ? "Uploading…" : "Upload"}</button>
      <button onClick={function () { setOpen(false); }} style={btnS}>Cancel</button>
      {err && <div role="alert" style={{ gridColumn: "1 / -1", color: "var(--red)", fontSize: 12.5 }}>{err}</div>}
    </div>
  );
}

function Lateness({ p, d }) {
  var l = p.lateness;
  return (
    <section className="ct-in" style={Object.assign({}, card, { animationDelay: "110ms" })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <span style={lbl}>Clock-ins · last {d.late_days} days (more than {d.late_after_min} min late, from the punch)</span>
      </div>
      {d.late_error ? <div style={{ color: "var(--orange)", fontSize: 12.5 }}>WhenIWork could not be read, so lateness isn't shown — not "never late". ({d.late_error})</div>
        : l && l.not_tracked ? <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>Doesn't clock in (not tracked).</div>
        : (
          <>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginBottom: 8 }}>
              <Big n={l.late} label="late" color={l.late ? "var(--orange)" : "var(--green)"} />
              <Big n={l.no_punch} label="no clock-in" color={l.no_punch ? "var(--red)" : "var(--green)"} />
              <Big n={l.judged} label="shifts judged" color="var(--text-primary)" />
            </div>
            {l.incidents.slice(0, 8).map(function (x, i) {
              return <div key={i} style={{ display: "flex", gap: 10, fontSize: 12.5, padding: "5px 0", borderTop: "1px solid var(--border-light)", color: "var(--text-body)", fontVariantNumeric: "tabular-nums" }}>
                <span style={{ minWidth: 92, color: "var(--text-secondary)" }}>{fmt(x.date)}</span>
                <span style={{ color: sColor(x.store), minWidth: 80 }}>{sName(x.store)}</span>
                <span>{x.status === "no_punch" ? "No clock-in" : lateText(x)}</span>
              </div>;
            })}
            {l.incidents.length > 8 && <div style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 4 }}>Showing 8 of {l.incidents.length}. The Attendance tab has the rest.</div>}
          </>
        )}
    </section>
  );
}
// Under 10 minutes show seconds, as the Attendance tab does: "5 min" beside
// "more than 5 minutes" reads as a contradiction.
function lateText(x) {
  var sec = x.seconds_late;
  if (sec != null && sec < 600) return Math.floor(sec / 60) + "m " + String(sec % 60).padStart(2, "0") + "s late";
  return (x.minutes_late || 0) + " min late";
}
function Big({ n, label, color }) { return <div><div style={{ color: color, fontSize: 24, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{n}</div><div style={{ color: "var(--text-secondary)", fontSize: 11.5 }}>{label}</div></div>; }

// ── Training ─────────────────────────────────────────────────────────────────
function Training({ d, post, reload }) {
  var [open, setOpen] = useState(null);
  var counts = {}; d.people.forEach(function (p) { var l = p.training && p.training.level; if (l) counts[l] = (counts[l] || 0) + 1; });
  var unset = d.people.filter(function (p) { return !(p.training && p.training.level); }).length;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="ct-in" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 8 }}>
        {d.levels.map(function (l, i) {
          var c = LEVEL_COLOR[l.level];
          return (
            <div key={l.level} className="ct-step" style={{ animationDelay: i * 50 + "ms", position: "relative", padding: "12px 12px 10px", borderRadius: 14, background: "var(--bg-card)", border: "1px solid var(--border-light)", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0 0 auto 0", height: 3, background: c }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ color: c, fontWeight: 800, fontSize: 12 }}>LEVEL {l.level}</span>
                <span style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{counts[l.level] || 0}</span>
              </div>
              <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 13, marginTop: 2 }}>{l.title}</div>
              <div style={{ color: "var(--text-secondary)", fontSize: 11.5, marginTop: 2, lineHeight: 1.35 }}>{l.scope}</div>
            </div>
          );
        })}
      </div>
      {unset > 0 && <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>{unset} {unset === 1 ? "person has" : "people have"} no level set yet.</div>}

      <section className="ct-in" style={Object.assign({}, card, { padding: 6 })}>
        {d.people.map(function (p) {
          var t = p.training || {};
          var c = t.level ? LEVEL_COLOR[t.level] : "var(--text-muted)";
          var last = p.signoffs[0];
          var isOpen = open === p.name;
          return (
            <div key={p.name} style={{ borderTop: "1px solid var(--border-light)" }}>
              <button className="ct-row" onClick={function () { setOpen(isOpen ? null : p.name); }} aria-expanded={isOpen}
                style={{ display: "grid", gridTemplateColumns: "minmax(160px, 1.3fr) minmax(170px, 1.4fr) 120px minmax(150px, 1.2fr) 20px", gap: 10, alignItems: "center", width: "100%", padding: "11px 12px", border: "none", background: "transparent", cursor: "pointer", textAlign: "left", borderRadius: 10 }}>
                <span><span style={{ display: "block", color: "var(--text-primary)", fontWeight: 700, fontSize: 13.5 }}>{p.name}</span><span style={{ color: sColor(p.store), fontSize: 11.5, fontWeight: 700 }}>{sName(p.store)}</span></span>
                <span>{t.level ? <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 800, color: c, background: tint(c, 14) }}>L{t.level} · {t.title}</span> : <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Not set</span>}</span>
                <span style={{ fontSize: 12, color: t.board_capable ? "var(--orange)" : "var(--text-muted)", fontWeight: t.board_capable ? 800 : 400 }}>{t.board_capable ? "🔬 Board-level" : "—"}</span>
                <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{last ? "Signed off " + fmt(last.signed_on) + " · " + last.signed_by : "No sign-offs yet"}</span>
                <span style={{ color: "var(--text-muted)", transform: isOpen ? "rotate(90deg)" : "none", transition: "transform .2s" }}>›</span>
              </button>
              {isOpen && <TrainingEditor p={p} d={d} post={post} reload={reload} />}
            </div>
          );
        })}
      </section>
    </div>
  );
}

function TrainingEditor({ p, d, post, reload }) {
  var t = p.training || {};
  var [f, setF] = useState({ level: t.level || "", signed_by: "", signed_on: todayStr(), sign_note: "", board_training_started_on: t.board_training_started_on || "", board_capable: !!t.board_capable, plan: t.plan || "", notes: t.notes || "" });
  var [busy, setBusy] = useState(false);
  var [msg, setMsg] = useState(null);
  var changing = f.level !== "" && Number(f.level) !== (t.level || null);
  var target = f.level ? d.levels.find(function (l) { return l.level === Number(f.level); }) : null;
  var cur = t.level ? d.levels.find(function (l) { return l.level === t.level; }) : null;
  var lockedUntil = t.level === 1 && p.trainee_ends_on && p.trainee_ends_on > d.today ? p.trainee_ends_on : null;
  function set(k, v) { var o = Object.assign({}, f); o[k] = v; setF(o); }
  async function save() {
    setBusy(true); setMsg(null);
    try {
      var tr = { board_training_started_on: f.board_training_started_on || null, board_capable: f.board_capable, plan: f.plan, notes: f.notes };
      if (changing) Object.assign(tr, { level: Number(f.level), signed_by: f.signed_by, signed_on: f.signed_on, sign_note: f.sign_note });
      await post({ action: "set_training", name: p.name, training: tr });
      setMsg({ text: changing ? "Level updated — the directory shows it now." : "Saved." });
      reload();
    } catch (e) { setMsg({ bad: true, text: e.message }); }
    setBusy(false);
  }
  return (
    <div className="ct-in" style={{ padding: "4px 14px 16px", display: "grid", gap: 14 }}>
      <div>
        <span style={lbl}>Level</span>
        <div role="radiogroup" aria-label="Level" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
          {d.levels.map(function (l) {
            var on = Number(f.level) === l.level, c = LEVEL_COLOR[l.level];
            var blocked = lockedUntil && l.level >= 2;
            return <button key={l.level} role="radio" aria-checked={on} onClick={function () { set("level", l.level); }} title={blocked ? "Level 1 lasts until " + fmt(lockedUntil) : l.scope}
              style={{ padding: "9px 8px", borderRadius: 11, cursor: "pointer", textAlign: "left", border: "1px solid " + (on ? c : "var(--border)"), background: on ? tint(c, 15) : "transparent", opacity: blocked && !on ? 0.5 : 1, transition: "all .15s" }}>
              <span style={{ display: "block", color: c, fontSize: 11, fontWeight: 800 }}>L{l.level}{t.level === l.level ? " · now" : ""}</span>
              <span style={{ display: "block", color: "var(--text-primary)", fontSize: 12, fontWeight: 700 }}>{l.title}</span>
            </button>;
          })}
        </div>
        {lockedUntil && <div style={{ marginTop: 6, color: "var(--orange)", fontSize: 12.5 }}>Trainee period: the earliest move to Level 2 is {fmt(lockedUntil)} (3 months from the start date), even if the modules are done.</div>}
        {t.level === 1 && !p.start_date && <div style={{ marginTop: 6, color: "var(--text-secondary)", fontSize: 12.5 }}>No start date on file, so the 3-month trainee check can't run. Add it under Employment info.</div>}
      </div>

      {(cur || target) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          {[cur, changing ? target : null].filter(Boolean).map(function (l, i) {
            var full = d.levels.find(function (x) { return x.level === l.level; });
            return <div key={l.level} style={{ padding: 12, borderRadius: 12, background: "var(--bg-card-inner)" }}>
              <div style={{ color: LEVEL_COLOR[l.level], fontSize: 11, fontWeight: 800, letterSpacing: ".06em" }}>{i === 0 && !changing ? "CURRENT" : i === 0 ? "NOW" : "MOVING TO"} · LEVEL {l.level}</div>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "var(--text-body)", fontSize: 12.5, lineHeight: 1.5 }}>{(full.about || []).map(function (x) { return <li key={x}>{x}</li>; })}</ul>
              {full.move_up && <div style={{ marginTop: 6, color: "var(--text-secondary)", fontSize: 12.5 }}><b style={{ color: "var(--text-primary)" }}>To move up:</b> {full.move_up}</div>}
            </div>;
          })}
        </div>
      )}

      {changing && (
        <div style={{ padding: 12, borderRadius: 12, border: "1px solid " + tint("var(--purple)", 40), background: tint("var(--purple)", 6), display: "grid", gridTemplateColumns: "minmax(0, 1fr) 160px minmax(0, 1.4fr)", gap: 10 }}>
          <label><span style={lbl}>Signed off by</span><input list="ct-signers" value={f.signed_by} onChange={function (e) { set("signed_by", e.target.value); }} placeholder={t.level ? "Store lead, ARM or Area Manager" : "Defaults to you"} style={inp} />
            <datalist id="ct-signers">{d.people.map(function (x) { return <option key={x.name} value={x.name} />; })}</datalist></label>
          <label><span style={lbl}>Date</span><input type="date" max={todayStr()} value={f.signed_on} onChange={function (e) { set("signed_on", e.target.value); }} style={inp} /></label>
          <label><span style={lbl}>Note</span><input value={f.sign_note} onChange={function (e) { set("sign_note", e.target.value); }} placeholder="What they showed" style={inp} /></label>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "200px minmax(0, 1fr)", gap: 12, alignItems: "center" }}>
        <label><span style={lbl}>Board-level training started{Number(f.level) >= 4 ? " (required)" : ""}</span><input type="date" max={todayStr()} value={f.board_training_started_on} onChange={function (e) { set("board_training_started_on", e.target.value); }} style={inp} /></label>
        <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer", marginTop: 16 }}>
          <input type="checkbox" checked={f.board_capable} onChange={function (e) { set("board_capable", e.target.checked); }} style={{ width: 18, height: 18, accentColor: "var(--orange)" }} />
          <span style={{ color: "var(--text-primary)", fontWeight: 700, fontSize: 13.5 }}>🔬 Board-level repair capable <span style={{ color: "var(--text-secondary)", fontWeight: 400, fontSize: 12 }}>— shows on the Company Directory</span></span>
        </label>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label><span style={lbl}>Training plan</span><textarea rows={3} value={f.plan} onChange={function (e) { set("plan", e.target.value); }} placeholder="What they're working on next, and by when" style={Object.assign({}, inp, { resize: "vertical" })} /></label>
        <label><span style={lbl}>Training notes</span><textarea rows={3} value={f.notes} onChange={function (e) { set("notes", e.target.value); }} placeholder="Modules done, repairs observed, what to watch" style={Object.assign({}, inp, { resize: "vertical" })} /></label>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={save} disabled={busy} style={Object.assign({}, btnP, { opacity: busy ? 0.6 : 1 })}>{busy ? "Saving…" : changing ? "Save and record the sign-off" : "Save"}</button>
        {msg && <span role={msg.bad ? "alert" : "status"} style={{ fontSize: 12.5, color: msg.bad ? "var(--red)" : "var(--green)" }}>{msg.text}</span>}
      </div>
      {p.signoffs.length > 0 && (
        <div>
          <span style={lbl}>Sign-offs</span>
          {p.signoffs.map(function (s) {
            return <div key={s.id} style={{ display: "flex", gap: 10, fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--border-light)", color: "var(--text-body)", flexWrap: "wrap" }}>
              <span style={{ minWidth: 92, color: "var(--text-secondary)" }}>{fmt(s.signed_on)}</span>
              <b style={{ color: LEVEL_COLOR[s.to_level] }}>{s.from_level ? "L" + s.from_level + " → " : ""}L{s.to_level}</b>
              <span>signed off by {s.signed_by}</span>
              {s.note && <span style={{ color: "var(--text-secondary)" }}>· {s.note}</span>}
            </div>;
          })}
        </div>
      )}
    </div>
  );
}

// ─── Announcements (Matt, 2026-12-22) ─────────────────────────────────────────────
var AUD = { all: "All staff", fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis", managers: "Managers" };
function Announcements({ d, post, reload }) {
  var isAdmin = d.me && d.me.is_admin;
  var [open, setOpen] = useState(false);
  var [f, setF] = useState({ date: todayStr(), title: "", body: "", channel: "Slack", audience: "all" });
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var [q, setQ] = useState("");
  var list = d.announcements || [];
  var shown = useMemo(function () {
    var t = q.trim().toLowerCase();
    if (!t) return list;
    var ws = t.split(/\s+/);
    return list.filter(function (x) { var h = ((x.title || "") + " " + x.body + " " + (AUD[x.audience] || "")).toLowerCase(); return ws.every(function (w) { return h.indexOf(w) >= 0; }); });
  }, [list, q]);
  async function save() {
    setBusy(true); setErr(null);
    try {
      await post({ action: "add_announcement", announcement: { posted_on: f.date, title: f.title, body: f.body, channel: f.channel, audience: f.audience } });
      setF({ date: todayStr(), title: "", body: "", channel: "Slack", audience: "all" }); setOpen(false); reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  async function remove(x) {
    if (!window.confirm("Remove the " + fmt(x.posted_on) + " announcement from the log? This can't be undone.")) return;
    try { await post({ action: "remove_announcement", id: x.id }); reload(); } catch (e) { setErr(e.message); }
  }
  if (d.announcements_unavailable) return <div role="status" className="ct-in" style={Object.assign({}, card, { color: "var(--text-body)", fontSize: 13.5 })}>The announcements log switches on when <b>{d.announcements_unavailable}</b> is run in Supabase.</div>;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="ct-in" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input type="search" value={q} onChange={function (e) { setQ(e.target.value); }} placeholder={list.length ? "Search " + list.length + " announcement" + (list.length === 1 ? "" : "s") : "Search announcements"} aria-label="Search announcements" style={Object.assign({}, inp, { flex: "1 1 260px", width: "auto" })} />
        {isAdmin && !open && <button onClick={function () { setOpen(true); }} style={btnP}>＋ Record an announcement</button>}
      </div>
      {isAdmin && open && (
        <div className="ct-in" style={Object.assign({}, card, { display: "grid", gap: 10 })}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            <label><span style={lbl}>Date sent</span><input type="date" max={todayStr()} value={f.date} onChange={function (e) { setF(Object.assign({}, f, { date: e.target.value })); }} style={inp} /></label>
            <label><span style={lbl}>Title (optional)</span><input value={f.title} onChange={function (e) { setF(Object.assign({}, f, { title: e.target.value })); }} placeholder="e.g. New data transfer pricing" style={inp} /></label>
            <label><span style={lbl}>Sent to</span><select value={f.audience} onChange={function (e) { setF(Object.assign({}, f, { audience: e.target.value })); }} style={inp}>{(d.audiences || Object.keys(AUD)).map(function (k) { return <option key={k} value={k}>{AUD[k] || k}</option>; })}</select></label>
            <label><span style={lbl}>Channel</span><input value={f.channel} onChange={function (e) { setF(Object.assign({}, f, { channel: e.target.value })); }} style={inp} /></label>
          </div>
          <label><span style={lbl}>The announcement — paste it as sent</span><textarea rows={7} value={f.body} onChange={function (e) { setF(Object.assign({}, f, { body: e.target.value })); }} style={Object.assign({}, inp, { resize: "vertical", lineHeight: 1.5 })} /></label>
          {err && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busy || !f.body.trim()} onClick={save} style={Object.assign({}, btnP, { opacity: busy || !f.body.trim() ? .5 : 1 })}>{busy ? "Saving…" : "Save to the log"}</button>
            <button onClick={function () { setOpen(false); setErr(null); }} style={btnS}>Cancel</button>
          </div>
        </div>
      )}
      {!open && err && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
      {!list.length && <div className="ct-in" style={Object.assign({}, card, { color: "var(--text-secondary)", textAlign: "center", padding: 34 })}>{isAdmin ? "Nothing recorded yet. Paste the next announcement you send on Slack so there's a record of it." : "No announcements have been recorded yet."}</div>}
      {list.length > 0 && !shown.length && <div style={Object.assign({}, card, { color: "var(--text-secondary)", textAlign: "center" })}>Nothing matches “{q}”.</div>}
      {shown.length > 0 && (
        <div style={{ display: "grid", gap: 10 }}>
          {shown.map(function (x, i) {
            return (
              <article key={x.id} className="ct-in" style={Object.assign({}, card, { animationDelay: Math.min(i, 10) * 35 + "ms", display: "grid", gridTemplateColumns: "92px minmax(0, 1fr)", gap: 16, padding: "16px 18px" })}>
                <div style={{ borderRight: "1px solid var(--border-light)", paddingRight: 12 }}>
                  <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15, fontVariantNumeric: "tabular-nums" }}>{new Date(x.posted_on + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
                  <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>{new Date(x.posted_on + "T12:00:00").getFullYear()}</div>
                  <div style={{ marginTop: 8, display: "inline-block", padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: tint(x.audience === "all" ? "var(--cyan)" : x.audience === "managers" ? "var(--purple)" : sColor(x.audience), 14), color: x.audience === "all" ? "var(--cyan)" : x.audience === "managers" ? "var(--purple)" : sColor(x.audience) }}>{AUD[x.audience] || x.audience}</div>
                </div>
                <div style={{ minWidth: 0 }}>
                  {x.title && <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15, marginBottom: 4 }}>{x.title}</div>}
                  <div style={{ color: "var(--text-body)", fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.body}</div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10, color: "var(--text-secondary)", fontSize: 11.5 }}>
                    <span>via {x.channel || "Slack"} · recorded by {x.recorded_by || "—"}</span>
                    {isAdmin && <button onClick={function () { remove(x); }} style={{ marginLeft: "auto", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 12 }}>Remove</button>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
