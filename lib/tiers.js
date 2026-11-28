// Tier definitions — the ONE server-side copy.
//
// Moved here from tier-history/route.js (2026-11-28) because the Bonus Ledger
// now needs the same table to show a "pacing" tier for the running month, and
// a second copy is how two screens come to disagree about pay. Values are
// unchanged. MyPerformanceTab.js still carries its own client copy; keep the
// two in step.
export var TIER_THRESHOLDS = [
  { name: "Diamond",  min: 85, multiplier: 1.50, ptoPerMonth: 1 },
  { name: "Platinum", min: 70, multiplier: 1.50, ptoPerMonth: 0 },
  { name: "Gold",     min: 55, multiplier: 1.25, ptoPerMonth: 0 },
  { name: "Silver",   min: 40, multiplier: 1.00, ptoPerMonth: 0 },
  { name: "Bronze",   min: 0,  multiplier: 1.00, ptoPerMonth: 0 },
];

export function tierForScore(score) {
  score = score || 0;
  for (var i = 0; i < TIER_THRESHOLDS.length; i++) {
    if (score >= TIER_THRESHOLDS[i].min) return TIER_THRESHOLDS[i];
  }
  return TIER_THRESHOLDS[TIER_THRESHOLDS.length - 1];
}
