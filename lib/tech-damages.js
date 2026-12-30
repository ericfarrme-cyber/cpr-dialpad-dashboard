// Tech Damage Policy rules (Matt, "Tech Damage Policy" + "Damages", effective
// 2027-01-01; both in the Knowledge Hub). One copy, read by the route and the
// screens, so the review screen, the technician's view and any later pay rule
// cannot disagree about a bracket.
//
// TRACKING ONLY (Eric, 2026-12-30: "build it, tracking only for January"). Nothing
// here is applied to pay. PAY_EFFECT_FROM is when the bonus cut would start, and
// it stays null until Eric turns it on.

export var PAY_EFFECT_FROM = null;

// "Your damage costs for the month" -> Tech Bonus lost.
export var BRACKETS = [
  { from: 0, to: 150, lost: 0 },
  { from: 150, to: 200, lost: 33 },
  { from: 200, to: 250, lost: 75 },
  { from: 250, to: Infinity, lost: 100 },
];
export function bracketFor(total) {
  var t = Number(total) || 0;
  for (var i = 0; i < BRACKETS.length; i++) if (t >= BRACKETS[i].from && t < BRACKETS[i].to) return BRACKETS[i];
  return BRACKETS[BRACKETS.length - 1];
}
// Dollars left before the next step, or null at the top.
export function toNextStep(total) {
  var b = bracketFor(total);
  return b.to === Infinity ? null : Math.round((b.to - (Number(total) || 0)) * 100) / 100;
}

// "A small part, around $5, is added for a better customer experience" -> No.
// The automatic line is $6.00; the inventory manager can change any decision.
export var SMALL_PART_MAX = 6;

// Solder exception: board-level components used in a soldering repair are not a
// damage. RepairQ files console ports and chips under "Part - Game"; anything that
// says soldering or names a chip/IC counts too. A phone charge-port FLEX is a
// modular part, not board level, so it is deliberately not matched.
export function isSolderPart(itemType, name) {
  var t = String(itemType || ""), n = String(name || "");
  if (/soldering required|board[- ]level|\bIC\b|\bchip\b/i.test(n)) return true;
  if (/^Part - Game/i.test(t) && /HDMI|port connector|\bport\b|booster|retimer/i.test(n)) return true;
  return false;
}

// Reasons a damage does not count (the policy's own list, plus "not a tech damage"
// for stockroom breakage such as a dropped box of screen protectors).
export var EXCLUDE_REASONS = {
  solder: "Solder exception (board-level part)",
  small_part: "Small part, around $5",
  rma: "Defective part — RMA",
  not_tech: "Not a technician damage",
  customer_paid: "Customer paid for the part",
  other: "Other",
};

// The automatic first pass. Returns the fields to set on a NEW row only; a row a
// person has decided is never touched again by a sweep.
//   actor      resolved name of whoever marked the part Damaged in RepairQ
//   repairer   resolved name on the ticket's repair line (ticket_grades), if graded
// Roster people a RepairQ note names ("damaged by Luke on install", "putting as
// damage under Alec"). Whole words only, from first name, last name and aliases of
// 4+ letters: the roster's aliases include everyday words ("And" for Andrew,
// "Parent" for Alyssa) that would name someone in almost every note.
var NOTE_STOP = { parent: 1, long: 1 };
export function noteNames(note, roster) {
  var text = " " + String(note || "").toLowerCase().replace(/[^a-z]+/g, " ") + " ";
  if (!text.trim()) return [];
  var out = [];
  (roster || []).forEach(function (p) {
    if (!p || !p.name) return;
    var keys = String(p.name).toLowerCase().split(/\s+/).concat((p.aliases || []).map(function (a) { return String(a || "").toLowerCase(); }));
    var hit = keys.some(function (k) {
      k = k.replace(/[^a-z]+/g, " ").trim();
      if (k.length < 4 || NOTE_STOP[k] || /\s/.test(k)) return false;
      return text.indexOf(" " + k + " ") >= 0;
    });
    if (hit && out.indexOf(p.name) < 0) out.push(p.name);
  });
  return out;
}

