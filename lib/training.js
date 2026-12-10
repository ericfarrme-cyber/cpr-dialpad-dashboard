// Technician training levels (Matt, 2026-12-10). Pure constants and rules; the
// coaching route decides who may read or change them.
//
// Who sees what (Matt):
//   everyone (Company Directory)  each technician's current level, so any store can
//                                 see who can take which repairs
//   the employee                  their own board-level training start date
//   admin + ARM only              promotion criteria, sign-offs, training notes
//
// This is an internal training label. It is not the person's position or offer.
export var LEVELS = [
  { level: 1, title: "Technician Trainee", scope: "Basic phone repairs only",
    about: ["Every new hire starts here for their first 3 months, regardless of prior experience.", "Does basic phone repairs only."],
    move_up: "Complete all corporate-required training modules (WISE, ATLAS and Assurant). The move to Level 2 cannot happen before the 3-month mark, even if the modules are finished early." },
  { level: 2, title: "Mobile Technician", scope: "Phone and tablet repairs",
    about: ["Has completed the 3-month Trainee period and all required training modules.", "Does phone and tablet repairs."],
    move_up: "Proficient in all phone and tablet repairs, and signed off by the Advanced Repair Manager, a store lead or the Area Manager." },
  { level: 3, title: "Device Technician", scope: "All phone and tablet repairs; training on computers and consoles",
    about: ["Proficient in all phone and tablet repairs.", "Training on and building familiarity with computer and console repairs."],
    move_up: "Begins board-level training. A technician stays at Level 3 until then." },
  { level: 4, title: "Board-Level Technician", scope: "Learning board-level soldering",
    about: ["Learning board-level soldering basics, trained directly by the ARM or a Senior Board-Level Technician.", "The employee can see the date they started board-level training."],
    move_up: "Proficient in HDMI port replacements and trace-level repairs and beyond, signed off by the ARM, a store lead or the Area Manager." },
  { level: 5, title: "Senior Board-Level Technician", scope: "In-depth board-level diagnosis, HDMI ports, IC replacements",
    about: ["Diagnoses board-level faults in depth, has extensive experience with HDMI ports, and is starting on IC replacements.", "The top level and open-ended. May train Level 4 technicians alongside the ARM."],
    move_up: null },
];

export function levelInfo(n) {
  for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].level === n) return LEVELS[i];
  return null;
}

export var TRAINEE_MONTHS = 3;

// The earliest date someone may move from Level 1 to Level 2: three calendar
// months after their start date. Returns "YYYY-MM-DD", or null if the start date
// is unknown (the move is then allowed and the screen says the check was skipped).
export function traineeEndsOn(startDate) {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  var y = +startDate.slice(0, 4), m = +startDate.slice(5, 7) - 1 + TRAINEE_MONTHS, d = +startDate.slice(8, 10);
  y += Math.floor(m / 12); m = m % 12;
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return y + "-" + String(m + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
}

// Check a level change. Returns null when allowed, or the reason it is not.
//   from, to      levels (from may be null: first time a level is set)
//   onDate        the sign-off date, YYYY-MM-DD
//   startDate     employee_records.start_date or null
//   boardStart    the board-level training start date being recorded, or null
export function levelChangeProblem(from, to, onDate, startDate, boardStart) {
  if (!(to >= 1 && to <= 5)) return "Pick a level from 1 to 5.";
  if (from === to) return "They are already at Level " + to + ".";
  if (from === 1 && to >= 2) {
    var ends = traineeEndsOn(startDate);
    if (ends && onDate < ends) return "Level 1 lasts at least " + TRAINEE_MONTHS + " months from the start date. The earliest move to Level 2 is " + ends + ".";
  }
  if (to >= 4 && !boardStart) return "Record the date board-level training started.";
  return null;
}
