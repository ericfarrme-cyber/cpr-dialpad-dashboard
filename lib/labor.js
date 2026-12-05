// Labor cost per store per day, from the payroll Eric uploads. Pure functions
// only -- app/api/dialpad/labor fetches, this file decides. PAYROLL-SENSITIVE
// (reads employee_shifts and payroll figures); signed off by Eric 2026-12-05.
//
// THE SOURCE IS THE PAYROLL, NOT A WAGE. Each payroll_lines row is one
// person's Total Expense (pay + employer liability) for one pay period, kept
// when the payroll PDF was applied to the P&L. Matt asked for "wage + about
// $1/hr for tax and insurance"; the payroll already holds the real figure.
//
// HOW A PERSON'S COST LANDS ON A DAY -- the same rule the import used to split
// it across stores, so the two cannot disagree:
//   schedule     -> across their WhenIWork shifts in the pay period, by hours.
//                   Summed over the period, each store gets exactly what the
//                   import put on the P&L for it.
//   area_manager -> evenly over the period's days, 1/5 to each store and 2/5
//                   to corporate (corporate is reported, never in a store).
//   roster       -> evenly over the period's days, at their roster store.
//   unassigned   -> on no store; reported as unallocated.
//
// AFTER THE LAST UPLOADED PAY PERIOD the cost is ESTIMATED from that period:
// a scheduled person at their cost per scheduled hour, the area manager and
// roster people at their cost per day. Every estimated figure is flagged.
// A scheduled person who was not on that payroll (a new hire) has hours and
// no cost; they are listed, never priced at zero silently.
// Days before the first uploaded pay period have no labor cost at all.
export var STORE_KEYS = ["fishers", "bloomington", "indianapolis"];

export function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dayList(from, to) {
  var out = [], d = from, guard = 0;
  while (d <= to && guard++ < 800) { out.push(d); d = addDays(d, 1); }
  return out;
}
function r2(n) { return Math.round(n * 100) / 100; }
function key(s) { return String(s || "").toLowerCase().trim(); }

