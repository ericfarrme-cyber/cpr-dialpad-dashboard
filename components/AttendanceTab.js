"use client";
// Attendance -- late clock-ins from WhenIWork, admin/manager only (Matt,
// 2026-12-03). Late = more than 5 minutes after the scheduled start, judged on
// the employee's own PUNCH, with any timesheet change shown beside it. Rules in
// lib/attendance.js; data read live by app/api/dialpad/attendance.
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";

var STORE_LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var STORE_COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };
var TZ = "America/Indiana/Indianapolis";

function card(extra) { return Object.assign({ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px" }, extra || {}); }
function localToday() { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dayLabel(ymd) { return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }
// Under 10 minutes the seconds matter: 5:07 late is late, "5 min" looks like it is not.
function lateBy(r) {
  if (r.seconds_late != null && r.seconds_late < 600) return Math.floor(r.seconds_late / 60) + "m " + String(r.seconds_late % 60).padStart(2, "0") + "s";
  return mins(r.minutes_late);
}
function mins(n) { if (n === null || n === undefined) return "—"; return n >= 60 ? Math.floor(n / 60) + "h " + (n % 60) + "m" : n + " min"; }

function ranges() {
  var t = localToday();
  var lmEnd = addDays(t.slice(0, 8) + "01", -1);
  return [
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

export default function AttendanceTab() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var RANGES = ranges();
  var [rangeKey, setRangeKey] = useState("month");
  var [data, setData] = useState(null);
  var [err, setErr] = useState(null);
  var [loading, setLoading] = useState(true);
  var [person, setPerson] = useState(null);
  var [problemsOnly, setProblemsOnly] = useState(true);

  var range = RANGES.find(function (r) { return r.key === rangeKey; }) || RANGES[0];

  var load = useCallback(function () {
    setLoading(true);
    return af("/api/dialpad/attendance?from=" + range.from + "&to=" + range.to)
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.success) throw new Error(x.j.error || "Attendance could not load");
        setData(x.j); setErr(null);
      })
      .catch(function (e) { setErr(e.message); })
      .finally(function () { setLoading(false); });
  }, [range.from, range.to]);

  useEffect(function () { load(); }, [load]);
  // "Right now" is only worth anything if it is current: refresh every 2
  // minutes while the tab is open and the range includes today.
  useEffect(function () {
    if (range.to !== localToday()) return;
    var id = setInterval(load, 120000);
    return function () { clearInterval(id); };
  }, [load, range.to]);

  var rows = data ? data.rows : [];
  var shown = rows.filter(function (r) {
    if (person && r.employee !== person) return false;
    if (problemsOnly && !PROBLEM[r.status] && !r.timesheet_changed_by) return false;
    return true;
  });
  var today = data ? data.today : localToday();
  var rightNow = rows.filter(function (r) { return r.date === today && (r.status === "not_clocked_in" || r.status === "grace"); });
  var t = data ? data.totals : null;

  var chip = function (active) {
    return { padding: "6px 12px", borderRadius: 999, border: "1px solid " + (active ? "var(--cyan)" : "var(--border)"), background: active ? "rgba(0,212,255,.12)" : "transparent", color: active ? "var(--cyan)" : "var(--text-secondary)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Space Grotesk',sans-serif" };
  };
  var th = { textAlign: "left", padding: "8px 10px", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--text-secondary)", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" };
  var td = { padding: "8px 10px", fontSize: 13, color: "var(--text-primary)", borderBottom: "1px solid var(--border)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

  return (
    <div style={{ display: "grid", gap: 16, fontFamily: "'Space Grotesk',sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20, color: "var(--text-primary)" }}>Attendance</h2>
        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Late = clocked in more than {data ? data.late_after_min : 5} minutes after the scheduled start · from WhenIWork, read live
        </span>
        <div style={{ flex: 1 }} />
        {RANGES.map(function (r) {
          return <button key={r.key} onClick={function () { setRangeKey(r.key); setPerson(null); }} style={chip(r.key === rangeKey)}>{r.label}</button>;
        })}
        <button onClick={load} disabled={loading} style={chip(false)}>{loading ? "Loading…" : "Refresh"}</button>
      </div>

      {err && (
        <div style={card({ borderLeft: "4px solid var(--red)", color: "var(--red)", fontSize: 13.5 })}>
          Could not load attendance from WhenIWork: {err}
        </div>
      )}

      {data && range.to === today && (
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
          ].map(function (x) {
            return (
              <div key={x.k} style={card({ padding: "12px 14px" })}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-secondary)" }}>{x.k}</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: x.c, marginTop: 4 }}>{x.v}</div>
              </div>
            );
          })}
        </div>
      )}

      {data && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ padding: "12px 14px 4px", fontSize: 12.5, color: "var(--text-secondary)" }}>
            By person, {dayLabel(data.from)} – {dayLabel(data.to)}. Click a name to see their shifts.
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={th}>Employee</th><th style={th}>Shifts</th><th style={th}>Late</th><th style={th}>Minutes late</th>
              <th style={th}>Worst</th><th style={th}>No punch</th><th style={th}>Timesheet changed</th><th style={th}>Entered by manager</th>
            </tr></thead>
            <tbody>
              {data.people.map(function (p) {
                var active = person === p.employee;
                return (
                  <tr key={p.employee} onClick={function () { setPerson(active ? null : p.employee); }} style={{ cursor: "pointer", background: active ? "rgba(0,212,255,.08)" : "transparent" }}>
                    <td style={Object.assign({}, td, { fontWeight: 700 })}>{p.employee}</td>
                    <td style={td}>{p.shifts}</td>
                    <td style={Object.assign({}, td, { color: p.late ? "var(--red)" : "var(--green)", fontWeight: 700 })}>{p.late}{p.punched ? <span style={{ color: "var(--text-secondary)", fontWeight: 400 }}>{" of " + p.punched}</span> : null}</td>
                    <td style={td}>{p.late ? mins(p.minutes_late) : "—"}</td>
                    <td style={td}>{p.worst ? mins(p.worst) : "—"}</td>
                    <td style={Object.assign({}, td, { color: p.no_punch ? "var(--red)" : "var(--text-primary)" })}>{p.no_punch || "—"}</td>
                    <td style={Object.assign({}, td, { color: p.timesheet_changed ? "var(--yellow)" : "var(--text-primary)" })}>{p.timesheet_changed || "—"}</td>
                    <td style={td}>{p.entered || "—"}</td>
                  </tr>
                );
              })}
              {data.people.length === 0 && <tr><td style={td} colSpan={8}>No scheduled shifts in this range.</td></tr>}
            </tbody>
          </table>
          {data.not_tracked.length > 0 && (
            <div style={{ padding: "10px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
              Not tracked (scheduled, but no WhenIWork timesheet in the last 60 days): {data.not_tracked.map(function (n) { return n.employee + " (" + n.shifts + " shift" + (n.shifts === 1 ? "" : "s") + ")"; }).join(", ")}.
            </div>
          )}
        </div>
      )}

      {data && (
        <div style={card({ padding: 0, overflowX: "auto" })}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "12px 14px 4px" }}>
            <b style={{ fontSize: 14, color: "var(--text-primary)" }}>Shifts{person ? " · " + person : ""}</b>
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>showing {shown.length} of {person ? rows.filter(function (r) { return r.employee === person; }).length : rows.length}</span>
            <div style={{ flex: 1 }} />
            <button onClick={function () { setProblemsOnly(!problemsOnly); }} style={chip(problemsOnly)}>{problemsOnly ? "Late & changes only" : "All shifts"}</button>
            {person && <button onClick={function () { setPerson(null); }} style={chip(false)}>Everyone</button>}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>
              <th style={th}>Day</th><th style={th}>Store</th><th style={th}>Employee</th><th style={th}>Scheduled</th>
              <th style={th}>Punched in</th><th style={th}>Late by</th><th style={th}>Status</th><th style={th}>Note</th>
            </tr></thead>
            <tbody>
              {shown.map(function (r) {
                var s = STATUS[r.status] || { label: r.status, color: "var(--text-secondary)" };
                var note = r.timesheet_changed_by ? "Timesheet changed to " + r.timesheet + " by " + r.timesheet_changed_by
                  : r.status === "entered" ? "Typed in by " + r.entered_by + (r.timesheet ? " at " + r.timesheet : "") + " — no punch to judge"
                  : "";
                return (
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
                  </tr>
                );
              })}
              {shown.length === 0 && <tr><td style={td} colSpan={8}>{problemsOnly ? "Nothing late and no timesheet changes in this range." : "No shifts in this range."}</td></tr>}
            </tbody>
          </table>
          {data.unscheduled.length > 0 && (
            <div style={{ padding: "10px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
              {data.unscheduled.length} clock-in{data.unscheduled.length === 1 ? "" : "s"} with no scheduled shift, not judged: {data.unscheduled.map(function (u) { return u.employee + " " + u.date.slice(5) + " " + u.clock_in; }).join(" · ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
