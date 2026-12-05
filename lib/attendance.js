// Late clock-ins, from WhenIWork's own records. Pure functions only -- the
// route (app/api/dialpad/attendance) fetches, this file decides.
//
// THE RULE (Eric, 2026-12-03): a clock-in more than 5 minutes after the
// scheduled shift start is LATE. Exactly 5:00 is not.
//
// WHAT "CLOCK-IN" MEANS HERE -- the part that matters. WhenIWork keeps two
// things: the TIMESHEET (`times`, which a manager can edit and approve) and the
// raw PUNCH (`punches`, type 1 = in, stamped when the phone/terminal punched).
// They disagree. November 2026: 129 of 139 timesheets matched their punch to
// the second, but six had been moved EARLIER by 15-39 minutes after the
// employee punched (a 10:38 punch reading 10:00 on the timesheet). Lateness is
// therefore judged on the PUNCH, and a timesheet that says something else is
// shown beside it with who changed it -- whether the change was a fair
// correction ("was here, forgot to punch") is a manager's call, not ours.
// A timesheet a manager ENTERED with no punch at all has no clock-in to judge,
// and is reported as such rather than guessed on time.
//
// WHO IS TRACKED. Salaried staff are scheduled but never punch (Matt Slade:
// 22 November shifts, 0 punches). Anyone with no timesheet at all in the
// 60-day lookback is "not tracked" -- listed by name, kept out of the counts --
// instead of filling the screen with "no punch". Derived from the data, not a
// hardcoded name, so it follows whoever stops or starts punching.
export var LATE_AFTER_MIN = 5;
export var LOOKBACK_DAYS = 60;
// REVIEWS (Matt, 2026-12-05): every late clock-in, missed punch and
// manager-typed timesheet gets a manager's review with a note, like a flagged
// cash close-out. The queue starts on REVIEW_FROM so November's 23 late
// shifts do not land on Matt as a backlog on day one; earlier shifts can still
// be reviewed, they just are not counted as waiting.
export var REVIEW_FROM = "2026-12-01";
export var REVIEWABLE = { late: 1, no_punch: 1, entered: 1 };
export function needsReview(row) {
  return !!REVIEWABLE[row.status] && row.date >= REVIEW_FROM && !row.review;
}
var TZ = "America/Indiana/Indianapolis";

export function localDay(d) {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function localClock(d) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(d);
}
function ms(s) { var t = s ? new Date(s).getTime() : NaN; return isFinite(t) ? t : null; }