// lines:  payroll_lines rows
// shifts: employee_shifts rows {date, store, hours, employee_name} covering
//         every pay period used, plus [from, to]
// sales:  {store: {date: {revenue, gp, tickets}}}
// pnl:    {pnl_period: {store: payroll}} as saved on the P&L (for the check)
export function buildLabor(opts) {
  var from = opts.from, to = opts.to;
  var days = dayList(from, to);
  var inRange = {}; days.forEach(function (d) { inRange[d] = true; });

  // cell[date][store] = { labor, est_labor, hours }
  var cell = {};
  days.forEach(function (d) {
    cell[d] = { corporate: 0, corporate_est: 0 };
    STORE_KEYS.forEach(function (s) { cell[d][s] = { labor: 0, est_labor: 0, hours: 0 }; });
  });

  // Shifts by person (lowercase name) and by day.
  var shiftsBy = {};
  var displayName = {};
  (opts.shifts || []).forEach(function (s) {
    var h = parseFloat(s.hours);
    if (!s.store || STORE_KEYS.indexOf(s.store) < 0 || !(h > 0)) return;
    var k = key(s.employee_name);
    displayName[k] = s.employee_name;
    (shiftsBy[k] = shiftsBy[k] || []).push({ date: s.date, store: s.store, hours: h });
    if (inRange[s.date]) cell[s.date][s.store].hours += h;
  });
  function shiftsIn(k, a, b) { return (shiftsBy[k] || []).filter(function (s) { return s.date >= a && s.date <= b; }); }

  // Pay periods, oldest first.
  var periods = {};
  (opts.lines || []).forEach(function (l) {
    var pk = l.pnl_period;
    var p = periods[pk] = periods[pk] || { pnl_period: pk, start: l.pay_period_start, end: l.pay_period_end, lines: [] };
    p.lines.push(l);
  });
  var plist = Object.keys(periods).map(function (k) { return periods[k]; }).sort(function (a, b) { return a.end < b.end ? -1 : 1; });

  var periodOut = [];
  var unallocated = 0;
  plist.forEach(function (p) {
    var pdays = dayList(p.start, p.end);
    var alloc = { fishers: 0, bloomington: 0, indianapolis: 0, corporate: 0 };
    var unassigned = 0;
    p.lines.forEach(function (l) {
      var exp = Number(l.total_expense) || 0;
      if (l.method === "schedule") {
        var sh = shiftsIn(key(l.shift_name || l.employee), p.start, p.end);
        var S = sh.reduce(function (a, s) { return a + s.hours; }, 0);
        if (S > 0) {
          sh.forEach(function (s) {
            var c = exp * s.hours / S;
            alloc[s.store] += c;
            if (inRange[s.date]) cell[s.date][s.store].labor += c;
          });
          return;
        }
        // The schedule the import split by is no longer there: spread over the
        // period at the stores it was split to, and say so.
        var sp = l.split || {};
        STORE_KEYS.forEach(function (st) {
          var amt = Number(sp[st]) || 0; if (!amt) return;
          alloc[st] += amt;
          pdays.forEach(function (d) { if (inRange[d]) cell[d][st].labor += amt / pdays.length; });
        });
        p.schedule_missing = (p.schedule_missing || 0) + 1;
        return;
      }
      if (l.method === "area_manager") {
        var perDay = exp / pdays.length;
        STORE_KEYS.forEach(function (st) { alloc[st] += exp / 5; });
        alloc.corporate += exp * 2 / 5;
        pdays.forEach(function (d) {
          if (!inRange[d]) return;
          STORE_KEYS.forEach(function (st) { cell[d][st].labor += perDay / 5; });
          cell[d].corporate += perDay * 2 / 5;
        });
        return;
      }
      if (l.method === "roster" && STORE_KEYS.indexOf(l.roster_store) >= 0) {
        alloc[l.roster_store] += exp;
        pdays.forEach(function (d) { if (inRange[d]) cell[d][l.roster_store].labor += exp / pdays.length; });
        return;
      }
      unassigned += exp;
      unallocated += exp;
    });
    var pnl = (opts.pnl || {})[p.pnl_period] || null;
    periodOut.push({
      pnl_period: p.pnl_period, start: p.start, end: p.end, people: p.lines.length,
      total: r2(p.lines.reduce(function (a, l) { return a + (Number(l.total_expense) || 0); }, 0)),
      allocated: { fishers: r2(alloc.fishers), bloomington: r2(alloc.bloomington), indianapolis: r2(alloc.indianapolis), corporate: r2(alloc.corporate) },
      unassigned: r2(unassigned),
      pnl_payroll: pnl,
      schedule_missing: p.schedule_missing || 0,
    });
  });

  // Estimates after the last uploaded period, from that period's rates.
  var last = plist.length ? plist[plist.length - 1] : null;
  var first = plist.length ? plist[0] : null;
  var estFrom = last ? addDays(last.end, 1) : null;
  var unpriced = {};
  if (last && estFrom <= to) {
    var lastDays = dayList(last.start, last.end).length;
    var priced = {};
    last.lines.forEach(function (l) {
      var exp = Number(l.total_expense) || 0;
      if (l.method === "schedule") {
        var k = key(l.shift_name || l.employee);
        var S = shiftsIn(k, last.start, last.end).reduce(function (a, s) { return a + s.hours; }, 0);
        if (!(S > 0)) return;
        priced[k] = true;
        shiftsIn(k, estFrom > from ? estFrom : from, to).forEach(function (s) {
          cell[s.date][s.store].est_labor += exp / S * s.hours;
        });
      } else if (l.method === "area_manager" || (l.method === "roster" && STORE_KEYS.indexOf(l.roster_store) >= 0)) {
        if (l.shift_name) priced[key(l.shift_name)] = true;
        priced[key(l.employee)] = true;
        var perDay = exp / lastDays;
        days.forEach(function (d) {
          if (d < estFrom) return;
          if (l.method === "area_manager") {
            STORE_KEYS.forEach(function (st) { cell[d][st].est_labor += perDay / 5; });
            cell[d].corporate_est += perDay * 2 / 5;
          } else cell[d][l.roster_store].est_labor += perDay;
        });
      }
    });
    Object.keys(shiftsBy).forEach(function (k) {
      if (priced[k]) return;
      shiftsIn(k, estFrom > from ? estFrom : from, to).forEach(function (s) {
        unpriced[k] = unpriced[k] || { employee: displayName[k] || k, hours: 0, days: 0 };
        unpriced[k].hours += s.hours; unpriced[k].days++;
      });
    });
  }

  // A day inside no uploaded pay period (before the first, or a gap between
  // two) has no labor figure -- null, never 0.
  var covered = {};
  plist.forEach(function (p) { dayList(p.start, p.end).forEach(function (d) { covered[d] = true; }); });
  var sales = opts.sales || {};
  var outDays = days.map(function (d) {
    var row = { date: d, corporate: Math.round((cell[d].corporate + cell[d].corporate_est) * 10000) / 10000, stores: {} };
    var basis = estFrom && d >= estFrom ? "estimated" : covered[d] ? "payroll" : "none";
    row.basis = basis;
    STORE_KEYS.forEach(function (st) {
      var c = cell[d][st];
      var sv = (sales[st] || {})[d] || { revenue: 0, gp: 0, tickets: 0 };
      row.stores[st] = {
        // 4 places, not 2: a pay period spread over 31 days and rounded to the
        // cent per day drifts by up to ~15 cents from the P&L figure.
        labor: basis === "none" ? null : Math.round((c.labor + c.est_labor) * 10000) / 10000,
        hours: r2(c.hours),
        revenue: r2(sv.revenue), gp: r2(sv.gp), tickets: sv.tickets,
      };
    });
    return row;
  });

  // Cost per payroll hour, per person, per pay period (admin screen only).
  var people = [];
  plist.forEach(function (p) {
    p.lines.forEach(function (l) {
      var exp = Number(l.total_expense) || 0, hrs = Number(l.hours) || 0;
      people.push({ employee: l.employee, pnl_period: p.pnl_period, method: l.method, hours: r2(hrs), total_expense: r2(exp), per_hour: hrs > 0 ? r2(exp / hrs) : null });
    });
  });

  return {
    days: outDays,
    periods: periodOut,
    people: people,
    coverage: {
      first_payroll_day: first ? first.start : null,
      last_payroll_day: last ? last.end : null,
      estimated_from: estFrom && estFrom <= to ? (estFrom > from ? estFrom : from) : null,
      estimated_basis: last ? last.pnl_period : null,
      unpriced: Object.keys(unpriced).map(function (k) { var u = unpriced[k]; u.hours = r2(u.hours); return u; }),
      unallocated: r2(unallocated),
    },
  };
}
