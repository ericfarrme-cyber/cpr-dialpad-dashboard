// Store operations rules (Matt, 2026-12-09). Pure functions and constants only;
// the routes fetch, this file decides.
//
// DUTIES are things a person holds on top of their role, so one person can be a
// store manager AND the inventory manager. They live on employee_records.duties.
export var DUTIES = {
  advanced_repair_manager: { label: "Advanced Repair Manager", short: "ARM" },
  inventory_manager: { label: "Inventory Manager", short: "Inventory" },
  // Matt, 2026-12-10: assignable like the other two, no extra permissions yet.
  device_technician: { label: "Device Technician", short: "Device Tech" },
};
export var DUTY_KEYS = Object.keys(DUTIES);

// EXPENSE CATEGORIES (Matt, 2026-12-10). The receipt reader picks one; the person
// logging it can change it.
export var EXPENSE_CATEGORIES = [
  { key: "cleaning", label: "General Cleaning Supplies" },
  { key: "repair_tools", label: "Repair Tools", hint: "screwdrivers, pry tools" },
  { key: "repair_equipment", label: "Repair Equipment", hint: "microfiber cloths, isopropyl alcohol" },
  { key: "soldering", label: "Soldering Tools/Consumables" },
  { key: "office", label: "General Office Supplies" },
  { key: "misc", label: "Miscellaneous" },
];
export var EXPENSE_CATEGORY_KEYS = EXPENSE_CATEGORIES.map(function (c) { return c.key; });

// WHO WORKS THE STORE'S TASKS (Matt, 2026-12-10): "Only employees assigned
// 'Manager' permissions or higher should see shrinkage/damage and be able to
// upload to the store's expense tracker." It is the dashboard ROLE that decides,
// not the Inventory Manager duty. Everyone else at the store sees the budget,
// what has been spent and what is left -- not how the budget was worked out.
export function isManagerOrAbove(role) { return role === "admin" || role === "manager"; }

// INVENTORY REPORT: damage + shrinkage screenshot, every two weeks.
export var INVENTORY_REPORT_EVERY_DAYS = 14;

// STORE EXPENSE BUDGET, from the store's net profit (Matt's table):
//   loses money or breaks even (under $500)  -> $100, essentials only
//   $501 - $3,500                            -> $200
//   $3,501 - $4,999                          -> $250
//   $5,000 and up                            -> $300
// Matt wrote "less than $500" and "$501-": exactly $500 falls between, and goes in
// the lower tier here. Not a target to spend -- the most a store can spend on
// supplies and tools in a month without the Area Manager or the Advanced Repair
// Manager approving it.
export var BUDGET_TIERS = [
  { upTo: 500, budget: 100, label: "Under $500 profit — essentials only" },
  { upTo: 3500, budget: 200, label: "$501 – $3,500 profit" },
  { upTo: 4999.99, budget: 250, label: "$3,501 – $4,999 profit" },
  { upTo: Infinity, budget: 300, label: "$5,000+ profit" },
];
export function budgetFor(netProfit) {
  if (netProfit === null || netProfit === undefined || !isFinite(netProfit)) return null;
  for (var i = 0; i < BUDGET_TIERS.length; i++) {
    if (netProfit <= BUDGET_TIERS[i].upTo) return BUDGET_TIERS[i];
  }
  return BUDGET_TIERS[BUDGET_TIERS.length - 1];
}

// The month whose P&L sets this month's budget: the last CLOSED month, i.e. the
// one before `ym`. Returns "YYYY-MM".
export function priorMonth(ym) {
  var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1;
  if (m < 1) { m = 12; y--; }
  return y + "-" + String(m).padStart(2, "0");
}

// Due state of the bi-weekly inventory report for one store.
// lastAt: ISO time of the latest report, or null. now: Date.
export function inventoryDue(lastAt, now) {
  var dayMs = 86400000;
  if (!lastAt) return { due_at: null, overdue: true, days_over: null, never: true };
  var due = new Date(new Date(lastAt).getTime() + INVENTORY_REPORT_EVERY_DAYS * dayMs);
  var over = Math.floor((now.getTime() - due.getTime()) / dayMs);
  return { due_at: due.toISOString(), overdue: now.getTime() > due.getTime(), days_over: over > 0 ? over : 0, never: false };
}

// Whether a new expense needs approval: spending it would take the month past the
// budget. `spent` excludes declined expenses.
export function needsApproval(spent, amount, budget) {
  if (budget === null || budget === undefined) return true;   // no budget known -> ask
  return spent + amount > budget + 0.005;
}
