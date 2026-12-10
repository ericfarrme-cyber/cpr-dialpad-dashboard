// Bonus ledger — every bonus program in one place, per person, per month.
//
// WHY THIS EXISTS: three bonus programs run at once (tier streak, answer rate,
// Google reviews) and only ONE of them had any record of being paid. A streak
// award or a PTO day could be earned and never noticed. Eric, 2026-10-01:
// "I don't want to miss payment on somebody's streak or miss a PTO day for
// someone."
//
// ── THE PAYMENT LEDGER ──────────────────────────────────────────────────────
// `tier_celebrations` is the ledger for ALL programs, not just tier streaks.
// Its shape already fits (employee, store, event_period, amount, unit,
// bonus_paid_at) and it carries a unique index on
// (employee_name, store, event_period, event_type), so every write here is an
// idempotent upsert. New event types this route owns:
//
//   answer_rate   — the monthly answer-rate bonus ($100/$75/$50)
//   review_bonus  — the Google review bonus ($5/employee per review over 10,
//                   plus $5/employee per photo review)
//
// The tier types (gold_streak / platinum_streak / tier_up / diamond_plaque) are
// still written by tier-history/route.js and only READ here. Nothing in this
// route recomputes a tier award — it would be a second source of truth for the
// same dollars. `celebration_queue` in tier-history filters to the tier types
// so the AdminTab queue is unchanged by the rows added here.
//
// ── WHAT IS OWED vs WHAT IS UNRECORDED ──────────────────────────────────────
// An amount with no ledger row is reported as "no payment recorded", NEVER as
// "unpaid". Eric has been paying answer-rate bonuses by hand for months with
// nothing writing it down; calling those unpaid would invent a debt. He marks
// them, and from then on the ledger is the record.
//
// ── EVERY PROGRAM REPORTS ITS OWN DATA STATUS ───────────────────────────────
// A program with no data returns status "no_data" with the reason, not $0.
// A $0 that means "nothing earned" and a $0 that means "nobody entered the
// numbers" are different facts and this route never merges them. (June 2026.)
//
// GET  ?action=month&period=YYYY-MM     one month, every person, every program
// GET  ?action=outstanding&months=6     everything unpaid/unrecorded, all months
// GET  ?action=statement&period=YYYY-MM the monthly note, as text
// POST  mark_paid / unmark_paid / record_payment / mark_month_paid
import { NextResponse } from "next/server";
import { internalRequest } from "@/lib/route-gate";
import { loadCreditDecisions } from "@/lib/review-decisions";
import { supabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { GET as answerRateGET } from "../answer-rate-bonus/route";
import { GET as salesGET } from "../sales/route";
import { GET as scorecardGET } from "../scorecard/route";
import { tierForScore } from "@/lib/tiers";
import { cleaningCommissionApplies, NON_PHONE_BONUS_EMPLOYEE } from "@/lib/commission-rules";
import { GET as trafficGET } from "../advanced-repair-traffic/route";
import { GET as advancedGET } from "../../advanced-repairs/route";
import { buildResolver, resolveName } from "@/lib/roster-resolver";

export const dynamic = "force-dynamic";

// Tier awards are owned by tier-history. Listed here only so this route can
// tell them apart from the rows it writes itself.
var TIER_EVENT_TYPES = ["tier_up", "gold_streak", "platinum_streak", "diamond_plaque"];
// A plaque is keyed on the YEAR, not a month, so it never matches a monthly
// period filter. It is pulled separately or it would never appear at all.
var YEAR_EVENT_TYPES = ["diamond_plaque"];
// `non_phone` is the advanced / non-phone volume bonus. It is recorded by hand
// rather than computed, deliberately: the two candidate bases disagree by four
// to five times — the advanced-repair log puts September non-phone profit at
// $4,586, while ticket device categories put it at $17,359 excluding the
// uncategorised bucket and $22,287 including it. A formula over numbers that
// far apart would be a guess wearing a decimal point, so Eric sets the figure
// per month until the category diagnostic (open item 11) settles the base.
import {
  TIERS, tierFor, storeGainsByMonth, creditRowsFor, REVIEW_BONUS_FIRST_PERIOD, reviewBonusApplies, STORE_TIER_PAYS,
  penaltyFactor, dedupeListings,
} from "@/lib/review-bonus";

var OWNED_EVENT_TYPES = ["answer_rate", "review_bonus", "diamond_pto", "non_phone", "manual"];

// ⚠ THE OLD RULE LIVED HERE AND IT WAS WRONG.
// This file computed $5 per review above 10 plus $5 per photo review, read
// out of `google_reviews` — a hand-entered table holding four rows whose
// newest is August 2026. That rule was superseded on 2026-10-30 and removed
// from My Reviews on 2026-11-03 (CONTEXT § 10aw), but THIS is the screen the
// money is actually paid from, so it was the copy that mattered most and the
// last one found. It paid nothing only because nobody had typed a row into
// that dead table; one entry would have paid the wrong rule.
// The rule now comes from lib/review-bonus.js, which the Reviews tab and a
// technician's own page already use. One definition, three consumers.
var REVIEW_FLOOR = TIERS[0].at;

var STORE_KEYS = ["fishers", "bloomington", "indianapolis"];

function cors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}
function json(d, s) { return NextResponse.json(d, { status: s || 200, headers: cors() }); }
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors() }); }

// Vercel serverless functions cannot reliably HTTP-call themselves (CLAUDE.md),
// so the answer-rate handler is invoked in-process. It reads only request.url.
async function callRouteHandler(handler, path) {
  var res = await handler(internalRequest(path));
  return await res.json();
}

function currentPeriod() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function priorPeriod(period, n) {
  if (n === undefined || n === null) n = 1;
  var parts = String(period).split("-");
  var y = parseInt(parts[0], 10);
  var m = parseInt(parts[1], 10) - 1 - n;
  while (m < 0) { m += 12; y -= 1; }
  return y + "-" + String(m + 1).padStart(2, "0");
}

function monthLabel(period) {
  var names = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var p = String(period).split("-");
  return (names[parseInt(p[1], 10) - 1] || p[1]) + " " + p[0];
}