// shifts/users/locations: WhenIWork /shifts?include_objects=true payload.
// times/punches: WhenIWork /times payload (covering at least the lookback).
// from/to: YYYY-MM-DD local days, inclusive. now: Date.
// storeOf(locationName) -> store key or null.
export function buildAttendance(opts) {
  var now = opts.now.getTime();
  var users = {};
  (opts.users || []).forEach(function (u) { users[u.id] = ((u.first_name || "") + " " + (u.last_name || "")).trim() || ("User " + u.id); });
  var locName = {};
  (opts.locations || []).forEach(function (l) { locName[l.id] = l.name || ""; });
  function nameOf(id) { return users[id] || (id ? "User " + id : "—"); }

  var times = opts.times || [];
  var punchesByTime = {};
  (opts.punches || []).forEach(function (p) {
    if (p.type !== 1) return; // 1 = in, 2 = out
    (punchesByTime[p.time_id] = punchesByTime[p.time_id] || []).push(p);
  });

  // Tracked = has any timesheet in the lookback the caller fetched.
  var tracked = {};
  times.forEach(function (t) { if (t.user_id) tracked[t.user_id] = true; });

  var timesByShift = {};
  var unscheduled = [];
  times.forEach(function (t) {
    if (t.shift_id) (timesByShift[t.shift_id] = timesByShift[t.shift_id] || []).push(t);
    else {
      var st = ms(t.start_time);
      if (st === null) return;
      var day = localDay(new Date(st));
      if (day >= opts.from && day <= opts.to) {
        unscheduled.push({ employee: nameOf(t.user_id), date: day, clock_in: localClock(new Date(st)), store: opts.storeOf(locName[t.location_id]) });
      }
    }
  });

  var rows = [];
  var notTracked = {};
  (opts.shifts || []).forEach(function (s) {
    if (s.is_open || !s.user_id) return;
    var start = ms(s.start_time);
    if (start === null) return;
    var day = localDay(new Date(start));
    if (day < opts.from || day > opts.to) return;
    var emp = nameOf(s.user_id);
    var store = opts.storeOf(locName[s.location_id]);
    if (!tracked[s.user_id]) {
      var nt = notTracked[emp] = notTracked[emp] || { employee: emp, shifts: 0 };
      nt.shifts++;
      return;
    }
    var row = {
      shift_id: s.id, employee: emp, user_id: s.user_id, date: day, store: store,
      location: locName[s.location_id] || "",
      scheduled: localClock(new Date(start)), scheduled_at: new Date(start).toISOString(),
      punched: null, minutes_late: null, timesheet: null, timesheet_changed_by: null,
      entered_by: null, status: null,
    };
    var ts = (timesByShift[s.id] || []).slice().sort(function (a, b) { return ms(a.start_time) - ms(b.start_time); });
    // Earliest IN punch across every timesheet on the shift (a split shift has two).
    var firstPunch = null;
    ts.forEach(function (t) {
      (punchesByTime[t.id] || []).forEach(function (p) {
        var pt = ms(p.created_at);
        if (pt !== null && (firstPunch === null || pt < firstPunch)) firstPunch = pt;
      });
    });
    var firstTs = ts.length ? ms(ts[0].start_time) : null;

    if (firstPunch !== null) {
      var late = (firstPunch - start) / 60000;
      row.punched = localClock(new Date(firstPunch));
      row.punched_at = new Date(firstPunch).toISOString();
      row.minutes_late = late > 0 ? Math.floor(late) : 0;
      // Seconds too: a 10:05:07 punch is late by the rule, and "5 min" on
      // screen beside "more than 5 minutes" reads as a contradiction.
      row.seconds_late = late > 0 ? Math.round(late * 60) : 0;
      row.status = late > LATE_AFTER_MIN ? "late" : "on_time";
      // The timesheet says a different start than the punch (by a minute or more).
      if (firstTs !== null && Math.abs(firstTs - firstPunch) >= 60000) {
        row.timesheet = localClock(new Date(firstTs));
        row.timesheet_changed_by = nameOf(ts[0].modified_by);
      }
    } else if (ts.length) {
      // A timesheet with no punch behind it: a manager typed it in.
      row.status = "entered";
      row.timesheet = firstTs !== null ? localClock(new Date(firstTs)) : null;
      row.entered_by = nameOf(ts[0].creator_id);
    } else if (start > now) {
      row.status = "upcoming";
    } else if (now - start <= LATE_AFTER_MIN * 60000) {
      row.status = "grace";
    } else if (day === localDay(opts.now)) {
      row.status = "not_clocked_in";
      row.minutes_late = Math.floor((now - start) / 60000);
    } else {
      row.status = "no_punch";
    }
    rows.push(row);
  });
  rows.sort(function (a, b) { return a.scheduled_at < b.scheduled_at ? 1 : a.scheduled_at > b.scheduled_at ? -1 : 0; });

  // Per person. Only judged shifts (punched, or missed) count toward the rate;
  // upcoming/grace are not over yet and "entered" has nothing to judge.
  var people = {};
  rows.forEach(function (r) {
    var p = people[r.employee] = people[r.employee] || { employee: r.employee, shifts: 0, punched: 0, on_time: 0, late: 0, minutes_late: 0, worst: 0, no_punch: 0, entered: 0, timesheet_changed: 0, stores: {} };
    if (r.status === "upcoming" || r.status === "grace") return;
    p.shifts++;
    if (r.store) p.stores[r.store] = (p.stores[r.store] || 0) + 1;
    if (r.status === "on_time" || r.status === "late") p.punched++;
    if (r.status === "on_time") p.on_time++;
    if (r.status === "late") { p.late++; p.minutes_late += r.minutes_late; if (r.minutes_late > p.worst) p.worst = r.minutes_late; }
    if (r.status === "no_punch" || r.status === "not_clocked_in") p.no_punch++;
    if (r.status === "entered") p.entered++;
    if (r.timesheet_changed_by) p.timesheet_changed++;
  });
  var peopleList = Object.keys(people).map(function (k) { return people[k]; })
    .sort(function (a, b) { return b.late - a.late || b.minutes_late - a.minutes_late || a.employee.localeCompare(b.employee); });

  var totals = { shifts: 0, punched: 0, on_time: 0, late: 0, no_punch: 0, entered: 0, timesheet_changed: 0 };
  peopleList.forEach(function (p) { Object.keys(totals).forEach(function (k) { totals[k] += p[k]; }); });

  return {
    late_after_min: LATE_AFTER_MIN,
    rows: rows,
    people: peopleList,
    totals: totals,
    not_tracked: Object.keys(notTracked).map(function (k) { return notTracked[k]; }),
    unscheduled: unscheduled,
    not_clocked_in: rows.filter(function (r) { return r.status === "not_clocked_in"; }),
  };
}