// First pass on a freshly imported part. ctx: { named: roster names in the note,
// eligible: function(name) -> on the tech bonus }. Only clear cases are decided;
// everything else is a suggestion for the inventory manager.
export function autoDecide(row, actor, repairer, ctx) {
  ctx = ctx || {};
  var eligible = ctx.eligible || function () { return true; };
  var named = (ctx.named || []).filter(function (n) { return n !== actor; });
  var namedOne = named.length === 1 ? named[0] : null;
  // Who to suggest: a person the note names beats the marker; a marker who isn't
  // on the tech bonus (the area manager damages parts out for the stores) gives way
  // to the ticket's repairer.
  var suggest = namedOne || (actor && eligible(actor) ? actor : null) || (repairer && eligible(repairer) ? repairer : null);
  var cost = Number(row.cost) || 0;
  if (isSolderPart(row.item_type, row.catalog_item)) return { decision: "excluded", exclude_reason: "solder", technician: suggest, decided_by: "auto" };
  if (cost <= SMALL_PART_MAX) return { decision: "excluded", exclude_reason: "small_part", technician: suggest, decided_by: "auto" };
  if (/^Accessory/i.test(String(row.item_type || ""))) return { decision: null, technician: suggest, decided_by: null };
  if (!actor) return { decision: null, technician: null, decided_by: null };
  // The note names someone else: the inventory manager confirms.
  if (named.length) return { decision: null, technician: namedOne, decided_by: null };
  // Marked by someone not on the tech bonus: who caused it is the manager's call.
  if (!eligible(actor)) return { decision: null, technician: suggest, decided_by: null };
  // Two people on the ticket: "the damage counts for whoever caused it". RepairQ
  // only says who marked it, so a disagreement goes to the inventory manager.
  if (repairer && repairer !== actor) return { decision: null, technician: null, decided_by: null };
  return { decision: "counts", technician: actor, decided_by: "auto" };
}

// RepairQ change-log time, "12/2/26, 1:09 PM" -> { date: "2026-12-02", time: "1:09 PM" }.
export function parseRqTime(s) {
  var m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s*(\d{1,2}:\d{2}\s*[AP]M)?/i);
  if (!m) return { date: null, time: null };
  var y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return { date: y + "-" + String(m[1]).padStart(2, "0") + "-" + String(m[2]).padStart(2, "0"), time: m[4] ? m[4].replace(/\s+/g, " ").toUpperCase() : null };
}

// The dispute window: 3 days after totals are shared.
export var DISPUTE_DAYS = 3;
export function disputeOpen(sharedAt, now) {
  if (!sharedAt) return false;
  return (now || new Date()) - new Date(sharedAt) <= DISPUTE_DAYS * 86400000;
}

// Per-technician totals from decided rows. Only "counts" rows add up.
export function totalsByTech(rows) {
  var by = {};
  (rows || []).forEach(function (r) {
    if (!r.technician) return;
    var o = by[r.technician] || (by[r.technician] = { technician: r.technician, counted: 0, counted_n: 0, excluded: 0, excluded_n: 0, pending_n: 0, pending: 0 });
    var c = Number(r.cost) || 0;
    if (r.decision === "counts") { o.counted += c; o.counted_n++; }
    else if (r.decision === "excluded") { o.excluded += c; o.excluded_n++; }
    else { o.pending += c; o.pending_n++; }
  });
  return Object.keys(by).map(function (k) {
    var o = by[k];
    o.counted = Math.round(o.counted * 100) / 100; o.excluded = Math.round(o.excluded * 100) / 100; o.pending = Math.round(o.pending * 100) / 100;
    var b = bracketFor(o.counted);
    o.bracket_lost = b.lost; o.to_next = toNextStep(o.counted);
    return o;
  }).sort(function (a, b) { return b.counted - a.counted || a.technician.localeCompare(b.technician); });
}