function money(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function tierRank(t) {
  var r = { Bronze: 0, Silver: 1, Gold: 2, Platinum: 3, Diamond: 4 };
  return r[t] != null ? r[t] : 0;
}

// ── Streak math ─────────────────────────────────────────────────────────────
// Counts consecutive months at a tier or better, working backwards from
// `upTo`. A gap in the months breaks the streak — a missing month is not a
// silent pass.
//
// ⚠ This counts the PERSON, across stores. tier-history's own streak query
// filters on store, so a transfer restarts the count there (Luke Stirling moved
// Bloomington → Indianapolis in September 2026). The two numbers are both
// returned so the difference is visible instead of quietly costing someone
// $100. Which one pays is Eric's call — this route does not decide it.
function streakAt(rows, upTo, minTier) {
  var byPeriod = {};
  (rows || []).forEach(function(r) {
    // Keep the best tier if a person somehow has two rows for one month
    // (one per store after a transfer).
    var cur = byPeriod[r.period];
    if (!cur || tierRank(r.tier) > tierRank(cur.tier)) byPeriod[r.period] = r;
  });
  var n = 0, p = upTo;
  while (byPeriod[p] && tierRank(byPeriod[p].tier) >= tierRank(minTier)) {
    n++;
    p = priorPeriod(p, 1);
  }
  return n;
}

function awardProgress(months) {
  // $100 per completed run of 3; recurring at 6, 9, 12 (Eric, 2026-08-31).
  var completed = Math.floor(months / 3);
  var into = months % 3;
  return {
    months: months,
    completed_runs: completed,
    months_into_run: into,
    months_to_next: months === 0 ? 3 : 3 - into,
    awards_at_next: completed + 1,
  };
}

// ── Google review bonus for a period ────────────────────────────────────────
// Returns per-store per-employee dollars, or a no_data reason. `google_reviews`
// is hand-entered and sparse — 4 rows in the whole table as of 2026-10-01 — so
// "nothing entered" is the common case and must not read as "nothing earned".
function reviewBonusForPeriod(ctx, period) {
  var listings = ctx.listings || [];
  var lById = {}; listings.forEach(function(l) { lById[l.id] = l; });

  // Latest snapshot per listing = the page's review total today. Used only to
  // decide whether a page is still "thin" (worth the $20 named credit), which
  // is a question about the whole page, not about this month.
  // Snapshots arrive NEWEST FIRST, so the first one seen per listing is the
  // current total -- same as ?action=credits.
  var totalById = {};
  (ctx.snapshots || []).forEach(function(sn) {
    if (totalById[sn.listing_id] === undefined) totalById[sn.listing_id] = sn.total_reviews;
  });

  var gains = storeGainsByMonth(ctx.snapshots || [], listings);
  var items = ctx.reviewItems || [];
  var rows = creditRowsFor(items, lById, totalById, ctx.roster || [], gains, ctx.creditDecisions ? ctx.creditDecisions.map : null);

  // ── the store tier, after the 1-star deduction ──
  var byStore = {};
  STORE_KEYS.forEach(function(st) {
    var g = gains[st + "|" + period] || null;
    var gained = g ? g.gained : null;
    var tier = gained === null ? null : tierFor(gained);
    var inEffect = reviewBonusApplies(period);
    var before = (tier && inEffect) ? tier.pays : 0;
    // A 1-star docks the month it was POSTED in and no other.
    var bad = rows.filter(function(r) {
      return r.store === st && r.period === period && r.rating === 1;
    }).length;
    var factor = penaltyFactor(bad);
    byStore[st] = {
      store: st,
      reviews_this_month: gained,
      complete: g ? g.complete !== false : false,
      pages_without_baseline: g ? (g.pages_without_baseline || 0) : null,
      floor: REVIEW_FLOOR,
      one_star: bad,
      tier_pays_before_penalty: money(before),
      // BOTH figures travel. A single number cannot tell "missed the
      // threshold" from "reached it and was docked", and those are two
      // different conversations with a store manager.
      per_employee: money(before * factor),
      penalty_applied: bad > 0 && before > 0,
      penalty_pending: STORE_TIER_PAYS && bad > 0 && before === 0,
      basis: !inEffect
        ? "the review bonus starts " + REVIEW_BONUS_FIRST_PERIOD + "; " + period + " is not eligible"
        : gained === null
        ? "no pre-month reading, so " + st + "'s " + period + " count is not knowable"
        : gained + " reviews in " + period + (tier ? (STORE_TIER_PAYS ? " \u2014 tier $" + before : " \u2014 floor reached, named credits pay") : " \u2014 under the " + REVIEW_FLOOR + " floor")
          + (bad > 0 ? " \u2014 " + bad + " one-star, tier \u00d7" + factor : ""),
    };
  });

  // ── named credits, per person ──
  // These follow the PERSON, not the store (Duncan works three), so they are
  // summed by name across every page and added to that person's row.
  var namedByPerson = {};
  // Credits held because the store has not reached the floor yet: no money,
  // but the ledger says what they become the moment it does (CONTEXT § 10ay).
  var namedHeldByPerson = {};
  // Credits the store floor has released but no manager has confirmed yet.
  var namedAwaitingByPerson = {};
  rows.forEach(function(r) {
    if (r.period !== period) return;
    (r.proposed_credits || []).forEach(function(c) {
      if (c.held_for === "confirmation") {
        var ak = c.name;
        namedAwaitingByPerson[ak] = namedAwaitingByPerson[ak] || { name: ak, amount: 0, count: 0 };
        namedAwaitingByPerson[ak].amount = money(namedAwaitingByPerson[ak].amount + c.amount_awaiting_confirmation);
        namedAwaitingByPerson[ak].count += 1;
      }
      if (c.held_for === "floor") {
        var hk = c.name;
        namedHeldByPerson[hk] = namedHeldByPerson[hk] || { name: hk, amount: 0, count: 0 };
        namedHeldByPerson[hk].amount = money(namedHeldByPerson[hk].amount + c.amount_if_floor_met);
        namedHeldByPerson[hk].count += 1;
      }
      if (!c.amount) return;
      var k = c.name;
      namedByPerson[k] = namedByPerson[k] || { name: k, amount: 0, count: 0, pages: {} };
      namedByPerson[k].amount = money(namedByPerson[k].amount + c.amount);
      namedByPerson[k].count += 1;
      namedByPerson[k].pages[r.listing_label || r.listing_type || "?"] = true;
    });
  });

  return { byStore: byStore, namedByPerson: namedByPerson, namedHeldByPerson: namedHeldByPerson, namedAwaitingByPerson: namedAwaitingByPerson, rows: rows };
}

// ── Shared loader: everything one period needs ──────────────────────────────
async function loadPeriod(period) {
  var out = { period: period, programs: {} };

  // Roster first — it decides who appears at all, and bonus_eligible decides
  // who can be paid. Never the `role` label (a rename must not restore pay).
  var rosterRes = await supabase
    .from("employee_roster")
    .select("name, store, role, active, bonus_eligible")
    .eq("active", true)
    .order("name");
  if (rosterRes.error) throw new Error("Roster load failed: " + rosterRes.error.message);
  out.roster = rosterRes.data || [];

  // Tier history — all of it, for streak math across stores.
  var histRes = await supabase
    .from("employee_tier_history")
    .select("employee_name, store, period, overall_score, tier, multiplier, base_commission, tier_bonus, total_commission, pto_earned")
    .order("period", { ascending: true })
    .order("employee_name", { ascending: true });
  if (histRes.error) throw new Error("Tier history load failed: " + histRes.error.message);
  out.history = histRes.data || [];

  // The ledger.
  var ledgerRes = await supabase
    .from("tier_celebrations")
    .select("*")
    .order("event_period", { ascending: true })
    .order("id", { ascending: true });
  if (ledgerRes.error) throw new Error("Ledger load failed: " + ledgerRes.error.message);
  out.ledger = ledgerRes.data || [];

  // Commission rates. Read here rather than from the sales route's flattened
  // `rates`, because that object includes rows with enabled = false
  // (phone_repair_premium, accessory_gp_rate_alt, cleaning_gp_rate) and paying
  // a disabled rate is a payroll error.
  var cfgRes = await supabase.from("commission_config").select("config_key, config_value, label, enabled");
  if (cfgRes.error) throw new Error("commission_config load failed: " + cfgRes.error.message);
  out.config = {};
  out.configDisabled = {};
  (cfgRes.data || []).forEach(function(c) {
    if (c.enabled === false) { out.configDisabled[c.config_key] = c; return; }
    out.config[c.config_key] = { value: parseFloat(c.config_value), label: c.label || null };
  });

  // Google reviews — the three tables the tracking screens read, NOT the dead
  // `google_reviews` sheet. Counts are a subtraction between snapshots, which
  // is the one figure Google reports exactly, so nothing here is hand-entered
  // and the ledger cannot drift from what the Reviews tab shows.
  // Mirrors ?action=credits exactly, field for field, so the ledger and the
  // manager's queue cannot read different rows.
  var lRes = await supabase.from("google_listings").select("id,store,listing_type,label,is_ours,place_id");
  if (lRes.error) throw new Error("Google listings load failed: " + lRes.error.message);
  var ded = dedupeListings(lRes.data || []);
  out.listings = ded.listings || [];
  out.listings_dropped = ded.dropped || 0;

  var snRes = await supabase
    .from("google_review_snapshots")
    .select("listing_id,captured_on,total_reviews")
    .order("captured_on", { ascending: false }).limit(5000);
  if (snRes.error) throw new Error("Review snapshots load failed: " + snRes.error.message);
  out.snapshots = snRes.data || [];

  var itRes = await supabase
    .from("google_review_items")
    .select("id,listing_id,rating,author,text,has_photo,posted_at,first_seen_at").limit(5000);
  if (itRes.error) throw new Error("Review items load failed: " + itRes.error.message);
  out.reviewItems = itRes.data || [];
  // Manager confirmations: a named credit pays only once confirmed (Eric,
  // 2026-11-20). Same loader as the Reviews tab, so the queue and the payout
  // read the same decisions.
  out.creditDecisions = await loadCreditDecisions(supabase);

  return out;
}

// Answer-rate bonus for one month. Loud on failure: this is bonus dollars, and
// a soft {success:false} with zeros is exactly the June 2026 failure mode.
// Per-repair commission inputs for a month. Same in-process call the tier
// snapshot makes, so the two cannot read different numbers.
// The running month's tier, from the live scorecard -- what the Dec 2-style
// snapshot WILL write if nothing moves (Eric, 2026-11-28: "you can have it show
// 'pacing' for the tier"). Same scorecard call and same lib/tiers.js table the
// snapshot uses, so the pacing figure is the snapshot's figure early, not a
// second opinion. Returns {} on failure: a missing pacing tier falls back to
// x1, which is what the ledger showed before -- never a guess.
async function pacingTiersForMonth(period) {
  var d;
  try {
    d = await callRouteHandler(scorecardGET, "/api/dialpad/scorecard?period=" + encodeURIComponent(period));
  } catch (e) {
    return { status: "error", reason: "Scorecard threw: " + e.message, byName: {} };
  }
  if (!d || !d.success) return { status: "error", reason: "Scorecard failed: " + ((d && d.error) || "unknown"), byName: {} };
  var byName = {};
  (d.employeeScores || []).forEach(function(e) {
    if (!e || !e.name || !e.hasData) return;
    var t = tierForScore(e.overall || 0);
    byName[e.name] = {
      tier: t.name, multiplier: t.multiplier,
      overall_score: Math.round(e.overall || 0),
      pacing: true,
    };
  });
  return { status: "ok", byName: byName };
}

async function salesForMonth(period) {
  var d;
  try {
    d = await callRouteHandler(salesGET, "/api/dialpad/sales?action=performance&period=" + encodeURIComponent(period));
  } catch (e) {
    return { status: "error", reason: "Sales route threw: " + e.message };
  }
  if (!d || !d.success) {
    return { status: "error", reason: "Sales route failed: " + ((d && d.error) || "unknown") };
  }
  return {
    status: "ok",
    phones: d.phones || [], others: d.others || [], accessories: d.accessories || [],
    cleanings: d.cleanings || [], cleaningSales: d.cleaningSales || [],
    not_commissioned: d.not_commissioned || [],
  };
}

// Advanced (non-phone) repair commission. The rules already live in
// app/api/advanced-repairs: the tech who completed it earns 10% of profit if
// that tech is Duncan and 7% otherwise, and Duncan earns a further 3% on every
// advanced repair somebody ELSE completed. Only closed repairs pay.
//
// Read from that route rather than reimplemented here, so there is exactly one
// place those rates are written down.
//
// `repaired_by` holds first names ("Duncan", "Alyssa"), so each one is put
// through the shared roster resolver. Anything that does not resolve is
// REPORTED, never dropped quietly — an unresolved name is somebody's money.
async function advancedForMonth(period, roster) {
  var d;
  try {
    d = await callRouteHandler(advancedGET, "/api/advanced-repairs?action=commissions&period=" + encodeURIComponent(period));
  } catch (e) {
    return { status: "error", reason: "Advanced repairs route threw: " + e.message, byPerson: {}, unresolved: [] };
  }
  if (!d || !d.success) {
    return { status: "error", reason: "Advanced repairs route failed: " + ((d && d.error) || "unknown"), byPerson: {}, unresolved: [] };
  }

  var map = buildResolver(roster || []).map;
  var byPerson = {}, unresolved = [];
  (d.by_employee || []).forEach(function(e) {
    var canonical = resolveName(e.employee, map);
    if (!canonical) {
      unresolved.push({ raw: e.employee, amount: e.total_amount });
      return;
    }
    // SUM, never overwrite. The log is typed freehand, so one person arrives
    // under several spellings -- and every 3% override line is written as the
    // literal "Duncan" while his own repairs may say "Duncan Hitti". Assigning
    // here kept whichever spelling came LAST: October 2026 showed Duncan
    // $7.45 of a real $257.55, Alec $7.00 of $34.61, Luke $5.60 of $36.84,
    // while the Paycheck tab (which sums) had them right. Eric found it by
    // putting the two screens side by side, 2026-11-05.
    var cur = byPerson[canonical];
    if (!cur) {
      byPerson[canonical] = Object.assign({}, e, { employee: canonical, spellings: [e.employee] });
      return;
    }
    ["primary_count", "overhead_count", "primary_amount", "overhead_amount", "total_amount"].forEach(function(f) {
      cur[f] = money((cur[f] || 0) + (e[f] || 0));
    });
    cur.spellings.push(e.employee);
  });

  // Whether the month has been locked. lock_period sets commission_locked on
  // every closed repair in the month, which is this programme's own record of
  // having been paid.
  var locked = null;
  var bounds = (function() {
    var pp = String(period).split("-");
    var y = parseInt(pp[0], 10), m = parseInt(pp[1], 10);
    var ey = m === 12 ? y + 1 : y, em = m === 12 ? 1 : m + 1;
    return {
      start: y + "-" + String(m).padStart(2, "0") + "-01",
      end: ey + "-" + String(em).padStart(2, "0") + "-01",
    };
  })();
  var lk = await supabase.from("advanced_repairs")
    .select("commission_locked")
    .eq("status", "closed")
    .gte("date_closed", bounds.start)
    .lt("date_closed", bounds.end);
  if (!lk.error) {
    var rows = lk.data || [];
    locked = rows.length > 0 && rows.every(function(r) { return r.commission_locked === true; });
  }

  // The non-phone repair bonus rides along here because every caller of this
  // function builds people with it, so nothing else has to be threaded through.
  // It is read from the SAME route and the same month entry the Paycheck tab
  // reads, so the two screens compute it once and identically. It used to be
  // typed in by hand each month, and October 2026's never was.
  var nonPhone = await nonPhoneForMonth(period);

  return {
    status: "ok",
    byPerson: byPerson,
    unresolved: unresolved,
    locked: locked,
    nonPhone: nonPhone,
    total_repairs: d.total_repairs || 0,
    total_profit: d.total_profit || 0,
    total_commission: d.total_commission || 0,
  };
}

async function nonPhoneForMonth(period) {
  var now = currentPeriod();
  var py = parseInt(String(period).slice(0, 4), 10), pm = parseInt(String(period).slice(5, 7), 10);
  var cy = parseInt(now.slice(0, 4), 10), cm = parseInt(now.slice(5, 7), 10);
  var back = (cy - py) * 12 + (cm - pm);
  if (!(back >= 0)) return { status: "error", reason: period + " is in the future" };
  if (back > 23) return { status: "error", reason: period + " is older than the 24 months the traffic route covers" };
  var d;
  try {
    d = await callRouteHandler(trafficGET, "/api/dialpad/advanced-repair-traffic?months=" + (back + 1));
  } catch (e) {
    return { status: "error", reason: "Non-phone traffic route threw: " + e.message };
  }
  if (!d || !d.success) return { status: "error", reason: "Non-phone traffic route failed: " + ((d && d.error) || "unknown") };
  var m = (d.months || []).find(function(x) { return x.month === period; });
  if (!m) return { status: "error", reason: "no non-phone figures for " + period };
  return {
    status: "ok",
    complete: !!m.complete,
    coverage_pct: m.coverage_pct,
    profit: money(m.profit),
    tickets: m.tickets,
    threshold: m.bonus ? m.bonus.threshold : null,
    over: m.bonus ? money(m.bonus.over) : null,
    amount: m.bonus ? money(m.bonus.amount) : 0,
  };
}

async function answerRateForMonth(period) {
  var d;
  try {
    d = await callRouteHandler(answerRateGET, "/api/dialpad/answer-rate-bonus?month=" + encodeURIComponent(period));
  } catch (e) {
    return { status: "error", reason: "Answer-rate route threw: " + e.message, employees: [], stores: [] };
  }
  if (!d || !d.success) {
    return { status: "error", reason: "Answer-rate route failed: " + ((d && d.error) || "unknown"), employees: [], stores: [] };
  }
  return {
    status: "ok",
    employees: d.employees || [],
    stores: d.stores || [],
    tiers: d.tiers || [],
    total_payout: (d.totals && d.totals.total_payout) || 0,
  };
}

// Per-repair commission, itemised, plus the tier multiplier. This money rides
// the regular paycheck — it is NOT something Eric hands out separately — but it
// is bonus money and leaving it off the ledger made the screen look like it only
// knew about two programmes. Every line shows its own quantity and rate so a
// wrong total traces to a row.
//
// Matched on the WHOLE name only. `matchName` accepts a first-name hit, which is
// the bug that put Matthew Slade's commission on Matthew Ziegler's page
// (docs/CONTEXT.md 10w).
function isDuncanName(n) { return String(n || "").trim().toLowerCase().indexOf("duncan") === 0; }

function sameName(a, b) {
  a = String(a || "").trim().toLowerCase();
  b = String(b || "").trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  // "Last, First" against "First Last"
  var flip = function(x) {
    var c = x.split(",");
    return c.length === 2 ? (c[1].trim() + " " + c[0].trim()) : x;
  };
  return flip(a) === b || a === flip(b);
}
function findRow(arr, name) {
  return (arr || []).find(function(e) { return sameName(e.employee, name); }) || null;
}

function buildPaycheck(ctx, name, period, sales, thisMonth, eligible, adv) {
  if (!sales || sales.status !== "ok") return { status: "error", items: [], base: 0, tier_bonus: 0, total: 0 };

  var cfg = ctx.config || {};
  var rate = function(k, dflt) { return cfg[k] ? cfg[k].value : dflt; };

  var phone = findRow(sales.phones, name);
  var other = findRow(sales.others, name);
  var accy  = findRow(sales.accessories, name);
  var clean = findRow(sales.cleanings, name);
  var clnS  = findRow(sales.cleaningSales, name);

  // Charge-port cleanings stopped paying after August 2026 (Eric, 2026-09-21).
  // A dated rule, so August stays exactly as it was paid.
  var cleanPays = cleaningCommissionApplies(period);

  var items = [];
  var push = function(key, label, qty, qtyLabel, r, rateLabel, amount, note) {
    if (!qty && !amount) return;
    items.push({
      key: key, label: label, qty: qty, qty_label: qtyLabel,
      rate: r, rate_label: rateLabel, amount: money(amount), note: note || null,
    });
  };

  var rPhone = rate("phone_repair_standard", 1);
  var rOther = rate("other_repair_rate", 2.5);
  var rAccy  = rate("accessory_gp_rate", 0.15);
  var rClean = rate("cleaning_rate", 0.10);
  var rClnS  = rate("cleaning_sales_rate", 0.10);

  var qPhone = phone ? (phone.repair_tickets || 0) : 0;
  var qOther = other ? (other.repair_count || 0) : 0;
  var qAccy  = accy ? (accy.accy_gp || 0) : 0;
  var qClean = clean ? (clean.clean_total || 0) : 0;
  var qClnS  = clnS ? (clnS.discounted_sales || clnS.gross_sales || 0) : 0;

  push("phone_repairs", "Phone repairs", qPhone, qPhone + " repair" + (qPhone === 1 ? "" : "s"),
       rPhone, "$" + rPhone.toFixed(2) + " each", qPhone * rPhone);
  push("other_repairs", "Non-phone repairs", qOther, qOther + " repair" + (qOther === 1 ? "" : "s"),
       rOther, "$" + rOther.toFixed(2) + " each", qOther * rOther);
  push("accessory_gp", "Accessory gross profit", qAccy, "$" + qAccy.toFixed(2) + " GP",
       rAccy, (rAccy * 100).toFixed(0) + "% of GP", qAccy * rAccy);
  push("cleanings", "Charge-port cleanings", qClean, "$" + qClean.toFixed(2),
       rClean, (rClean * 100).toFixed(0) + "%", cleanPays ? qClean * rClean : 0,
       cleanPays ? null : "stopped paying after " + "2026-08" + " \u2014 counted at $0");
  push("cleaning_sales", "Cleaning sales", qClnS, "$" + qClnS.toFixed(2),
       rClnS, (rClnS * 100).toFixed(0) + "%", qClnS * rClnS);

  var base = items.reduce(function(a, i) { return a + i.amount; }, 0);

  // The tier multiplier IS a bonus — it is the money the tier is for — even
  // though it arrives inside the paycheck rather than as a separate payment.
  var mult = thisMonth ? (parseFloat(thisMonth.multiplier) || 1) : 1;
  var tierBonus = eligible ? base * (mult - 1) : 0;

  // Advanced-repair commission sits apart from `base` on purpose: the tier
  // snapshot's base_commission does not include it, and folding it in would
  // make every snapshot comparison below read as a disagreement.
  var advItems = [], advTotal = 0;
  var a = adv && adv.status === "ok" ? adv.byPerson[name] : null;
  if (a) {
    if ((a.primary_count || 0) > 0) {
      advItems.push({
        key: "adv_primary", label: "Advanced repairs completed",
        qty: a.primary_count, qty_label: a.primary_count + " repair" + (a.primary_count === 1 ? "" : "s"),
        rate: null, rate_label: (isDuncanName(a.employee) ? "10%" : "7%") + " of profit",
        amount: money(a.primary_amount), note: null,
      });
      advTotal += a.primary_amount;
    }
    if ((a.overhead_count || 0) > 0) {
      advItems.push({
        key: "adv_overhead", label: "Advanced repair override",
        qty: a.overhead_count, qty_label: a.overhead_count + " repair" + (a.overhead_count === 1 ? "" : "s") + " by others",
        rate: null, rate_label: "3% of profit",
        amount: money(a.overhead_amount), note: null,
      });
      advTotal += a.overhead_amount;
    }
  }

  var out = {
    status: "ok",
    items: items,
    base: money(base),
    multiplier: mult,
    tier: thisMonth ? thisMonth.tier : null,
    tier_bonus: money(tierBonus),
    advanced: {
      items: advItems,
      total: money(advTotal),
      // This programme keeps its own paid marker: lock_period stamps
      // commission_locked on every closed repair in the month.
      locked: adv ? adv.locked : null,
      status: adv ? adv.status : "error",
      reason: adv && adv.reason ? adv.reason : null,
    },
    total: money(base + tierBonus + advTotal),
    cleanings_ended: !cleanPays,
  };

  // Salaried: no per-repair commission and no tier multiplier
  // (docs/CONTEXT.md 10w). The snapshot still writes base_commission for them,
  // so leaving the figure in the totals would put money the person does not
  // receive into the company-wide paycheck number. Zeroed, never deleted —
  // the work itself still shows, with what it would have paid.
  if (!eligible) {
    out.not_commissioned = true;
    out.would_have_been = out.total;
    out.items = items.map(function(i) {
      return Object.assign({}, i, { amount: 0, would_have_been: i.amount, note: "salaried — not commissioned" });
    });
    out.advanced.items = out.advanced.items.map(function(i) {
      return Object.assign({}, i, { amount: 0, would_have_been: i.amount });
    });
    out.advanced.total = 0;
    out.base = 0; out.tier_bonus = 0; out.total = 0;
    return out;
  }

  // The snapshot stored its own figure at the time. If the live itemisation
  // disagrees, something changed since — a rate edit, or the dated cleanings
  // rule the snapshot does not apply. Surfaced, never reconciled silently.
  if (eligible && thisMonth && thisMonth.base_commission != null) {
    var stored = money(thisMonth.base_commission);
    if (Math.abs(stored - out.base) >= 0.01) {
      out.disagrees_with_snapshot = { stored: stored, live: out.base, diff: money(out.base - stored) };
    }
  }
  return out;
}

function ledgerFind(ledger, name, period, eventType) {
  return (ledger || []).find(function(r) {
    return String(r.employee_name) === String(name)
      && String(r.event_period) === String(period)
      && String(r.event_type) === String(eventType);
  }) || null;
}

// ── Build one person's month ─────────────────────────────────────────────────
// `inProgress` is true for the calendar month still running. An answer-rate
// bonus computed on day 1 of a month is a projection, not a debt — it is
// labelled in_progress, kept out of every owed total, and cannot be marked
// paid. Paying one of those out would be paying on a number that is still
// moving.
function buildPerson(ctx, person, period, arForMonth, review, inProgress, sales, adv) {
  var name = person.name;
  var eligible = person.bonus_eligible !== false;
  var mine = ctx.history.filter(function(h) { return h.employee_name === name; });
  var thisMonth = mine.find(function(h) { return h.period === period; }) || null;
  var store = (thisMonth && thisMonth.store) || person.store || null;

  // A streak is counted as of the last month this person actually has a score
  // for, not blindly at the requested period. Viewing a month before its
  // snapshot has run would otherwise read every streak as 0 and report that
  // Duncan is three months from his next $100 when he is one.
  var asOf = period;
  if (!thisMonth) {
    var earlier = mine.filter(function(h) { return h.period <= period; })
      .map(function(h) { return h.period; }).sort();
    asOf = earlier.length ? earlier[earlier.length - 1] : period;
  }

  // Streaks: the person across stores, and store-scoped, so a transfer is
  // visible rather than silently resetting the count.
  var goldAll = streakAt(mine, asOf, "Gold");
  var platAll = streakAt(mine, asOf, "Platinum");
  var asOfStore = thisMonth ? store : ((mine.filter(function(h) { return h.period === asOf; })[0] || {}).store || store);
  var sameStore = mine.filter(function(h) { return h.store === asOfStore; });
  var goldStore = streakAt(sameStore, asOf, "Gold");
  var platStore = streakAt(sameStore, asOf, "Platinum");

  // No snapshot yet for the running month: use the pacing tier, marked as such.
  var pacing = (!thisMonth && inProgress && ctx.pacing && ctx.pacing.byName) ? (ctx.pacing.byName[name] || null) : null;
  var pay = buildPaycheck(ctx, name, period, sales, thisMonth || pacing, eligible, adv);
  if (pacing) pay.tier_pacing = true;

  var items = [];

  // ── 1. Tier streak awards (read-only; written by tier-history) ──
  (ctx.ledger || []).forEach(function(ev) {
    if (ev.employee_name !== name) return;
    if (String(ev.event_period) !== String(period)) return;
    if (TIER_EVENT_TYPES.indexOf(ev.event_type) < 0) return;
    if (ev.dismissed_at) return;
    var amount = Number(ev.bonus_amount) || 0;
    if (amount <= 0) return; // tier_up is recognition, $0 — not a payable
    items.push({
      program: "tier_streak",
      event_type: ev.event_type,
      label: ev.event_type === "platinum_streak" ? "Platinum streak" : ev.event_type === "diamond_plaque" ? "Diamond plaque" : "Gold streak",
      basis: (ev.streak_length || 0) + " consecutive months at " + (ev.event_type === "platinum_streak" ? "Platinum" : "Gold") + " or better",
      amount: ev.bonus_unit === "cash" ? money(amount) : 0,
      pto_days: ev.bonus_unit === "pto_day" ? amount : 0,
      unit: ev.bonus_unit,
      ledger_id: ev.id,
      paid_at: ev.bonus_paid_at || null,
      state: ev.bonus_paid_at ? "paid" : "unpaid",
      owner: "tier-history",
      notes: ev.notes || null,
    });
  });

  // ── 1b. Diamond plaque — keyed on the YEAR, so it is pulled by year, not by
  //     month, or it would never appear on any monthly view at all. Shown on
  //     the months of the year it belongs to.
  var year = String(period).slice(0, 4);
  (ctx.ledger || []).forEach(function(ev) {
    if (ev.employee_name !== name) return;
    if (YEAR_EVENT_TYPES.indexOf(ev.event_type) < 0) return;
    if (String(ev.event_period) !== year) return;
    if (ev.dismissed_at) return;
    items.push({
      program: "diamond_plaque",
      event_type: "diamond_plaque",
      label: "Diamond plaque",
      basis: (ev.streak_length || 0) + " Diamond months in " + year,
      amount: 0, pto_days: 0, plaques: 1,
      unit: "plaque",
      ledger_id: ev.id,
      paid_at: ev.bonus_paid_at || null,
      state: ev.bonus_paid_at ? "paid" : "unpaid",
      owner: "tier-history",
      period_scope: "year",
    });
  });

  // ── 1c. Diamond monthly PTO — a Diamond month earns a PTO day on its own,
  //     separately from the Platinum streak. `pto_earned` is written by the
  //     snapshot from tier_diamond_pto_per_month.
  if (thisMonth && (parseFloat(thisMonth.pto_earned) || 0) > 0) {
    var dRow = ledgerFind(ctx.ledger, name, period, "diamond_pto");
    items.push({
      program: "diamond_pto",
      event_type: "diamond_pto",
      label: "Diamond month",
      basis: "Diamond tier in " + period + " \u2014 " + thisMonth.pto_earned + " PTO day per Diamond month",
      amount: 0, pto_days: parseFloat(thisMonth.pto_earned) || 0,
      unit: "pto_day",
      ledger_id: dRow ? dRow.id : null,
      paid_at: dRow ? dRow.bonus_paid_at : null,
      state: dRow ? (dRow.bonus_paid_at ? "paid" : "unpaid") : (inProgress ? "in_progress" : "unrecorded"),
      owner: "bonuses",
      store: store,
    });
  }

  // ── 2. Answer-rate bonus ──
  if (arForMonth.status === "ok") {
    // The answer-rate route keys on the WhenIWork name, which is not always
    // the roster spelling; it resolves through the roster itself and reports
    // not_bonused, so match on its own resolved view where possible.
    var ar = (arForMonth.employees || []).filter(function(e) {
      var n = String(e.employee || "").toLowerCase();
      var rn = String(name).toLowerCase();
      if (n === rn) return true;
      // "Last, First" and first+last agreement, the same conservative rule
      // used elsewhere. Deliberately NOT a first-name match — that is the bug
      // that showed Matthew Slade's commission on Matthew Ziegler's page.
      var a = n.split(/[\s,]+/).filter(Boolean).sort().join(" ");
      var b = rn.split(/[\s,]+/).filter(Boolean).sort().join(" ");
      return a === b;
    })[0];
    if (ar) {
      var row = ledgerFind(ctx.ledger, name, period, "answer_rate");
      var amt = money(ar.bonus || 0);
      var storeStat = (arForMonth.stores || []).find(function(s) { return s.store === ar.assigned_store; });
      items.push({
        program: "answer_rate",
        event_type: "answer_rate",
        label: "Answer-rate bonus",
        basis: ar.not_bonused
          ? "salaried · no answer-rate bonus"
          : (ar.assigned_store || "?") + " at " + (storeStat && storeStat.answer_rate != null ? Number(storeStat.answer_rate).toFixed(1) + "%" : "?") + " · " + (ar.assigned_hours || 0) + " hrs",
        amount: amt,
        pto_days: 0,
        unit: "cash",
        ledger_id: row ? row.id : null,
        paid_at: row ? row.bonus_paid_at : null,
        // No row at all means nobody wrote down whether this was paid. That is
        // a different fact from "unpaid" and is labelled as one.
        state: amt <= 0 ? "none" : row ? (row.bonus_paid_at ? "paid" : "unpaid") : (inProgress ? "in_progress" : "unrecorded"),
        owner: "bonuses",
        not_bonused: !!ar.not_bonused,
        assigned_store: ar.assigned_store || null,
        store: ar.assigned_store || store,
      });
    }
  }

  // ── 3. Google review bonus ──
  // Two rules in one payable: the store's tier (collective, per eligible
  // person) plus anything this person was NAMED for (follows the person, so
  // it is summed across every store they worked). They go on ONE ledger row
  // because `tier_celebrations` is unique on
  // (employee_name, store, event_period, event_type) — two rows of the same
  // type would collide — so the breakdown lives in `basis` instead.
  //
  // Shown whenever the bonus is in effect and the person worked the month,
  // INCLUDING at $0, so the calculation is on screen ("Fishers 8 of 10").
  // It used to need a tier score for the month, which is only taken on the
  // 2nd of the next month — so the running month never showed it at all
  // (Eric, 2026-11-14: "I'm not seeing the reviews calculated on the bonus
  // ledger", with Bloomington at 15 and Indianapolis at 11).
  //
  // Store = where the HOURS were (max WhenIWork hours that month), the same
  // assignment the answer-rate bonus uses (CONTEXT § 10al); the tier store
  // only when there is no hours record.
  var reviewByStore = (review && review.byStore) || {};
  var namedByPerson = (review && review.namedByPerson) || {};
  var namedHeldByPerson = (review && review.namedHeldByPerson) || {};
  var reviewStore = (ar && ar.assigned_store) || store;
  var rb = reviewStore ? reviewByStore[reviewStore] : null;
  var named = namedByPerson[name] || null;
  var heldNamed = namedHeldByPerson[name] || null;
  var awaitingNamed = ((review && review.namedAwaitingByPerson) || {})[name] || null;
  var tierPart = (rb && eligible) ? rb.per_employee : 0;
  var namedPart = named ? named.amount : 0;
  // Worked the month: a tier score, or hours on the schedule. Today's roster
  // alone is not evidence of who worked a past month.
  var workedMonth = !!(thisMonth || ar);
  if (reviewBonusApplies(period) && workedMonth && rb) {
    var rrow = ledgerFind(ctx.ledger, name, period, "review_bonus");
    var reviewAmt = money(tierPart + namedPart);
    var shortBy = rb.reviews_this_month == null ? null : Math.max(0, rb.floor - rb.reviews_this_month);
    items.push({
      program: "review_bonus",
      event_type: "review_bonus",
      label: "Google review bonus",
      basis: [
        rb.reviews_this_month == null
          ? rb.store + ": review count not knowable this month"
          : rb.store + " at " + rb.reviews_this_month + " review" + (rb.reviews_this_month === 1 ? "" : "s")
            + (shortBy > 0 ? " · " + shortBy + " more to reach " + rb.floor : ""),
        !eligible ? "salaried · no store tier"
          : rb.per_employee > 0 ? "store tier $" + rb.per_employee + (rb.penalty_applied ? " after the 1-star deduction" : "")
          : rb.reviews_this_month != null && shortBy === 0 && rb.tier_pays_before_penalty > 0 ? "store tier docked to $0 by 1-star reviews"
          : null,
        namedPart > 0 ? "named in " + named.count + " review" + (named.count === 1 ? "" : "s") + " — $" + namedPart : null,
        heldNamed ? "$" + heldNamed.amount + " named credit held until " + rb.store + " reaches " + rb.floor : null,
        awaitingNamed ? "$" + awaitingNamed.amount + " in " + awaitingNamed.count + " review" + (awaitingNamed.count === 1 ? "" : "s") + " waiting for a manager to confirm on the Reviews tab" : null,
      ].filter(Boolean).join(" · "),
      eligibility_basis: thisMonth ? "scored in " + period : "hours in " + period,
      amount: reviewAmt,
      tier_amount: money(tierPart),
      named_amount: money(namedPart),
      named_held: heldNamed ? heldNamed.amount : 0,
      named_awaiting_confirmation: awaitingNamed ? awaitingNamed.amount : 0,
      reviews_this_month: rb.reviews_this_month,
      floor: rb.floor,
      review_store: rb.store,
      pto_days: 0,
      unit: "cash",
      ledger_id: rrow ? rrow.id : null,
      paid_at: rrow ? rrow.bonus_paid_at : null,
      state: rrow ? (rrow.bonus_paid_at ? "paid" : "unpaid") : reviewAmt <= 0 ? "none" : (inProgress ? "in_progress" : "unrecorded"),
      owner: "bonuses",
      store: rb.store,
    });
  }

  // ── 3b. Non-phone repair bonus (one person) ──
  // Computed exactly as the Paycheck tab computes it. A hand-recorded row for
  // the month still wins, because it carries the payment state -- but if it
  // disagrees with the computed figure, the basis says so out loud.
  var np = adv && adv.nonPhone;
  if (name === NON_PHONE_BONUS_EMPLOYEE && np) {
    var nrow = ledgerFind(ctx.ledger, name, period, "non_phone");
    var npComputed = (np.status === "ok" && np.complete) ? np.amount : null;
    var npBasis = np.status !== "ok" ? np.reason
      : !np.complete ? "not calculated \u2014 only " + np.coverage_pct + "% of this month\u2019s tickets are categorised"
      : "$" + np.profit.toFixed(2) + " of non-phone repair profit across all stores, "
        + (np.over >= 0 ? "$" + np.over.toFixed(2) + " over" : "$" + Math.abs(np.over).toFixed(2) + " short of")
        + " the $" + Number(np.threshold).toLocaleString() + " target \u00b7 $100 + $50 per full $1,000 above";
    if (nrow && !nrow.dismissed_at && (Number(nrow.bonus_amount) || 0) > 0) {
      var npRec = money(nrow.bonus_amount);
      items.push({
        program: "non_phone", event_type: "non_phone", label: "Non-phone repair bonus",
        basis: (nrow.notes || "recorded") + (npComputed !== null && npComputed !== npRec
          ? " \u00b7 \u26a0 recorded $" + npRec.toFixed(2) + " but the computed figure is $" + npComputed.toFixed(2) : ""),
        amount: npRec, pto_days: 0, unit: "cash",
        ledger_id: nrow.id, paid_at: nrow.bonus_paid_at || null,
        state: nrow.bonus_paid_at ? "paid" : "unpaid", owner: "bonuses", store: nrow.store || store,
      });
    } else if (npComputed !== null && npComputed > 0) {
      items.push({
        program: "non_phone", event_type: "non_phone", label: "Non-phone repair bonus",
        basis: npBasis, amount: money(npComputed), pto_days: 0, unit: "cash",
        ledger_id: null, paid_at: null,
        state: inProgress ? "in_progress" : "unrecorded", owner: "bonuses", store: store,
      });
    }
  }

  // ── 4. Anything else this route owns that is already in the ledger ──
  //    Without this, a row written by hand — a recorded non-phone bonus, a
  //    one-off — would sit in the table and never reach the screen. A payable
  //    nobody can see is a payable nobody pays.
  var emitted = {};
  items.forEach(function(i) { emitted[i.event_type] = true; });
  (ctx.ledger || []).forEach(function(ev) {
    if (ev.employee_name !== name) return;
    if (String(ev.event_period) !== String(period)) return;
    if (OWNED_EVENT_TYPES.indexOf(ev.event_type) < 0) return;
    if (emitted[ev.event_type]) return;
    if (ev.dismissed_at) return;
    var amt = Number(ev.bonus_amount) || 0;
    if (amt <= 0) return;
    var isPto = ev.bonus_unit === "pto_day";
    items.push({
      program: ev.event_type,
      event_type: ev.event_type,
      label: ev.event_type === "non_phone" ? "Non-phone repair bonus"
        : ev.event_type === "manual" ? "One-off bonus"
        : ev.event_type.replace(/_/g, " "),
      basis: ev.notes || "recorded by hand",
      amount: isPto ? 0 : money(amt),
      pto_days: isPto ? amt : 0,
      unit: ev.bonus_unit || "cash",
      ledger_id: ev.id,
      paid_at: ev.bonus_paid_at || null,
      state: ev.bonus_paid_at ? "paid" : "unpaid",
      owner: "bonuses",
      store: ev.store || store,
    });
  });

  // Ineligible people keep their tier row and their numbers; they just cannot
  // be paid from it. The row is marked blocked and zeroed rather than dropped —
  // silently removing a payable is how money goes missing in either direction.
  if (!eligible) {
    items = items.map(function(i) {
      if (i.amount === 0 && i.pto_days === 0) return i;
      return Object.assign({}, i, {
        state: "blocked", amount: 0, pto_days: 0,
        basis: i.basis + " — not paid: bonus_eligible is false",
        would_have_been: i.pto_days > 0 ? i.pto_days + " PTO day(s)" : "$" + i.amount.toFixed(2),
      });
    });
  }

  var owedPlaques = items.reduce(function(s, i) { return s + (i.state === "unpaid" ? (i.plaques || 0) : 0); }, 0);
  var owedCash = items.reduce(function(s, i) { return s + (i.state === "unpaid" ? i.amount : 0); }, 0);
  var progCash = items.reduce(function(s, i) { return s + (i.state === "in_progress" ? i.amount : 0); }, 0);
  var progPto = items.reduce(function(s, i) { return s + (i.state === "in_progress" ? i.pto_days : 0); }, 0);
  var unrecordedCash = items.reduce(function(s, i) { return s + (i.state === "unrecorded" ? i.amount : 0); }, 0);
  var paidCash = items.reduce(function(s, i) { return s + (i.state === "paid" ? i.amount : 0); }, 0);
  var owedPto = items.reduce(function(s, i) { return s + (i.state === "unpaid" ? i.pto_days : 0); }, 0);
  var unrecordedPto = items.reduce(function(s, i) { return s + (i.state === "unrecorded" ? i.pto_days : 0); }, 0);
  var paidPto = items.reduce(function(s, i) { return s + (i.state === "paid" ? i.pto_days : 0); }, 0);

  return {
    name: name,
    store: store,
    role: person.role || null,
    bonus_eligible: eligible,
    has_month: !!thisMonth,
    score: thisMonth ? thisMonth.overall_score : (pacing ? pacing.overall_score : null),
    tier: thisMonth ? thisMonth.tier : (pacing ? pacing.tier : null),
    // True when tier/score are the live scorecard, not a locked snapshot.
    tier_pacing: !!pacing,
    multiplier: thisMonth ? thisMonth.multiplier : null,
    commission: thisMonth ? {
      base: money(thisMonth.base_commission),
      tier_bonus: money(thisMonth.tier_bonus),
      total: money(thisMonth.total_commission),
      // Commission rides the regular paycheck; it is shown for context and is
      // never counted as something owed on this screen.
      paid_via: "paycheck",
    } : null,
    streak: {
      gold: awardProgress(goldAll),
      platinum: awardProgress(platAll),
      gold_months_this_store: goldStore,
      platinum_months_this_store: platStore,
      store_scoped_differs: goldStore !== goldAll || platStore !== platAll,
      as_of: asOf,
      // true when the streak is quoted from an earlier month because this one
      // has no snapshot yet — the UI says so rather than implying it is current.
      as_of_is_stale: asOf !== period,
    },
    timeline: mine.map(function(h) {
      return { period: h.period, store: h.store, tier: h.tier, score: h.overall_score };
    }),
    items: items,
    totals: {
      owed_cash: money(owedCash),
      unrecorded_cash: money(unrecordedCash),
      paid_cash: money(paidCash),
      owed_pto: owedPto,
      unrecorded_pto: unrecordedPto,
      paid_pto: paidPto,
      in_progress_cash: money(progCash),
      in_progress_pto: progPto,
      owed_plaques: owedPlaques,
      paycheck_base: pay.base || 0,
      paycheck_tier: pay.tier_bonus || 0,
      paycheck_advanced: (pay.advanced && pay.advanced.total) || 0,
      paycheck_total: pay.total || 0,
      // Eric, 2026-10-02: the corner figure is everything owed to this person
      // for the month, commission included \u2014 not just the hand-out programmes.
      // The split is kept beside it so it is still obvious which part rides the
      // paycheck and which part he hands over.
      total_to_pay: money(owedCash + unrecordedCash + (inProgress ? progCash : 0) + (pay.total || 0)),
      hand_out_cash: money(owedCash + unrecordedCash + (inProgress ? progCash : 0)),
    },
    // Rides the regular paycheck. Bonus money, but NOT something handed out
    // separately — kept in its own list so the two can never be added together
    // into a figure Eric thinks he owes.
    paycheck: pay,
  };
}

function programStatuses(period, arForMonth, review, roster, ctx, sales, adv) {
  var reviewByStore = (review && review.byStore) || {};
  // A store with a knowable count is "reporting". Before 2026-10 there are no
  // snapshots to subtract, so those months honestly read as no data rather
  // than as three stores that earned nothing.
  var reviewStores = Object.keys(reviewByStore).filter(function(k) {
    return reviewByStore[k].reviews_this_month !== null;
  });
  var cfg = (ctx && ctx.config) || {};
  var dis = (ctx && ctx.configDisabled) || {};
  var r = function(k, d) { return cfg[k] ? cfg[k].value : d; };
  var pct = function(v) { return (v * 100).toFixed(0) + "%"; };

  // Rates whose stored label disagrees with the value actually paid. Surfaced,
  // never corrected here — which of the two is right is a payroll decision.
  var labelMismatch = [];
  Object.keys(cfg).forEach(function(k) {
    var lab = cfg[k].label || "";
    var m = lab.match(/\$\s*([0-9]+(?:\.[0-9]+)?)/);
    if (m && Math.abs(parseFloat(m[1]) - cfg[k].value) >= 0.005) {
      labelMismatch.push({ key: k, label: lab, value: cfg[k].value });
    }
  });

  var diamondCount = 0;
  if (ctx && ctx.history) {
    diamondCount = ctx.history.filter(function(h) {
      return h.period.slice(0, 4) === String(period).slice(0, 4) && h.tier === "Diamond";
    }).length;
  }

  return [
    {
      key: "tier_streak",
      label: "Tier streak",
      status: "ok",
      detail: "$100 per completed run of 3 months at Gold+, recurring at 6/9/12. 1 PTO day per 3 months at Platinum+.",
      source: "employee_tier_history → tier_celebrations",
    },
    {
      key: "answer_rate",
      label: "Answer rate",
      status: arForMonth.status === "ok" ? "ok" : "error",
      detail: arForMonth.status === "ok"
        ? "≥ 90% = $100, ≥ 85% = $75, ≥ 80% = $50. Highest tier only, open hours, answered calls under 15s excluded from 2026-09."
        : arForMonth.reason,
      source: "call_records + employee_shifts (live)",
    },
    {
      key: "review_bonus",
      label: "Google reviews",
      status: !reviewBonusApplies(period) ? "none_earned"
        : reviewStores.length === 0 ? "no_data" : reviewStores.length < STORE_KEYS.length ? "partial" : "ok",
      detail: !reviewBonusApplies(period)
        ? "Not in effect: the review bonus starts " + REVIEW_BONUS_FIRST_PERIOD + ", so nothing posted in " + monthLabel(period)
          + " pays, tier or named (Eric, 2026-11-05)."
          + (reviewStores.length ? " For reference: " + reviewStores.map(function(k) { return k + " " + reviewByStore[k].reviews_this_month; }).join(", ") + "." : "")
        : reviewStores.length === 0
        ? "No snapshot before " + monthLabel(period) + " began, so no store's count is knowable that month. This is 'not measurable', not 'nothing earned'."
        : reviewStores.length + " of 3 stores counted: " + reviewStores.map(function(k) {
            return k + " " + reviewByStore[k].reviews_this_month;
          }).join(", ") + ". "
          + (STORE_TIER_PAYS
            ? "Tier " + TIERS.map(function(t) { return t.at + "→$" + t.pays; }).join(" / ")
              + " per eligible person, plus $10/$20 for being named. One 1-star halves the tier, a second zeroes it."
            : "Named reviews only: $10 when a customer names you, $20 on a page under 10 reviews, split evenly between the people named. Nothing pays unless the store reaches " + REVIEW_FLOOR + " reviews that month (Eric, 2026-11-16)."),
      source: "google_review_snapshots + google_review_items (synced)",
    },
    {
      key: "per_repair",
      label: "Per-repair commission",
      status: sales && sales.status === "ok" ? "ok" : "error",
      detail: sales && sales.status === "ok"
        ? "$" + r("phone_repair_standard", 1).toFixed(2) + " per phone repair, $" + r("other_repair_rate", 2.5).toFixed(2)
          + " per non-phone repair, " + pct(r("accessory_gp_rate", 0.15)) + " of accessory GP, "
          + pct(r("cleaning_sales_rate", 0.10)) + " of cleaning sales"
          + (cleaningCommissionApplies(period) ? ", " + pct(r("cleaning_rate", 0.10)) + " of charge-port cleanings." : ". Charge-port cleanings stopped paying after 2026-08.")
          + " Rides the paycheck \u2014 listed per person, never counted as owed."
          + (labelMismatch.length ? "  \u26A0 " + labelMismatch.map(function(x) { return x.key + ' is labelled "' + x.label + '" but pays ' + x.value; }).join("; ") + "." : "")
        : (sales && sales.reason) || "sales route unavailable",
      source: "phone_repairs / cleaning_sales imports + commission_config",
    },
    {
      key: "advanced_repairs",
      label: "Advanced repair commission",
      status: !adv || adv.status !== "ok" ? "error" : (adv.unresolved && adv.unresolved.length ? "partial" : "ok"),
      detail: !adv || adv.status !== "ok"
        ? ((adv && adv.reason) || "advanced repairs route unavailable")
        : "10% of profit to Duncan on a repair he completed, 7% to anyone else, plus 3% to Duncan on every advanced repair somebody else completed. Closed repairs only. "
          + adv.total_repairs + " closed, $" + (adv.total_profit || 0).toFixed(2) + " profit, $" + (adv.total_commission || 0).toFixed(2) + " commission in " + monthLabel(period) + ". "
          + (adv.locked === true ? "The month is locked, which is this programme\u2019s record of having been paid."
             : adv.locked === false ? "The month is NOT locked \u2014 nothing here has been recorded as paid."
             : "Lock state unknown.")
          + ((adv.unresolved && adv.unresolved.length)
              ? "  \u26A0 " + adv.unresolved.length + " name" + (adv.unresolved.length === 1 ? "" : "s")
                + " did not resolve to the roster and " + (adv.unresolved.length === 1 ? "is" : "are") + " left out: "
                + adv.unresolved.map(function(u) { return u.raw + " ($" + u.amount + ")"; }).join(", ") + "."
              : ""),
      source: "advanced_repairs (rates in app/api/advanced-repairs)",
    },
    {
      key: "tier_multiplier",
      label: "Tier multiplier",
      status: "ok",
      detail: "Gold \u00d7" + r("tier_gold_multiplier", 1.25) + ", Platinum \u00d7" + r("tier_platinum_multiplier", 1.5)
        + ", Diamond \u00d7" + r("tier_diamond_multiplier", 1.5) + " on the per-repair commission. Silver and Bronze pay \u00d71."
        + " This is the money the tier itself is worth, and it arrives inside the paycheck rather than as a separate payment.",
      source: "employee_tier_history.multiplier \u00d7 commission",
    },
    {
      key: "diamond",
      label: "Diamond tier",
      status: diamondCount > 0 ? "ok" : "none_earned",
      detail: r("tier_diamond_pto_per_month", 1) + " PTO day for every Diamond month (85+), plus a wall plaque at 6 Diamond months in a calendar year. "
        + (diamondCount > 0 ? diamondCount + " Diamond month" + (diamondCount === 1 ? "" : "s") + " so far in " + String(period).slice(0, 4) + "."
                            : "Nobody has reached Diamond in " + String(period).slice(0, 4) + " \u2014 the highest score this year is below 85."),
      source: "employee_tier_history.pto_earned + tier_celebrations",
    },
    {
      key: "am_profit_share",
      label: "Area manager profit share",
      status: "annual",
      // Terms read from commission_config at runtime and never written into
      // this repo, which is public (docs/CONTEXT.md 10w).
      detail: cfg.am_profit_share_rate && cfg.am_profit_share_threshold
        ? pct(cfg.am_profit_share_rate.value) + " of company net profit above the annual threshold, calendar year, for the area manager only. "
          + "Annual rather than monthly, so it is not a line on this month \u2014 the running figure is the card on the Profitability tab\u2019s Monthly Trend. "
          + "January and February 2026 are still not entered, so that year-to-date is understated."
        : "Configured in commission_config; the rate or threshold row is missing or disabled, so nothing is tracked.",
      source: "commission_config + profitability",
    },
    {
      key: "google_review_store",
      label: "Store review bonus",
      status: "not_built",
      detail: "Eric\u2019s preference, not yet a rule: \u201cthe store with the most reviews gets another twenty-five dollars on their bonus.\u201d "
        + "Exact rule and effective month not set, so nothing is computed. \u26A0 Never pair a review request with a discount \u2014 Google asks reviewers whether they were incentivised and suppresses the review.",
      source: "\u2014",
    },
    {
      key: "non_phone",
      label: "Non-phone repair bonus (Duncan)",
      status: "ok",
      // Computed from advanced-repair-traffic -- the same month entry the
      // Paycheck tab reads -- since 2026-11-05. It was typed in by hand before,
      // and October 2026's was never typed, so the ledger dropped $100 the
      // Paycheck was showing.
      detail: "$100 on reaching $15,000/month of console + tablet + computer + misc profit, "
        + "then $50 per FULL $1,000 above it; partial thousands do not pay. Computed on the "
        + "Non-Phone Repair Traffic tab and read here from the same figures the Paycheck tab uses. "
        + "A month is only paid once enough of its tickets are categorised. "
        + "⚠ The base excludes tickets with no device category; September had $4,928 of those, "
        + "which would move the payout if they are really non-phone work (open item 11).",
      source: "advanced-repair-traffic (computed)",
    },
  ];
}

// ────────────────────────────────────────────────────────────────────────────
export async function GET(request) {
  if (!supabase) return json({ success: false, error: "Supabase not configured" }, 500);

  // Bonus dollars for named people. ADMIN ONLY (Eric, 2026-12-10: "I dont want
  // anyone besides matt and I seeing the bonus ledger") -- it was admin + manager,
  // which let Duncan, Alyssa and Luke read everyone's bonuses. Never public.
  // Local development only: `?as_admin=1` renders this read-only GET without a
  // session so the numbers can be audited against real data. Same precedent as
  // price-book. Ignored in production, and never on POST.
  var devAdmin = process.env.NODE_ENV !== "production" && new URL(request.url).searchParams.get("as_admin") === "1";
  if (!devAdmin) {
    var gate = await requireAuth(request, { requiredRoles: ["admin"] });
    if (!gate.authorized) return gate.response;
  }

  var { searchParams } = new URL(request.url);
  var action = searchParams.get("action") || "month";

  try {
    // ── One month, every person, every program ──
    if (action === "month" || action === "statement") {
      var period = searchParams.get("period") || priorPeriod(currentPeriod(), 1);
      var ctx = await loadPeriod(period);
      var ar = await answerRateForMonth(period);
      var sales = await salesForMonth(period);
      var adv = await advancedForMonth(period, ctx.roster);
      var review = reviewBonusForPeriod(ctx, period);

      var inProgress = period === currentPeriod();
      if (inProgress) ctx.pacing = await pacingTiersForMonth(period);
      var people = ctx.roster.map(function(p) {
        return buildPerson(ctx, p, period, ar, review, inProgress, sales, adv);
      });

      // Anyone with a tier row this month who is not on the active roster still
      // gets listed — a former employee can be owed a streak award.
      var rosterNames = {};
      ctx.roster.forEach(function(p) { rosterNames[p.name] = true; });
      ctx.history.filter(function(h) { return h.period === period && !rosterNames[h.employee_name]; })
        .forEach(function(h) {
          var ghost = buildPerson(ctx, { name: h.employee_name, store: h.store, bonus_eligible: true, role: "off roster" }, period, ar, review, inProgress, sales, adv);
          ghost.off_roster = true;
          people.push(ghost);
        });

      var totals = people.reduce(function(a, p) {
        a.owed_cash += p.totals.owed_cash;
        a.unrecorded_cash += p.totals.unrecorded_cash;
        a.paid_cash += p.totals.paid_cash;
        a.owed_pto += p.totals.owed_pto;
        a.unrecorded_pto += p.totals.unrecorded_pto;
        a.paid_pto += p.totals.paid_pto;
        a.in_progress_cash += p.totals.in_progress_cash;
        a.in_progress_pto += p.totals.in_progress_pto;
        a.owed_plaques += p.totals.owed_plaques || 0;
        a.paycheck_base += p.totals.paycheck_base || 0;
        a.paycheck_tier += p.totals.paycheck_tier || 0;
        a.paycheck_total += p.totals.paycheck_total || 0;
        a.paycheck_advanced += p.totals.paycheck_advanced || 0;
        a.total_to_pay += p.totals.total_to_pay || 0;
        a.hand_out_cash += p.totals.hand_out_cash || 0;
        return a;
      }, { owed_cash: 0, unrecorded_cash: 0, paid_cash: 0, owed_pto: 0, unrecorded_pto: 0, paid_pto: 0,
           in_progress_cash: 0, in_progress_pto: 0, owed_plaques: 0,
           paycheck_base: 0, paycheck_tier: 0, paycheck_total: 0, paycheck_advanced: 0,
           total_to_pay: 0, hand_out_cash: 0 });
      totals.in_progress_cash = money(totals.in_progress_cash);
      totals.paycheck_base = money(totals.paycheck_base);
      totals.paycheck_tier = money(totals.paycheck_tier);
      totals.paycheck_total = money(totals.paycheck_total);
      totals.paycheck_advanced = money(totals.paycheck_advanced);
      totals.total_to_pay = money(totals.total_to_pay);
      totals.hand_out_cash = money(totals.hand_out_cash);
      totals.owed_cash = money(totals.owed_cash);
      totals.unrecorded_cash = money(totals.unrecorded_cash);
      totals.paid_cash = money(totals.paid_cash);

      // EVERY month from the first one with a tier row through today, not only
      // the months that have one. The list used to be built from
      // employee_tier_history alone, so a month whose snapshot had not been run
      // simply vanished from the picker — October 2026 went missing that way
      // (Eric, 2026-11-05: "I dont see october as an option on here"). Nothing
      // runs the snapshot on a schedule, so a forgotten month is the normal
      // failure, and it has to show up as a month with a warning, not as no month.
      var snapshotted = {};
      ctx.history.forEach(function(h) { snapshotted[h.period] = true; });
      var firstSeen = Object.keys(snapshotted).sort()[0] || currentPeriod();
      var periodsAvailable = [];
      for (var pp = currentPeriod(); pp >= firstSeen; pp = priorPeriod(pp, 1)) {
        periodsAvailable.push(pp);
        if (periodsAvailable.length > 60) break;
      }
      // Closed months with no tier rows: their multiplier, streak awards and
      // review bonus cannot be computed, so every total for them understates.
      var missingSnapshot = periodsAvailable.filter(function(m) {
        return m !== currentPeriod() && !snapshotted[m];
      });

      var payload = {
        success: true,
        period: period,
        period_label: monthLabel(period),
        periods_available: periodsAvailable,
        periods_missing_snapshot: missingSnapshot,
        tier_snapshot_missing: period !== currentPeriod() && !snapshotted[period],
        is_current_month: period === currentPeriod(),
        people: people.sort(function(a, b) {
          var d = (b.totals.owed_cash + b.totals.unrecorded_cash) - (a.totals.owed_cash + a.totals.unrecorded_cash);
          if (d) return d;
          return (b.score || 0) - (a.score || 0);
        }),
        programs: programStatuses(period, ar, review, ctx.roster, ctx, sales, adv),
        answer_rate_stores: ar.stores || [],
        review_stores: Object.keys(review.byStore).map(function(k) { return review.byStore[k]; }),
        review_named: review.namedByPerson,
        totals: totals,
      };

      if (action === "statement") {
        payload.statement = composeStatement(payload);
        payload.statement_markdown = composeStatement(payload, true);
      }
      return json(payload);
    }

    // ── Everything unpaid or unrecorded, across months ──
    if (action === "outstanding") {
      var months = Math.max(1, Math.min(24, parseInt(searchParams.get("months") || "8", 10)));
      var ctx2 = await loadPeriod(currentPeriod());
      var periods = [];
      for (var i = 0; i < months; i++) periods.push(priorPeriod(currentPeriod(), i));
      // Nothing before the first month with tier rows — scanning further back
      // asks the answer-rate route for months with no data and returns noise.
      // But every month AFTER it stays, snapshot or not: filtering on "has tier
      // rows" dropped October 2026 entirely, so its answer-rate bonuses never
      // appeared as outstanding just because nobody had run the tier snapshot.
      var known = {};
      ctx2.history.forEach(function(h) { known[h.period] = true; });
      var firstKnown = Object.keys(known).sort()[0] || currentPeriod();
      periods = periods.filter(function(p) { return p >= firstKnown; });
      var missingSnap2 = periods.filter(function(p) { return p !== currentPeriod() && !known[p]; });

      var reviewByPeriod = {};
      periods.forEach(function(p) { reviewByPeriod[p] = reviewBonusForPeriod(ctx2, p); });

      // One answer-rate pass per period. Sequential on purpose: each pass is
      // several large reads and firing them all at once has timed out the
      // function before.
      var arByPeriod = {}, salesByPeriod = {}, advByPeriod = {};
      for (var k = 0; k < periods.length; k++) {
        arByPeriod[periods[k]] = await answerRateForMonth(periods[k]);
        salesByPeriod[periods[k]] = await salesForMonth(periods[k]);
        advByPeriod[periods[k]] = await advancedForMonth(periods[k], ctx2.roster);
      }

      var rows = [];
      periods.forEach(function(p) {
        ctx2.roster.forEach(function(person) {
          var built = buildPerson(ctx2, person, p, arByPeriod[p], reviewByPeriod[p], p === currentPeriod(), salesByPeriod[p], advByPeriod[p]);
          built.items.forEach(function(it) {
            if (it.state !== "unpaid" && it.state !== "unrecorded") return;
            if (it.amount <= 0 && it.pto_days <= 0) return;
            rows.push({
              period: p, period_label: monthLabel(p),
              employee: built.name,
              // Where it was EARNED, which for the answer rate is the max-hours
              // store, not the roster store. This is what the ledger records.
              store: it.store || built.store,
              roster_store: built.store,
              program: it.program, event_type: it.event_type, label: it.label,
              basis: it.basis, amount: it.amount, pto_days: it.pto_days,
              unit: it.unit, state: it.state, ledger_id: it.ledger_id,
            });
          });
        });
        // Off-roster people with a tier award still owed.
        var names = {};
        ctx2.roster.forEach(function(r) { names[r.name] = true; });
        (ctx2.ledger || []).forEach(function(ev) {
          if (String(ev.event_period) !== String(p)) return;
          if (names[ev.employee_name]) return;
          if (TIER_EVENT_TYPES.indexOf(ev.event_type) < 0) return;
          if (ev.dismissed_at || ev.bonus_paid_at) return;
          var amt = Number(ev.bonus_amount) || 0;
          if (amt <= 0) return;
          rows.push({
            period: p, period_label: monthLabel(p),
            employee: ev.employee_name, store: ev.store, off_roster: true,
            program: "tier_streak", event_type: ev.event_type, label: "Tier streak (off roster)",
            basis: (ev.streak_length || 0) + " months",
            amount: ev.bonus_unit === "cash" ? money(amt) : 0,
            pto_days: ev.bonus_unit === "pto_day" ? amt : 0,
            unit: ev.bonus_unit, state: "unpaid", ledger_id: ev.id,
          });
        });
      });

      var byPerson = {};
      rows.forEach(function(r) {
        var e = byPerson[r.employee] || (byPerson[r.employee] = { employee: r.employee, store: r.store, owed_cash: 0, unrecorded_cash: 0, owed_pto: 0, unrecorded_pto: 0, rows: [] });
        e.rows.push(r);
        if (r.state === "unpaid") { e.owed_cash += r.amount; e.owed_pto += r.pto_days; }
        else { e.unrecorded_cash += r.amount; e.unrecorded_pto += r.pto_days; }
      });
      Object.keys(byPerson).forEach(function(n) {
        byPerson[n].owed_cash = money(byPerson[n].owed_cash);
        byPerson[n].unrecorded_cash = money(byPerson[n].unrecorded_cash);
      });

      var arErrors = periods.filter(function(p) { return arByPeriod[p].status !== "ok"; })
        .map(function(p) { return { period: p, reason: arByPeriod[p].reason }; });

      return json({
        success: true,
        periods_scanned: periods,
        periods_missing_snapshot: missingSnap2,
        rows: rows.sort(function(a, b) { return b.period.localeCompare(a.period) || a.employee.localeCompare(b.employee); }),
        by_person: Object.values(byPerson).sort(function(a, b) { return (b.owed_cash + b.unrecorded_cash) - (a.owed_cash + a.unrecorded_cash); }),
        totals: {
          owed_cash: money(rows.reduce(function(s, r) { return s + (r.state === "unpaid" ? r.amount : 0); }, 0)),
          unrecorded_cash: money(rows.reduce(function(s, r) { return s + (r.state === "unrecorded" ? r.amount : 0); }, 0)),
          owed_pto: rows.reduce(function(s, r) { return s + (r.state === "unpaid" ? r.pto_days : 0); }, 0),
          unrecorded_pto: rows.reduce(function(s, r) { return s + (r.state === "unrecorded" ? r.pto_days : 0); }, 0),
        },
        // Surfaced, never swallowed: a month whose answer rate could not be
        // read is a month whose bonus might be missing from this list.
        answer_rate_errors: arErrors,
      });
    }

    return json({ success: false, error: "Unknown action. Use: month, outstanding, statement" }, 400);
  } catch (e) {
    // Loud. A bonus screen that renders empty is worse than one that errors.
    console.error("[bonuses] " + action + " failed:", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

// ── The monthly note ────────────────────────────────────────────────────────
function composeStatement(p, asMarkdown) {
  var L = [];
  var h = asMarkdown ? "## " : "";
  // A month still running is a projection, not a bill. Heading, totals and
  // every line say so, because "Bonuses owed — October: $400" computed on
  // 1 October off seven hours of shifts would be a false debt.
  var live = !!p.is_current_month;
  L.push(h + (live ? "On pace — " + p.period_label + " (month still running)" : "What you owe — " + p.period_label));
  L.push("");
  if (live) {
    L.push("Nothing here is payable yet. The answer rate moves until the month closes, and the tier snapshot for " + p.period_label + " has not been taken.");
    L.push("");
  }
  var handOut = live
    ? (p.totals.in_progress_cash || 0) + p.totals.owed_cash + p.totals.unrecorded_cash
    : p.totals.owed_cash + p.totals.unrecorded_cash;
  var cash = p.totals.total_to_pay != null ? p.totals.total_to_pay : handOut;
  var pto = live
    ? (p.totals.in_progress_pto || 0) + p.totals.owed_pto + p.totals.unrecorded_pto
    : p.totals.owed_pto + p.totals.unrecorded_pto;
  var plaques = p.totals.owed_plaques || 0;
  if (cash === 0 && pto === 0 && plaques === 0) {
    L.push(live ? "Nothing on pace for " + p.period_label + " yet." : "Nothing outstanding for " + p.period_label + ".");
  } else {
    L.push((live ? "On pace: $" : "Total: $") + cash.toFixed(2)
      + (pto ? " and " + pto + " PTO day" + (pto === 1 ? "" : "s") : "")
      + (plaques ? " and " + plaques + " wall plaque" + (plaques === 1 ? "" : "s") : ""));
    L.push("  $" + handOut.toFixed(2) + " handed out, $" + (p.totals.paycheck_total || 0).toFixed(2) + " commission through the paycheck.");
    L.push("");
    p.people.forEach(function(e) {
      var t = e.totals.total_to_pay != null ? e.totals.total_to_pay
        : e.totals.owed_cash + e.totals.unrecorded_cash + (live ? (e.totals.in_progress_cash || 0) : 0);
      var tp = e.totals.owed_pto + e.totals.unrecorded_pto + (live ? (e.totals.in_progress_pto || 0) : 0);
      var tq = e.totals.owed_plaques || 0;
      if (t === 0 && tp === 0 && tq === 0) return;
      L.push((asMarkdown ? "**" : "") + e.name + (asMarkdown ? "**" : "") + " (" + (e.store || "?") + ")" + " — $" + t.toFixed(2)
        + (tp ? " + " + tp + " PTO day" + (tp === 1 ? "" : "s") : "")
        + (tq ? " + " + tq + " plaque" + (tq === 1 ? "" : "s") : ""));
      e.items.forEach(function(i) {
        if (i.state !== "unpaid" && i.state !== "unrecorded" && i.state !== "in_progress") return;
        if (i.amount <= 0 && i.pto_days <= 0 && !i.plaques) return;
        var tagText = i.state === "unrecorded" ? " [no payment recorded]"
          : i.state === "in_progress" ? " [month still running — not payable yet]" : "";
        var what = i.plaques ? "a wall plaque"
          : i.pto_days ? i.pto_days + " PTO day" + (i.pto_days === 1 ? "" : "s")
          : "$" + i.amount.toFixed(2);
        L.push("  • " + i.label + ": " + what + " — " + i.basis + tagText);
      });
      var ep = e.paycheck;
      if (ep && ep.status === "ok" && (ep.total || 0) > 0) {
        var bits = (ep.items || []).filter(function(x) { return x.amount > 0; })
          .map(function(x) { return x.label + " $" + x.amount.toFixed(2); });
        if ((ep.tier_bonus || 0) > 0) bits.push("tier multiplier $" + ep.tier_bonus.toFixed(2));
        (ep.advanced && ep.advanced.items || []).forEach(function(x) {
          if (x.amount > 0) bits.push(x.label + " $" + x.amount.toFixed(2));
        });
        L.push("  • Commission: $" + ep.total.toFixed(2) + " — " + bits.join(", "));
      }
    });
  }
  // Streak watch — the whole point of the note.
  var watch = p.people.filter(function(e) {
    return e.bonus_eligible && e.has_month && (e.streak.gold.months_to_next === 1 || e.streak.platinum.months_to_next === 1);
  });
  if (watch.length) {
    L.push("");
    L.push((asMarkdown ? "### " : "") + "One month away from an award");
    watch.forEach(function(e) {
      if (e.streak.gold.months_to_next === 1) L.push("  • " + e.name + ": " + e.streak.gold.months + " months at Gold+ — one more completes a run ($100)");
      if (e.streak.platinum.months_to_next === 1) L.push("  • " + e.name + ": " + e.streak.platinum.months + " months at Platinum+ — one more earns a PTO day");
    });
  }
  if (p.totals.paycheck_total > 0) {
    L.push("");
    L.push((asMarkdown ? "### " : "") + "How the commission splits");
    L.push("  Per-repair $" + (p.totals.paycheck_base || 0).toFixed(2)
      + " + tier multiplier $" + (p.totals.paycheck_tier || 0).toFixed(2)
      + ((p.totals.paycheck_advanced || 0) > 0 ? " + advanced repairs $" + p.totals.paycheck_advanced.toFixed(2) : "")
      + " = $" + (p.totals.paycheck_total || 0).toFixed(2) + " across the team, paid through payroll.");
  }

  var advProg = (p.programs || []).filter(function(x) { return x.key === "advanced_repairs"; })[0];
  if (advProg && (p.totals.paycheck_advanced || 0) > 0 && /NOT locked/.test(advProg.detail)) {
    L.push("");
    L.push("  • $" + p.totals.paycheck_advanced.toFixed(2) + " of advanced-repair commission has not been locked for "
      + p.period_label + ", so nothing records it as paid. Lock the month on the Advanced Repair Log once it is.");
  }

  var gaps = (p.programs || []).filter(function(x) { return x.status === "no_data" || x.status === "partial" || x.status === "error"; });
  if (gaps.length) {
    L.push("");
    L.push((asMarkdown ? "### " : "") + "Programs that could not be fully computed");
    gaps.forEach(function(g) { L.push("  • " + g.label + ": " + g.detail); });
  }
  return L.join("\n");
}

// ────────────────────────────────────────────────────────────────────────────
export async function POST(request) {
  if (!supabase) return json({ success: false, error: "Supabase not configured" }, 500);

  // Writing a payment record is an admin act. Managers can read the screen;
  // only Eric marks money paid.
  var gate = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!gate.authorized) return gate.response;
  var who = (gate.result && gate.result.user) || {};

  var body;
  try { body = await request.json(); } catch (e) { body = {}; }
  var action = body.action;
  var stamp = new Date().toISOString();
  var byLine = "marked by " + (who.name || who.email || "admin") + " on " + stamp.slice(0, 10);

  try {
    // Mark an existing ledger row paid (any program, including tier awards).
    if (action === "mark_paid" || action === "unmark_paid") {
      if (!body.ledger_id) return json({ success: false, error: "ledger_id required" }, 400);
      var paid = action === "mark_paid";
      var upd = {
        bonus_paid_at: paid ? stamp : null,
        notes: body.notes != null ? body.notes : (paid ? byLine : null),
      };
      var r1 = await supabase.from("tier_celebrations").update(upd).eq("id", body.ledger_id).select();
      if (r1.error) return json({ success: false, error: r1.error.message }, 500);
      if (!(r1.data || []).length) return json({ success: false, error: "No ledger row with id " + body.ledger_id }, 404);
      return json({ success: true, row: r1.data[0] });
    }

    // Record a payment for a program that has no ledger row yet (answer rate,
    // review bonus, or a one-off). Idempotent via the table's unique index on
    // (employee_name, store, event_period, event_type).
    if (action === "record_payment") {
      var need = ["employee", "store", "period", "event_type"];
      for (var i = 0; i < need.length; i++) {
        if (!body[need[i]]) return json({ success: false, error: need[i] + " required" }, 400);
      }
      if (OWNED_EVENT_TYPES.indexOf(body.event_type) < 0) {
        // Tier awards are written by tier-history. Creating one here would make
        // two routes the source of the same dollars.
        return json({ success: false, error: "event_type must be one of " + OWNED_EVENT_TYPES.join(", ") + " — tier awards are written by tier-history and can only be marked, not created" }, 400);
      }
      var amount = Number(body.amount);
      if (!isFinite(amount) || amount < 0) return json({ success: false, error: "amount must be a non-negative number" }, 400);
      var row = {
        employee_name: body.employee,
        store: String(body.store).toLowerCase(),
        event_type: body.event_type,
        event_period: body.period,
        bonus_amount: money(amount),
        bonus_unit: body.unit || "cash",
        bonus_paid_at: body.paid === false ? null : stamp,
        notes: body.notes || byLine,
      };
      var r2 = await supabase
        .from("tier_celebrations")
        .upsert(row, { onConflict: "employee_name,store,event_period,event_type", ignoreDuplicates: false })
        .select();
      if (r2.error) return json({ success: false, error: r2.error.message }, 500);
      return json({ success: true, row: (r2.data || [])[0] || null });
    }

    // Mark every outstanding item in one month paid, in one go. Returns what it
    // did per item rather than a count, so a partial failure is visible.
    if (action === "mark_month_paid") {
      if (!body.period) return json({ success: false, error: "period required" }, 400);
      // The running month's answer rate is still moving. Settling it in bulk
      // would pay on a number that is not final yet.
      if (body.period === currentPeriod()) {
        return json({ success: false, error: currentPeriod() + " is still running — its answer rate is not final. Settle it after the month closes." }, 409);
      }
      var ctx = await loadPeriod(body.period);
      var ar = await answerRateForMonth(body.period);
      if (ar.status !== "ok") {
        // Refuse rather than mark a partial month paid and have the rest look
        // settled when it never was.
        return json({ success: false, error: "Answer rate could not be computed for " + body.period + " (" + ar.reason + "), so this month cannot be settled in bulk. Mark items individually." }, 503);
      }
      var rbs = reviewBonusForPeriod(ctx, body.period).byStore;
      var salesM = await salesForMonth(body.period);
      var advM = await advancedForMonth(body.period, ctx.roster);
      var inProg = false; // guarded above
      var results = [];
      for (var j = 0; j < ctx.roster.length; j++) {
        var built = buildPerson(ctx, ctx.roster[j], body.period, ar, rbs, inProg, salesM, advM);
        for (var m = 0; m < built.items.length; m++) {
          var it = built.items[m];
          if (it.state !== "unpaid" && it.state !== "unrecorded") continue;
          if (it.amount <= 0 && it.pto_days <= 0) continue;
          if (it.ledger_id) {
            var u = await supabase.from("tier_celebrations")
              .update({ bonus_paid_at: stamp, notes: byLine + " (whole month)" })
              .eq("id", it.ledger_id).select("id");
            results.push({ employee: built.name, program: it.program, ok: !u.error, error: u.error ? u.error.message : null });
          } else {
            var ins = await supabase.from("tier_celebrations").upsert({
              employee_name: built.name,
              store: String(it.store || built.store || "").toLowerCase(),
              event_type: it.event_type,
              event_period: body.period,
              bonus_amount: money(it.amount || it.pto_days),
              bonus_unit: it.unit || "cash",
              bonus_paid_at: stamp,
              notes: byLine + " (whole month)",
            }, { onConflict: "employee_name,store,event_period,event_type", ignoreDuplicates: false }).select("id");
            results.push({ employee: built.name, program: it.program, ok: !ins.error, error: ins.error ? ins.error.message : null });
          }
        }
      }
      var failed = results.filter(function(r) { return !r.ok; });
      return json({
        success: failed.length === 0,
        period: body.period,
        marked: results.filter(function(r) { return r.ok; }).length,
        failed: failed.length,
        results: results,
      }, failed.length ? 207 : 200);
    }

    if (action === "settle_through") {
      if (!body.period) return json({ success: false, error: "period required (YYYY-MM, inclusive)" }, 400);
      if (body.period >= currentPeriod()) {
        return json({ success: false, error: "Cannot settle through " + body.period + " — that month is not finished." }, 409);
      }
      var ctxS = await loadPeriod(body.period);
      var knownP = {};
      ctxS.history.forEach(function(h) { if (h.period <= body.period) knownP[h.period] = true; });
      var plist = Object.keys(knownP).sort();
      var note = "bulk reconciliation through " + body.period + " by " + (who.name || who.email || "admin")
        + " on " + stamp.slice(0, 10) + " — settled as a backlog, not verified item by item";
      var done = [], failures = [];
      for (var pi = 0; pi < plist.length; pi++) {
        var per = plist[pi];
        var arS = await answerRateForMonth(per);
        if (arS.status !== "ok") { failures.push({ period: per, error: arS.reason }); continue; }
        var rbS = reviewBonusForPeriod(ctxS, per).byStore;
        var salesS = await salesForMonth(per);
        var advS = await advancedForMonth(per, ctxS.roster);
        for (var ri = 0; ri < ctxS.roster.length; ri++) {
          var b2 = buildPerson(ctxS, ctxS.roster[ri], per, arS, rbS, false, salesS, advS);
          for (var ii = 0; ii < b2.items.length; ii++) {
            var it2 = b2.items[ii];
            if (it2.state !== "unpaid" && it2.state !== "unrecorded") continue;
            if (it2.amount <= 0 && it2.pto_days <= 0) continue;
            var res2;
            if (it2.ledger_id) {
              res2 = await supabase.from("tier_celebrations")
                .update({ bonus_paid_at: stamp, notes: note }).eq("id", it2.ledger_id).select("id");
            } else {
              res2 = await supabase.from("tier_celebrations").upsert({
                employee_name: b2.name,
                store: String(it2.store || b2.store || "").toLowerCase(),
                event_type: it2.event_type,
                event_period: per,
                bonus_amount: money(it2.amount || it2.pto_days),
                bonus_unit: it2.unit || "cash",
                bonus_paid_at: stamp,
                notes: note,
              }, { onConflict: "employee_name,store,event_period,event_type", ignoreDuplicates: false }).select("id");
            }
            if (res2.error) failures.push({ period: per, employee: b2.name, program: it2.program, error: res2.error.message });
            else done.push({ period: per, employee: b2.name, program: it2.program, amount: it2.amount, pto_days: it2.pto_days });
          }
        }
      }
      return json({
        success: failures.length === 0,
        through: body.period, periods: plist,
        settled: done.length, failed: failures.length,
        total_cash: money(done.reduce(function(a, d) { return a + (d.amount || 0); }, 0)),
        total_pto: done.reduce(function(a, d) { return a + (d.pto_days || 0); }, 0),
        items: done, failures: failures.slice(0, 20),
      }, failures.length ? 207 : 200);
    }

    return json({ success: false, error: "Unknown action. Use: mark_paid, unmark_paid, record_payment, mark_month_paid, settle_through" }, 400);
  } catch (e) {
    console.error("[bonuses] POST " + action + " failed:", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
