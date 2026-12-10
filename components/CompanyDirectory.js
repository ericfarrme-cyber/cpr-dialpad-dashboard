'use client';
// Company Directory (Matt, 2026-12-10, work in progress): everyone's position,
// contact details, training level and their current and next shift. No pay,
// tenure or ranking -- the route (api/dialpad/directory) never sends them.
import { useEffect, useMemo, useState, useCallback } from "react";
import { STORES } from "@/lib/constants";

var KEYS = ["fishers", "bloomington", "indianapolis"];
function sName(k) { return k && STORES[k] ? STORES[k].name.replace("CPR ", "") : "—"; }
function sColor(k) { return STORES[k] ? STORES[k].color : "var(--text-muted)"; }
function tint(c, pct) { return "color-mix(in srgb, " + c + " " + (pct || 14) + "%, transparent)"; }
var TZ = "America/Indiana/Indianapolis";
function time(iso) { return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: TZ }); }
function dayLabel(iso) {
  var d = new Date(iso);
  var key = d.toLocaleDateString("en-CA", { timeZone: TZ });
  var today = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  var tm = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: TZ });
  if (key === today) return "Today";
  if (key === tm) return "Tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: TZ });
}
function longDate(ymd) { return ymd ? new Date(ymd + "T12:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null; }
// "+13175550100" or "3175550100" -> "(317) 555-0100"; anything else as typed.
function phoneFmt(p) {
  var d = String(p || "").replace(/[^0-9]/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : p;
}
function initials(n) { return String(n || "?").split(/\s+/).map(function (x) { return x[0]; }).slice(0, 2).join("").toUpperCase(); }
var LEVEL_COLOR = { 1: "var(--text-secondary)", 2: "var(--cyan)", 3: "var(--purple)", 4: "var(--orange)", 5: "var(--pink)" };

var CSS = "@keyframes cd-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
  "@keyframes cd-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--green) 55%, transparent)}70%{box-shadow:0 0 0 8px transparent}100%{box-shadow:0 0 0 0 transparent}}" +
  ".cd-in{animation:cd-rise .45s cubic-bezier(.2,.8,.2,1) both}.cd-live{animation:cd-pulse 2s infinite}" +
  ".cd-card{transition:transform .18s ease, box-shadow .18s ease, border-color .18s ease}.cd-card:hover{transform:translateY(-2px);box-shadow:0 10px 28px -18px rgba(0,0,0,.6);border-color:var(--border)}" +
  ".cd-chip{transition:background .15s, color .15s, border-color .15s}" +
  "@media (prefers-reduced-motion: reduce){.cd-in,.cd-live{animation:none}.cd-card{transition:none}.cd-card:hover{transform:none}}";

export default function CompanyDirectory({ auth, store }) {
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var [filter, setFilter] = useState("all");
  var [q, setQ] = useState("");
  var load = useCallback(async function () {
    setLoading(true); setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/directory");
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setD(j);
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }, [auth]);
  useEffect(function () { load(); var t = setInterval(load, 5 * 60 * 1000); return function () { clearInterval(t); }; }, [load]);

  var list = useMemo(function () {
    if (!d) return [];
    var s = q.trim().toLowerCase();
    return d.people.filter(function (p) {
      if (filter === "now") { if (!p.current_shift) return false; }
      else if (filter !== "all" && p.store !== filter && !(p.current_shift && p.current_shift.store === filter)) return false;
      if (!s) return true;
      return [p.name, p.position, p.level && p.level.title, sName(p.store)].concat((p.duties || []).map(function (k) { return d.duty_labels[k] ? d.duty_labels[k].label : k; }))
        .some(function (x) { return x && String(x).toLowerCase().indexOf(s) >= 0; });
    }).sort(function (a, b) {
      var an = a.current_shift ? 0 : 1, bn = b.current_shift ? 0 : 1;
      return an - bn || KEYS.indexOf(a.store) - KEYS.indexOf(b.store) || a.name.localeCompare(b.name);
    });
  }, [d, filter, q]);

  if (loading && !d) return <Skeleton />;
  if (err && !d) return (
    <div role="alert" style={{ background: "var(--bg-card)", borderRadius: 16, padding: 20, color: "var(--red)", border: "1px solid var(--border-light)" }}>
      The directory could not load: {err} <button onClick={load} style={{ marginLeft: 8, padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", cursor: "pointer" }}>Retry</button>
    </div>
  );

  var onNow = d.people.filter(function (p) { return p.current_shift; }).length;
  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cd-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ color: "var(--text-secondary)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", fontWeight: 700 }}>Internal use only</span>
            <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: ".08em", padding: "2px 7px", borderRadius: 999, background: tint("var(--orange)", 16), color: "var(--orange)" }}>WORK IN PROGRESS</span>
          </div>
          <h2 style={{ margin: "4px 0 2px", color: "var(--text-primary)", fontSize: 22, fontWeight: 800 }}>Company Directory</h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>{d.people.length} people · {onNow} on shift right now</div>
        </div>
        <input aria-label="Search the directory" value={q} onChange={function (e) { setQ(e.target.value); }} placeholder="Search a name, position or level"
          style={{ padding: "9px 13px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 13, minWidth: 240, fontFamily: "inherit" }} />
      </div>

      <div className="cd-in" role="note" style={{ animationDelay: "40ms", display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 16px", borderRadius: 12, marginBottom: 16, background: tint("var(--orange)", 9), border: "1px solid " + tint("var(--orange)", 35) }}>
        <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>⚠️</span>
        <div style={{ color: "var(--text-body)", fontSize: 13, lineHeight: 1.5 }}>
          <b style={{ color: "var(--text-primary)" }}>For staff use inside the company only.</b> Please don't contact a coworker on their personal number on their day off, and never give these numbers to a customer.
        </div>
      </div>

      {d.me && <MeCard me={d.me} />}

      <div className="cd-in" role="tablist" aria-label="Filter" style={{ animationDelay: "80ms", display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
        {[{ id: "all", label: "Everyone", color: "var(--text-primary)" }, { id: "now", label: "On shift now", color: "var(--green)" }].concat(KEYS.map(function (k) { return { id: k, label: sName(k), color: sColor(k) }; })).map(function (f) {
          var on = filter === f.id;
          return <button key={f.id} role="tab" aria-selected={on} className="cd-chip" onClick={function () { setFilter(f.id); }}
            style={{ padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, border: "1px solid " + (on ? f.color : "var(--border)"), background: on ? tint(f.color, 13) : "var(--bg-card)", color: on ? f.color : "var(--text-secondary)" }}>{f.label}</button>;
        })}
      </div>

      {(d.shifts_error || d.training_unavailable || (d.notes || []).length > 0) && (
        <div style={{ marginBottom: 12, color: "var(--text-secondary)", fontSize: 12, display: "grid", gap: 3 }}>
          {d.shifts_error && <div style={{ color: "var(--orange)" }}>Shifts could not be read from WhenIWork, so none are shown — this is not "nobody is working". ({d.shifts_error})</div>}
          {(d.training_unavailable || (d.notes || []).length > 0) && <div>Training levels{(d.notes || []).length ? " and typed-in phone numbers" : ""} switch on once sql/migration_coaching_training.sql is run. Numbers below come from WhenIWork.</div>}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 12 }}>
        {list.map(function (p, i) { return <Person key={p.name} p={p} i={i} d={d} />; })}
        {!list.length && <div style={{ gridColumn: "1 / -1", padding: 36, textAlign: "center", color: "var(--text-secondary)", background: "var(--bg-card)", borderRadius: 14 }}>{filter === "now" ? "Nobody is on shift right now." : "Nobody matches that."}</div>}
      </div>
    </div>
  );
}

function MeCard({ me }) {
  var lv = me.level;
  return (
    <div className="cd-in" style={{ animationDelay: "60ms", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", padding: "14px 18px", borderRadius: 14, marginBottom: 16, background: "linear-gradient(120deg, " + tint("var(--purple)", 14) + ", " + tint("var(--cyan)", 8) + ")", border: "1px solid " + tint("var(--purple)", 30) }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase" }}>Your training level</div>
        <div style={{ color: "var(--text-primary)", fontSize: 18, fontWeight: 800, marginTop: 2 }}>{lv ? "Level " + lv.level + " · " + lv.title : "Not set yet"}</div>
        {lv && <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>{lv.scope}</div>}
      </div>
      {me.board_training_started_on && (
        <div style={{ padding: "8px 14px", borderRadius: 12, background: "var(--bg-card)", border: "1px solid var(--border-light)" }}>
          <div style={{ color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase" }}>Board-level training started</div>
          <div style={{ color: "var(--text-primary)", fontSize: 15, fontWeight: 800 }}>{longDate(me.board_training_started_on)}</div>
        </div>
      )}
    </div>
  );
}

function Person({ p, i, d }) {
  var col = sColor(p.store);
  var cur = p.current_shift, nxt = p.next_shift;
  var lvc = p.level ? LEVEL_COLOR[p.level.level] : null;
  return (
    <div className="cd-in cd-card" style={{ animationDelay: Math.min(i, 14) * 40 + 100 + "ms", position: "relative", overflow: "hidden", background: "var(--bg-card)", borderRadius: 16, padding: "16px 16px 14px", border: "1px solid " + (p.is_me ? tint("var(--purple)", 45) : "var(--border-light)") }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: "0 0 auto 0", height: 3, background: col, opacity: 0.85 }} />
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div aria-hidden="true" style={{ position: "relative", width: 44, height: 44, borderRadius: 44, flex: "none", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 15, color: col, background: tint(col, 16) }}>
          {initials(p.name)}
          {cur && <span className="cd-live" style={{ position: "absolute", right: -1, bottom: -1, width: 12, height: 12, borderRadius: 12, background: "var(--green)", border: "2px solid var(--bg-card)" }} />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}{p.is_me ? <span style={{ color: "var(--purple)", fontSize: 11, fontWeight: 800 }}> · you</span> : null}</div>
          <div style={{ color: "var(--text-secondary)", fontSize: 12 }}><span style={{ color: col, fontWeight: 700 }}>{sName(p.store)}</span>{p.position ? " · " + p.position : ""}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 10, minHeight: 22 }}>
        {p.level && <span title={p.level.scope} style={{ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, color: lvc, background: tint(lvc, 14) }}>L{p.level.level} · {p.level.title}</span>}
        {p.board_capable && <span title="Can take board-level repairs" style={{ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, color: "var(--orange)", background: tint("var(--orange)", 14) }}>🔬 Board-level</span>}
        {(p.duties || []).map(function (k) { var l = d.duty_labels[k]; return <span key={k} style={{ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700, color: "var(--cyan)", background: tint("var(--cyan)", 12) }}>{l ? l.label : k}</span>; })}
      </div>

      <div style={{ marginTop: 12, padding: "9px 11px", borderRadius: 11, background: cur ? tint("var(--green)", 10) : "var(--bg-card-inner)" }}>
        {!p.shifts_known ? <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Shift unknown — WhenIWork didn't answer</div> : (
          <>
            {cur
              ? <div style={{ color: "var(--green)", fontSize: 12.5, fontWeight: 800 }}>On shift now{cur.store && cur.store !== p.store ? " at " + sName(cur.store) : ""} · until {time(cur.end)}</div>
              : <div style={{ color: "var(--text-secondary)", fontSize: 12.5, fontWeight: 700 }}>Not on shift</div>}
            <div style={{ color: "var(--text-body)", fontSize: 12.5, marginTop: 2 }}>
              {nxt ? <>Next: <b>{dayLabel(nxt.start)}</b>, {time(nxt.start)} – {time(nxt.end)}{nxt.store ? " · " + sName(nxt.store) : ""}</> : <span style={{ color: "var(--text-muted)" }}>No shift in the next {d.ahead_days} days</span>}
            </div>
          </>
        )}
      </div>

      <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 13 }}>
        {p.phone ? <a href={"tel:" + p.phone} style={{ color: "var(--cyan)", fontWeight: 700, textDecoration: "none" }}>📞 {phoneFmt(p.phone)}{p.phone_from === "wheniwork" ? <span style={{ color: "var(--text-muted)", fontWeight: 400, fontSize: 11 }}> · from WhenIWork</span> : null}</a> : <span style={{ color: "var(--text-muted)" }}>📞 No phone on file</span>}
        {p.work_email ? <a href={"mailto:" + p.work_email} style={{ color: "var(--cyan)", textDecoration: "none", wordBreak: "break-all" }}>✉️ {p.work_email}</a> : null}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 12 }}>
      {[0, 1, 2, 3, 4, 5].map(function (i) { return <div key={i} style={{ height: 190, borderRadius: 16, background: "var(--bg-card)", opacity: 0.6 }} />; })}
    </div>
  );
}
