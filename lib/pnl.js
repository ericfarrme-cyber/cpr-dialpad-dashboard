// Net profit for one store-month, from a `profitability` row. The ONE copy: the P&L
// statement, its trend chart and the store expense budget all call this, so they
// cannot disagree about what a store made. Moved here from ProfitabilityTab.js
// (2026-12-09) so a server route can use it; that file re-exports it unchanged.
// Exported so the trend chart runs the SAME arithmetic as the statement below.
// Two implementations of net profit would drift, and the chart would quietly
// disagree with the table it sits above.
export function compute(r) {
  if (!r) r = {};
  var g = function(k) { return parseFloat(r[k]) || 0; };

  // Revenue by category
  var accyRev = g("accessory_revenue"), accyCogs = g("accessory_cogs");
  var devRev = g("device_revenue"), devCogs = g("device_cogs");
  var repRev = g("repair_revenue"), repCogs = g("repair_cogs");
  var partsRev = g("parts_revenue"), partsCogs = g("parts_cogs");
  var svcRev = g("services_revenue"), svcCogs = g("services_cogs");
  var promoRev = g("promotions_revenue"), promoCogs = g("promotions_cogs");

  var grossRev = accyRev + devRev + repRev + partsRev + svcRev + promoRev;
  var totalCogs = accyCogs + devCogs + repCogs + partsCogs + svcCogs + promoCogs;
  var grossProfit = grossRev - totalCogs;
  var gpm = grossRev > 0 ? grossProfit / grossRev : 0;

  // Expenses
  var rent = g("rent");
  var payroll = g("payroll");
  var corporateOverhead = g("corporate_overhead");
  var areaMgrExpenses = g("area_manager_expenses");
  var internet = g("internet_security"), electric = g("electric"), gas = g("gas_parking"), voip = g("voip");
  var utilities = internet + electric + gas + voip;
  var mktDigital = g("marketing_digital"), mktLocal = g("marketing_local");
  var marketing = mktDigital + mktLocal;
  var storeBudget = g("store_budget");
  var damaged = g("damaged"), shrinkage = g("shrinkage"), voided = g("voided");
  var controllables = damaged + shrinkage + voided;
  var kbb = g("kbb_charges"), tips = g("tips"), ccFee = g("cc_fee_diff");
  var otherExpenses = kbb + tips + ccFee + storeBudget;
  var totalExpenses = rent + payroll + corporateOverhead + areaMgrExpenses + utilities + marketing + storeBudget + controllables + kbb + tips + ccFee;

  // Fees
  var royaltyRate = g("royalty_rate") || 0.05;
  var royalties = grossRev * royaltyRate;
  var adFee = g("cpr_ad_fee") || 285;
  var techFee = g("cpr_tech_fee") || 95;
  var totalFees = royalties + adFee + techFee;

  var profitLessFees = grossProfit - totalFees;

  // Other Income — non-operating revenue (Fieldprint fingerprinting payouts, etc.)
  // Adds to Net Profit but does NOT affect Gross Profit, GPM, or category margins.
  // Therefore commissions, scorecards, and ROI models are unaffected.
  var fieldprintPayout = g("fieldprint_payout");
  // LCD credits are a manufacturer credit — income, not an expense. Until 2026-09-10
  // this was summed into totalExpenses, so entering a $500 credit moved net profit
  // DOWN $500 instead of up. Nothing had ever been entered, so no month was restated.
  var lcdCredits = g("lcd_credits");
  var otherIncome = fieldprintPayout + lcdCredits;

  var netProfit = profitLessFees - totalExpenses + otherIncome;
  var netMargin = grossRev > 0 ? netProfit / grossRev : 0;

  // Labor
  var hours = g("hours_worked");
  var revPerHour = hours > 0 ? grossRev / hours : 0;
  var profPerHour = hours > 0 ? grossProfit / hours : 0;

  return {
    accyRev: accyRev, accyCogs: accyCogs, accyProfit: accyRev - accyCogs, accyGpm: accyRev > 0 ? (accyRev - accyCogs) / accyRev : 0,
    devRev: devRev, devCogs: devCogs, repRev: repRev, repCogs: repCogs,
    partsRev: partsRev, partsCogs: partsCogs, svcRev: svcRev, svcCogs: svcCogs,
    promoRev: promoRev, promoCogs: promoCogs,
    repProfit: repRev - repCogs, repGpm: repRev > 0 ? (repRev - repCogs) / repRev : 0,
    grossRev: grossRev, totalCogs: totalCogs, grossProfit: grossProfit, gpm: gpm,
    rent: rent, payroll: payroll, corporateOverhead: corporateOverhead, areaMgrExpenses: areaMgrExpenses, utilities: utilities, marketing: marketing,
    controllables: controllables, otherExpenses: otherExpenses, totalExpenses: totalExpenses,
    royalties: royalties, adFee: adFee, techFee: techFee, totalFees: totalFees,
    profitLessFees: profitLessFees, netProfit: netProfit, netMargin: netMargin,
    fieldprintPayout: fieldprintPayout, lcdCredits: lcdCredits, otherIncome: otherIncome,
    hours: hours, revPerHour: revPerHour, profPerHour: profPerHour,
    storeBudget: storeBudget, kbb: kbb, tips: tips, ccFee: ccFee,
    damaged: damaged, shrinkage: shrinkage, voided: voided,
  };
}

