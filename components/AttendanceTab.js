"use client";
// Attendance -- late clock-ins from WhenIWork, ADMIN ONLY (Eric + Matt).
// Late = more than 5 minutes after the scheduled start, judged on the
// employee's own PUNCH, with any timesheet change shown beside it. Rules in
// lib/attendance.js; data read live by app/api/dialpad/attendance.
//
// Matt, 2026-12-05: any day (not just this month), one person at a time with a
// "late x times in y" line, and a review with a note on every late clock-in,
// missed punch and manager-typed timesheet -- like a flagged cash close-out.
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";

var STORE_LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var STORE_COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };
var TZ = "America/Indiana/Indianapolis";

function card(extra) { return Object.assign({ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px" }, extra || {}); }
function localToday() { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000); }
function dayLabel(ymd) { return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }
function rangeLabel(from, to) { return from === to ? dayLabel(from) : dayLabel(from) + " – " + dayLabel(to); }
// Under 10 minutes the seconds matter: 5:07 late is late, "5 min" looks like it is not.
function lateBy(r) {
  if (r.seconds_late != null && r.seconds_late < 600) return Math.floor(r.seconds_late / 60) + "m " + String(r.seconds_late % 60).padStart(2, "0") + "s";
  return mins(r.minutes_late);
}
function mins(n) { if (n === null || n === undefined) return "—"; return n >= 60 ? Math.floor(n / 60) + "h " + (n % 60) + "m" : n + " min"; }
function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }

function presets() {
  var t = localToday();
  var lmEnd = addDays(t.slice(0, 8) + "01", -1);
  return [
    { key: "today", label: "Today", from: t, to: t },
    { key: "yesterday", label: "Yesterday", from: addDays(t, -1), to: addDays(t, -1) },
    { key: "month", label: "This month", from: t.slice(0, 8) + "01", to: t },
    { key: "last", label: "Last month", from: lmEnd.slice(0, 8) + "01", to: lmEnd },
    { key: "7", label: "Last 7 days", from: addDays(t, -6), to: t },
    { key: "30", label: "Last 30 days", from: addDays(t, -29), to: t },
  ];
}

var STATUS = {
  late: { label: "Late", color: "var(--red)" },
  on_time: { label: "On time", color: "var(--green)" },
  no_punch: { label: "No punch", color: "var(--red)" },
  not_clocked_in: { label: "Not clocked in", color: "var(--red)" },
  grace: { label: "Within 5 min", color: "var(--yellow)" },
  upcoming: { label: "Upcoming", color: "var(--text-muted)" },
  entered: { label: "Entered by manager", color: "var(--text-secondary)" },
};
var PROBLEM = { late: 1, no_punch: 1, not_clocked_in: 1, entered: 1 };

function StorePill(props) {
  if (!props.store) return <span style={{ color: "var(--text-muted)" }}>{props.location || "—"}</span>;
  return <span style={{ color: STORE_COLOR[props.store], fontWeight: 700 }}>{STORE_LABEL[props.store]}</span>;
}

// The "late x times in y" sentence Matt asked for.
function Summary(props) {
  var d = props.data, person = props.person;
  var span = rangeLabel(d.from, d.to);
  if (person) {
    var p = d.people.find(function (x) { return x.employee === person; });
    var nt = d.not_tracked.find(function (x) { return x.employee === person; });
    if (!p) {
      return <span>{person}: {nt ? "scheduled " + plural(nt.shifts, "shift") + " but does not clock in (not tracked)" : "no shifts judged"} · {span}.</span>;
    }
    var pct = p.punched ? Math.round(p.late / p.punched * 100) : null;
    return (
      <span>
        <b>{person}</b> was late <b style={{ color: p.late ? "var(--red)" : "var(--green)" }}>{plural(p.late, "time")}</b> in {plural(p.punched, "clock-in")}{pct !== null ? " (" + pct + "%)" : ""} · {span}.
        {p.late > 0 && <> {mins(p.minutes_late)} late in total, worst {mins(p.worst)}.</>}
        {p.no_punch > 0 && <> {plural(p.no_punch, "missed punch", "missed punches")}.</>}
        {p.entered > 0 && <> {plural(p.entered, "timesheet")} typed in by a manager.</>}
        {p.excused > 0 && <> {p.excused} excused on review.</>}
        {p.needs_review > 0 && <span style={{ color: "var(--yellow)" }}> {p.needs_review} waiting for review.</span>}
      </span>
    );
  }
  var t = d.totals;
  var worst = d.people.filter(function (x) { return x.late > 0; }).slice(0, 4);
  return (
    <span>
      <b style={{ color: t.late ? "var(--red)" : "var(--green)" }}>{plural(t.late, "late clock-in")}</b> of {t.punched}{t.punched ? " (" + Math.round(t.late / t.punched * 100) + "%)" : ""} · {span}.
      {worst.length > 0 && <> Most: {worst.map(function (x) { return x.employee.split(" ")[0] + " " + x.late; }).join(", ")}.</>}
      {t.no_punch > 0 && <> {plural(t.no_punch, "missed punch", "missed punches")}.</>}
    </span>
  );
}

function ReviewForm(props) {
  var [outcome, setOutcome] = useState(props.row.review ? props.row.review.outcome : "");
  var [note, setNote] = useState(props.row.review ? props.row.review.note : "");
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  function save() {
    if (!outcome) { setErr("Pick excused or counts."); return; }
    if (!note.trim()) { setErr("Say what happened — the note is the record."); return; }
    setBusy(true); setErr(null);
    props.post({ action: "review", shift_id: props.row.shift_id, date: props.row.date, outcome: outcome, note: note })
      .then(function () { props.done(); })
      .catch(function (e) { setErr(e.message); setBusy(false); });
  }
  var opt = function (val, label, hint) {
    var on = outcome === val;
    return (
      <button type="button" onClick={function () { setOutcome(val); }} style={{ textAlign: "left", padding: "8px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", border: "1px solid " + (on ? "var(--cyan)" : "var(--border)"), background: on ? "rgba(0,212,255,.10)" : "transparent", color: "var(--text-primary)" }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{label}</div>
        <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{hint}</div>
      </button>
    );
  };
  return (
    <div style={{ display: "grid", gap: 8, padding: "10px 0" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {opt("excused", "Excused", "There was a reason — called ahead, swap approved, was here and forgot to punch")}
        {opt("counts", "Counts", "It stands as " + (props.row.status === "late" ? "late" : "a missed punch"))}
      </div>
      <textarea value={note} onChange={function (e) { setNote(e.target.value); }} rows={2} placeholder="What happened? (required)"
        style={{ width: "100%", boxSizing: "border-box", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 13 }} />
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button onClick={save} disabled={busy} style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "var(--cyan)", color: "#001018", fontWeight: 700, cursor: busy ? "wait" : "pointer", fontFamily: "inherit" }}>{busy ? "Saving…" : "Save review"}</button>
        <button onClick={props.cancel} style={{ padding: "7px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
        {err && <span style={{ color: "var(--red)", fontSize: 12.5 }}>{err}</span>}
      </div>
    </div>
  );
}

export default function AttendanceTab() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var PRESETS = presets();
  var [from, setFrom] = useState(PRESETS[2].from);
  var [to, setTo] = useState(PRESETS[2].to);
  var [data, setData] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var [person, setPerson] = useState("");
  var [view, setView] = useState("problems"); // review | problems | all
  var [sortBy, setSortBy] = useState("day");
  var [editing, setEditing] = useState(null);

  var load = useCallback(function () {
    setLoading(true);
    return af("/api/dialpad/attendance?from=" + from + "&to=" + to)
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.success) throw new Error(x.j.error || "Attendance could not load");
        setData(x.j); setErr(null);
      })
      .catch(function (e) { setErr(e.message); setData(null); })
      .finally(function () { setLoading(false); });
  }, [from, to]);

  useEffect(function () { load(); }, [load]);
  // "Right now" is only worth anything if it is current: refresh every 2
  // minutes while the tab is open and the range includes today.
  var todayKey = localToday();
  useEffect(function () {
    if (to !== todayKey || editing) return;
    var id = setInterval(load, 120000);
    return function () { clearInterval(id); };
  }, [load, to, todayKey, editing]);

  function post(body) {
    return af("/api/dialpad/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.success) throw new Error(j.error || "Save failed"); return j; }); });
  }

  function setRange(f, t2) { setFrom(f); setTo(t2 > todayKey ? todayKey : t2); setEditing(null); }
  // ◀ ▶ step the whole range by its own length: a day steps a day, a week a week.
  function step(dir) {
    var len = daysBetween(from, to) + 1;
    var isMonth = from.slice(8) === "01" && addDays(to, 1).slice(8) === "01";
    if (isMonth) {
      var anchor = dir < 0 ? addDays(from, -1) : addDays(to, 1);
      var mFrom = anchor.slice(0, 8) + "01";
      var mTo = addDays((function () { var d = new Date(mFrom + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })(), -1);
      setRange(mFrom, mTo);
    } else setRange(addDays(from, dir * len), addDays(to, dir * len));
  }

  var rows = data ? data.rows : [];
  var mine = person ? rows.filter(function (r) { return r.employee === person; }) : rows;
  var shown = mine.filter(function (r) {
    if (view === "review") return r.needs_review;
    if (view === "problems") return PROBLEM[r.status] || r.timesheet_changed_by;
    return true;
  });
  if (sortBy === "employee") shown = shown.slice().sort(function (a, b) { return a.employee.localeCompare(b.employee) || (a.scheduled_at < b.scheduled_at ? 1 : -1); });
  var today = data ? data.today : todayKey;
  var rightNow = rows.filter(function (r) { return r.date === today && (r.status === "not_clocked_in" || r.status === "grace"); });
  // The tiles follow the person picker: Luke's sentence above Luke's shifts
  // must not sit beside the whole company's counts.
  var pRow = data && person ? data.people.find(function (x) { return x.employee === person; }) : null;
  var t = !data ? null : person ? (pRow || { shifts: 0, punched: 0, late: 0, no_punch: 0, entered: 0, timesheet_changed: 0 }) : data.totals;
  var rc = !data ? null : person ? { waiting: pRow ? pRow.needs_review : 0 } : data.review_counts;
  var everyone = data ? data.people.map(function (p) { return p.employee; }).concat(data.not_tracked.map(function (n) { return n.employee; })).sort() : [];
  var activePreset = PRESETS.find(function (p) { return p.from === from && p.to === to; });

  var chip = function (active) {
    return { padding: "6px 12px", borderRadius: 999, border: "1px solid " + (active ? "var(--cyan)" : "var(--border)"), background: active ? "rgba(0,212,255,.12)" : "transparent", color: active ? "var(--cyan)" : "var(--text-secondary)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Space Grotesk',sans-serif" };
  };
  var input = { padding: "5px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 12.5 };
  var th = { textAlign: "left", padding: "8px 10px", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--text-secondary)", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" };
  var td = { padding: "8px 10px", fontSize: 13, color: "var(--text-primary)", borderBottom: "1px solid var(--border)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

  return (
    <div style={{ display: "grid", gap: 16, fontFamily: "'Space Grotesk',sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20, color: "var(--text-primary)" }}>Attendance</h2>
        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Late = clocked in more than {data ? data.late_after_min : 5} minutes after the scheduled start · from WhenIWork, read live · admins only
        </span>
      </div>

      <div style={card({ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px" })}>
        <button onClick={function () { step(-1); }} style={chip(false)} aria-label="Earlier">◀</button>
        <b style={{ fontSize: 14, color: "var(--text-primary)", minWidth: 150, textAlign: "center" }}>{rangeLabel(from, to)}</b>
        <button onClick={function () { step(1); }} disabled={to >= todayKey} style={Object.assign(chip(false), to >= todayKey ? { opacity: 0.35, cursor: "default" } : {})} aria-label="Later">▶</button>
        <span style={{ width: 8 }} />
        {PRESETS.map(function (p) {
          return <button key={p.key} onClick={function () { setRange(p.from, p.to); }} style={chip(activePreset && activePreset.key === p.key)}>{p.label}</button>;
        })}
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          <input type="date" value={from} max={todayKey} onChange={function (e) { if (e.target.value) setRange(e.target.value, e.target.value > to ? e.target.value : to); }} style={input} />
          to
          <input type="date" value={to} max={todayKey} onChange={function (e) { if (e.target.value) setRange(e.target.value < from ? e.target.value : from, e.target.value); }} style={input} />
        </span>
        <div style={{ flex: 1 }} />
        <select value={person} onChange={function (e) { setPerson(e.target.value); setEditing(null); }} style={input}>
          <option value="">All employees</option>
          {everyone.map(function (n) { return <option key={n} value={n}>{n}</option>; })}
        </select>
        <button onClick={load} disabled={loading} style={chip(false)}>{loading ? "Loading…" : "Refresh"}</button>
      </div>

      {err && (
        <div style={card({ borderLeft: "4px solid var(--red)", color: "var(--red)", fontSize: 13.5 })}>
          Could not load attendance from WhenIWork: {err}
        </div>
      )}

      {data && (
        <div style={card({ fontSize: 14, color: "var(--text-primary)", lineHeight: 1.55 })}>
          <Summary data={data} person={person} />
        </div>
      )}

      {data && data.reviews_unavailable && (
        <div style={card({ borderLeft: "4px solid var(--yellow)", fontSize: 13, color: "var(--text-primary)" })}>
          {data.reviews_unavailable} Everything else on this screen works; the Review buttons stay off until then.
        </div>
      )}

      {data && rangeIncludesToday(from, to, today) && (
        <div style={card({ borderLeft: "4px solid " + (rightNow.some(function (r) { return r.status === "not_clocked_in"; }) ? "var(--red)" : "var(--green)") })}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: 8 }}>
            Right now · {dayLabel(today)} · updated {new Date(data.generated_at).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}
          </div>
          {rightNow.length === 0 && <div style={{ fontSize: 13.5, color: "var(--green)" }}>Everyone whose shift has started has clocked in.</div>}
          {rightNow.map(function (r) {
            var bad = r.status === "not_clocked_in";
            return (
              <div key={r.shift_id} style={{ fontSize: 14, color: "var(--text-primary)", marginBottom: 4 }}>
                <b style={{ color: bad ? "var(--red)" : "var(--yellow)" }}>{r.employee}</b>{" — "}
                <StorePill store={r.store} location={r.location} />{" shift started "}{r.scheduled}
                {bad ? <span style={{ color: "var(--red)" }}>{", not clocked in (" + mins(r.minutes_late) + ")"}</span> : <span style={{ color: "var(--text-secondary)" }}>{", still inside the 5 minutes"}</span>}
              </div>
            );
          })}
        </div>
      )}

      {t && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
          {[
            { k: "Shifts judged", v: t.shifts, c: "var(--text-primary)" },
            { k: "Late", v: t.late + (t.punched ? " (" + Math.round(t.late / t.punched * 100) + "%)" : ""), c: t.late ? "var(--red)" : "var(--green)" },
            { k: "No punch", v: t.no_punch, c: t.no_punch ? "var(--red)" : "var(--text-primary)" },
            { k: "Timesheet changed", v: t.timesheet_changed, c: t.timesheet_changed ? "var(--yellow)" : "var(--text-primary)" },
            { k: "Entered by manager", v: t.entered, c: "var(--text-primary)" },
            { k: "Waiting for review", v: data.reviews_unavailable ? "—" : rc.waiting, c: rc.waiting ? "var(--yellow)" : "var(--green)", go: rc.waiting ? "review" : null },
          ].map(function (x) {
            return (
              <div key={x.k} onClick={x.go ? function () { setView(x.go); } : undefined} style={card({ padding: "12px 14px", cursor: x.go ? "pointer" : "default" })}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-secondary)" }}>{x.k}</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: x.c, marginTop: 4 }}>{x.v}</div>
              </div>
            );
          })}
        </div>
      )}

      {data && !person && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ padding: "12px 14px 4px", fontSize: 12.5, color: "var(--text-secondary)" }}>
            By person, {rangeLabel(data.from, data.to)}. Click a name to see only their shifts.
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={th}>Employee</th><th style={th}>Shifts</th><th style={th}>Late</th><th style={th}>Minutes late</th>
              <th style={th}>Worst</th><th style={th}>No punch</th><th style={th}>Timesheet changed</th><th style={th}>Entered by manager</th><th style={th}>Excused</th><th style={th}>To review</th>
            </tr></thead>
            <tbody>
              {data.people.map(function (p) {
                return (
                  <tr key={p.employee} onClick={function () { setPerson(p.employee); setEditing(null); }} style={{ cursor: "pointer" }}>
                    <td style={Object.assign({}, td, { fontWeight: 700 })}>{p.employee}</td>
                    <td style={td}>{p.shifts}</td>
                    <td style={Object.assign({}, td, { color: p.late ? "var(--red)" : "var(--green)", fontWeight: 700 })}>{p.late}{p.punched ? <span style={{ color: "var(--text-secondary)", fontWeight: 400 }}>{" of " + p.punched}</span> : null}</td>
                    <td style={td}>{p.late ? mins(p.minutes_late) : "—"}</td>
                    <td style={td}>{p.worst ? mins(p.worst) : "—"}</td>
                    <td style={Object.assign({}, td, { color: p.no_punch ? "var(--red)" : "var(--text-primary)" })}>{p.no_punch || "—"}</td>
                    <td style={Object.assign({}, td, { color: p.timesheet_changed ? "var(--yellow)" : "var(--text-primary)" })}>{p.timesheet_changed || "—"}</td>
                    <td style={td}>{p.entered || "—"}</td>
                    <td style={td}>{p.excused || "—"}</td>
                    <td style={Object.assign({}, td, { color: p.needs_review ? "var(--yellow)" : "var(--text-primary)", fontWeight: p.needs_review ? 700 : 400 })}>{p.needs_review || "—"}</td>
                  </tr>
                );
              })}
              {data.people.length === 0 && <tr><td style={td} colSpan={10}>No scheduled shifts in this range.</td></tr>}
            </tbody>
          </table>
          {data.not_tracked.length > 0 && (
            <div style={{ padding: "10px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
              Not tracked (scheduled, but no WhenIWork timesheet in the last 60 days): {data.not_tracked.map(function (n) { return n.employee + " (" + plural(n.shifts, "shift") + ")"; }).join(", ")}.
            </div>
          )}
        </div>
      )}

      {data && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "12px 14px 4px" }}>
            <b style={{ fontSize: 14, color: "var(--text-primary)" }}>Shifts{person ? " · " + person : ""}</b>
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>showing {shown.length} of {mine.length}</span>
            <div style={{ flex: 1 }} />
            <button onClick={function () { setView("review"); }} style={chip(view === "review")}>Needs review{rc && !data.reviews_unavailable ? " (" + mine.filter(function (r) { return r.needs_review; }).length + ")" : ""}</button>
            <button onClick={function () { setView("problems"); }} style={chip(view === "problems")}>Late &amp; changes</button>
            <button onClick={function () { setView("all"); }} style={chip(view === "all")}>All shifts</button>
            <span style={{ width: 6 }} />
            <button onClick={function () { setSortBy(sortBy === "day" ? "employee" : "day"); }} style={chip(false)}>Sort: {sortBy === "day" ? "newest first" : "by employee"}</button>
            {person && <button onClick={function () { setPerson(""); setEditing(null); }} style={chip(false)}>Everyone</button>}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={th}>Day</th><th style={th}>Store</th><th style={th}>Employee</th><th style={th}>Scheduled</th>
              <th style={th}>Punched in</th><th style={th}>Late by</th><th style={th}>Status</th><th style={th}>Note</th><th style={th}>Review</th>
            </tr></thead>
            <tbody>
              {shown.map(function (r) {
                var s = STATUS[r.status] || { label: r.status, color: "var(--text-secondary)" };
                var note = r.timesheet_changed_by ? "Timesheet changed to " + r.timesheet + " by " + r.timesheet_changed_by
                  : r.status === "entered" ? "Typed in by " + r.entered_by + (r.timesheet ? " at " + r.timesheet : "") + " — no punch to judge"
                  : "";
                var open = editing === r.shift_id;
                var canReview = r.reviewable && !data.reviews_unavailable;
                return [
                  <tr key={r.shift_id}>
                    <td style={td}>{dayLabel(r.date)}</td>
                    <td style={td}><StorePill store={r.store} location={r.location} /></td>
                    <td style={td}>{r.employee}</td>
                    <td style={td}>{r.scheduled}</td>
                    <td style={td}>{r.punched || "—"}</td>
                    <td style={Object.assign({}, td, { color: r.status === "late" || r.status === "not_clocked_in" ? "var(--red)" : "var(--text-secondary)" })}>
                      {r.status === "late" ? lateBy(r) : r.status === "not_clocked_in" ? mins(r.minutes_late) : "—"}
                    </td>
                    <td style={Object.assign({}, td, { color: s.color, fontWeight: 700 })}>{s.label}</td>
                    <td style={Object.assign({}, td, { whiteSpace: "normal", color: "var(--text-secondary)", fontSize: 12.5 })}>{note}</td>
                    <td style={Object.assign({}, td, { whiteSpace: "normal", fontSize: 12.5, minWidth: 140 })}>
                      {r.review ? (
                        <span>
                          <b style={{ color: r.review.outcome === "excused" ? "var(--green)" : "var(--red)" }}>{r.review.outcome === "excused" ? "Excused" : "Counts"}</b>
                          <span style={{ color: "var(--text-secondary)" }}>{" · " + r.review.by}</span>
                          {canReview && <button onClick={function () { setEditing(open ? null : r.shift_id); }} style={{ marginLeft: 6, border: "none", background: "transparent", color: "var(--cyan)", cursor: "pointer", fontFamily: "inherit", fontSize: 12 }}>{open ? "close" : "edit"}</button>}
                        </span>
                      ) : canReview ? (
                        <button onClick={function () { setEditing(open ? null : r.shift_id); }} style={chip(r.needs_review)}>{open ? "Close" : r.needs_review ? "Review" : "Add review"}</button>
                      ) : <span style={{ color: "var(--text-muted)" }}>—</span>}
                    </td>
                  </tr>,
                  r.review && !open ? (
                    <tr key={r.shift_id + "-n"}><td colSpan={9} style={Object.assign({}, td, { whiteSpace: "normal", paddingTop: 0, fontSize: 12.5, color: "var(--text-secondary)" })}>
                      {"“" + r.review.note + "” — " + r.review.by + ", " + new Date(r.review.at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ })}
                    </td></tr>
                  ) : null,
                  open ? (
                    <tr key={r.shift_id + "-f"}><td colSpan={9} style={Object.assign({}, td, { whiteSpace: "normal", background: "var(--bg-card-inner)" })}>
                      <ReviewForm row={r} post={post} cancel={function () { setEditing(null); }} done={function () { setEditing(null); load(); }} />
                      {r.review && (
                        <button onClick={function () { post({ action: "clear_review", shift_id: r.shift_id }).then(function () { setEditing(null); load(); }).catch(function (e) { alert(e.message); }); }}
                          style={{ border: "none", background: "transparent", color: "var(--red)", cursor: "pointer", fontFamily: "inherit", fontSize: 12, padding: 0 }}>Remove this review</button>
                      )}
                    </td></tr>
                  ) : null,
                ];
              })}
              {shown.length === 0 && (
                <tr><td style={td} colSpan={9}>
                  {view === "review" ? "Nothing waiting for review in this range." : view === "problems" ? "Nothing late and no timesheet changes in this range." : "No shifts in this range."}
                </td></tr>
              )}
            </tbody>
          </table>
          {view === "review" && data.from < data.review_from && (
            <div style={{ padding: "10px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
              The review queue starts {dayLabel(data.review_from)}. Earlier late shifts can still be reviewed from "Late &amp; changes"; they are not counted as waiting.
            </div>
          )}
          {data.unscheduled.length > 0 && (
            <div style={{ padding: "10px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
              {plural(data.unscheduled.length, "clock-in")} with no scheduled shift, not judged: {data.unscheduled.map(function (u) { return u.employee + " " + u.date.slice(5) + " " + u.clock_in; }).join(" · ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function rangeIncludesToday(from, to, today) { return from <= today && to >= today; }
