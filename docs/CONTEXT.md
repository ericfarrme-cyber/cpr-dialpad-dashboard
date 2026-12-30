# CPR Dashboard — Business Context & Current State

**Last updated:** 2026-12-30 (tech damages tracking § 10bx — all three stores swept and imported for Nov + Dec) — was 2026-12-28 (Matt's 12-22 list + the warranty grader § 10bw, all live) — was 2026-12-09 (Matt's 12-09 "Additional Dashboard Changes": Store Breakdown, Inventory Manager / Advanced Repair Manager duties with a Store Tasks page, store expense budget, expanded employee record with offer letters, Square refund question on the close-out, Price & Demand store chips, notes flag fix § 10bs. `migration_store_ops.sql` waiting on Eric; grading-prompt and ADP-average changes waiting on sign-off) — was 2026-12-05 (Matt's "Dashboard Changes": Attendance admin-only with any-day navigation, a person picker and a review queue; payroll import locked down and now keeps per-person lines; new Labor tab — labor cost per store per day from the uploaded payroll, against revenue and GP § 10bp. Two migrations waiting on Eric) — was 2026-12-03 (Attendance tab — late clock-ins from WhenIWork, judged on the raw punch because six November timesheets had been moved earlier after the punch § 10bo) — was 2026-11-05 (October's tier snapshot was never run, so the Bonus Ledger dropped the month entirely — now run, Aerick owed $100, monthly cron added, review bonus starts November § 10bg; the review sync is probably one API-key checkbox away, not weeks, and the Google Cloud free trial ends 25 Nov § 10bf) — was 2026-11-05 (we hold 1.95% of our own reviews — named credits are near-blind on the three main pages, and the fix is the Business Profile API, built but not yet runnable § 10bd; review bonus now on the Paycheck § 10be) — was 2026-11-05 (a 1:52 AM call was counted against Fishers — `date_started` holds TWO clocks and a blank `availability` was being read as "open" § 10bc) — was 2026-11-03 (promotions migration run — flash sales and the messages board are live; TV review target settled at 10, one number, the one that pays § 10bb) — was 2026-11-03 (NEW RULE 7 — open the dashboard and look at it, every time; the first audit found two screens reporting the wrong month and two TV screens sized by their content § 10bb) — was 2026-11-03 (Eric settled the two named-credit rules and the floor gate took the whole queue to zero § 10ay; flash sales + store messages + a fourth TV screen, and a missing table must never take a working screen down § 10az; Matt's instruction doc § 10ba) — was 2026-11-03 (counter sales were the only thing scoring zero, and excluding them moves no tier — Eric asked, and that was the right question § 10av; My Reviews was quoting a DEAD RULE, $5/photo, not just missing data § 10aw; Indy already rings the most HDMI at the lowest price § 10ax) — was 2026-11-02 (the review board AND the payable credits queue were all-time tallies for a monthly bonus — both scoped § 10au) — was 2026-10-27 (we do NOT text customers — the app had been telling staff to § 10at; TV board was clipping its own cards at 1080p § 10as; TV dash link on every page § 10aq; "Where to ask for a review" per tech — and two corrections to my own first cut, one of which would have had two screens disagree about pay § 10ar) — was 2026-10-27 (Matt's 10-23 call built out § 10am — TV reviews screen + the duplicate-listings corruption, the agent's own discount record, two reasons the register message stays quiet, damaged & defective parts, charges waived; GP now credited to the repairer, $20,291.80 recovered § 10an; by-month bars overflow fixed) — **2026-10-30: review bonus simplified to every-review-counts, which made the tier exact and deleted the five-star blocker § 10ao; then the 1★ became a DEDUCTION — halve, then zero, on evidence only § 10ap** — 2026-10-29: franchisor owns the nine department listings, which costs the review bonus almost nothing § 10ao — was 2026-10-08 (Matt's Amex filed § 10ak, non-phone bonus settled at $50 § 10aj; September tier snapshot, Bonus Ledger § 10ag–10ai; Indy opening dead zone § 10ae, Google tracking § 10af; the free closers § 10ad; 09-28 meeting Tier 1+2 § 10ac; Matt's 09-23 email § 10ab; shrinkage import, sheet-health + P&L nudges on the Morning Brief; booking engine — one way in, shorthand search, discount evidence, part + deposit, follow-up expiry — § 10x)
**Maintainer:** update Open items + Recent changes at the end of every session.

---

## 1. The business

**Focused Technologies LLC** — Eric Farr, owner. Three CPR Cell Phone Repair franchise stores:

| Store | Notes |
|---|---|
| **Fishers** | Busiest, "model store." Highest appointments (~48/month), best accessory sales (~$3k/month), 88% answer rate (inflated by Alyssa's test calls). |
| **Bloomington** | College town (IU). Slowest in summer, busiest Sept–Oct. Franchise renewal in progress (5-yr). Two Dialpad departments ("CPR Bloomington" + "CPR Bloomington 2"). Soldering gap since Luke moved to Indy. Landlord doing ~$1,500 drywall/insulation repair (AC condensation). |
| **Indianapolis** (downtown) | Slower relative to others lately; heavy on insurance claims. Inventory has been cleaned up by Duncan over the past months (drives visible shrinkage). |

Seasonality: Sept/Oct Bloomington carries; Nov/Dec Indy + Fishers carry (Thanksgiving week off; December is tough).

### People
- **Eric Farr** — owner. Makes all comp decisions. Sign-off required for anything payroll.
- **Matt Slade** — area manager. Lives downtown Indy now (~10 min from Indy store). Primary dashboard user. Payroll split 1/5 per store + 2/5 corporate overhead. Alternating Saturdays at Fishers with Duncan.
- **Duncan Hitti** — advanced repair manager (consoles, computers, tablets, soldering). Works Indy; goes to Bloomington ~2x/month minimum for oversight/training. Non-phone repair bonus being built for him. **Owed $100 streak bonus** (§ 9). Honest about shrinkage; has been cleaning up Indy inventory.
- **Alyssa Parent** — Fishers. Star employee: ~$93 GP/ticket, $170 Pro Points in one day, does advanced repairs, spent months cleaning Fishers inventory. Does test calls to Fishers (inflates answer rate). **Owed $200 + 1 PTO day** (§ 9). Needs to work ≥1 Saturday/month.
- **Aaron / Aerick Long** — Fishers. **Owed $100 streak bonus** (§ 9). Dialpad transcribes name as "Eric" → roster alias `{eric,erik,derek,arick}`. Wrist injury Aug 2026 (basement flood). Reasonable about answer-rate changes.
- **Luke Stirling** — **Owed $100 streak bonus** (§ 9). Moved Bloomington → Indy Aug 2026 on short notice; can solder. Old RepairQ hourly rate was polluting ticket profit on older tickets. "Still not amazing" on GP.
- **Alec** — Bloomington. Reliable, initiative, good customer service, learning; forgets to ask for appointment sometimes; needs coaching on ticket notes (final call, "ready for pickup"). Willing to drive to Indy for soldering training.
- **Andrew** — Bloomington new hire (started ~Aug 18, 2026). Candidate for soldering training alongside Alec.
- **Sam (Samuel Tomey)** — Indy; can solder.
- **Mahmoud Awad, Joseph Ciceu, Matthew Ziegler** — active roster.
- **Ziggy, Gabe, Johnny, Tyler** — former employees; referenced re: inventory mess / prior low performance.

### Staffing math (from 8/17)
9 techs across 3 stores, 2/store/day target = 42 shifts/week; ~40 covered when everyone works 5 days. Decision: **no part-timer** (~$1,500/mo not worth covering ~2 single-person days). Fishers Saturdays: Matt/Duncan alternate; Alyssa ≥1 Saturday/month.

---

## 2. Compensation structures (payroll-sensitive)

### Answer-rate bonus — CURRENT (in code)
≥90% = $100, ≥85% = $75, ≥80% = $50. Highest tier only. Employee assigned to their max-hours store.
**Answered calls under 15 seconds are excluded from 2026-09 forward** (Eric, 2026-08-31) — test
calls, hangups, misdials, wrong numbers. **Forward-only**: retroactively this drops Fishers and
Bloomington under 80% in July and Bloomington in August, clawing back $50 bonuses already earned.
Constants live at the top of `answer-rate-bonus/route.js`
(`SHORT_CALL_EFFECTIVE_PERIOD`, `SHORT_CALL_MIN_MINUTES`). ⚠ `talk_duration` is in **MINUTES** —
15s is `0.25`; writing `< 15` matches every call ever recorded and zeroes every rate.
Expected first clean month: **September 2026**. Measured effect if it had applied:
Jul 80.4/80.4/79.2 → 77.6/79.1/77.6 · Aug 87.5/80.4/82.0 → 85.4/79.7/80.5.
**A caller who hangs up before any phone rings, or a miss that rang 3 seconds or less, is not a miss from 2026-11** (Eric, 2026-11-10; § 10bi).
Forward-only for the same reason as the short-call rule.

### Answer-rate bonus — AGREED DIRECTION (NOT YET IMPLEMENTED, exact table pending Eric)
With two people per shift: **85% becomes the bonus floor, 90% is the expectation, <80% is poor performance.** Eric has NOT confirmed the exact new tier table or effective month. **Sequencing: test-call scrub first → one clean month → then re-tier.**

### Duncan non-phone repair bonus — **IMPLEMENTED, rate settled at $50**
- Scope: **consoles + tablets + computers + miscellaneous** repair profit (revenue − COGS), all three stores combined.
- $100 for hitting **$15,000/month**, plus **$50 per FULL $1,000 above**; partial thousands do not pay.
  ~~$75 per $1,000 (Eric said $75 twice; Matt floated $50 — confirm)~~ **RESOLVED 2026-10-08 at $50.**
  The rule has been live in `app/api/dialpad/advanced-repair-traffic/route.js` since 2026-09-01
  (`BONUS_THRESHOLD` 15000 / `BONUS_BASE` 100 / `BONUS_PER_1000` 50) and renders on the Non-Phone
  Repair Traffic tab. Eric settled it by showing that card. ⚠ This entry previously said "NOT YET
  IMPLEMENTED", and the Bonus Ledger repeated that — both were wrong; only the wiring into the
  ledger was missing.
- Baseline reference: $12,615 avg Jan–Jul 2026; July ~$12–13.5k. Fairer baseline window is Mar–Jul (Duncan not in role Jan–Feb).
- **Blocked until Daily Profit accuracy is fixed and closed-ticket sync works.**

### Streak / tier bonus
$100 per completed run of 3 consecutive months at Gold+ tier. **Recurring** — a sustained streak
earns again at 6, 9, 12 months (Eric confirmed 2026-08-31). 3 consecutive months at Platinum+ earns
1 PTO day on the same repeating basis. Eligibility is `employee_roster.bonus_eligible`, NOT the
`role` label. **Working as of 2026-08-31** (was broken since inception — see Open items #1);
Mar–Aug backfilled, payouts owed in § 9.

### Google review bonuses
10 minimum/month; $5/employee per review above 10; $5/employee per photo review regardless of count.

### Shrinkage policy (agreed 8/17)
Cleanup-era shrinkage gets a pass **through end of August 2026**; from September it counts. Intent: shrinkage eventually factors into bonuses. Last month: ~$2,077 combined ($780 damage, ~$1,200 shrinkage; ~$400/store shrinkage is "average").

---

## 3. Profitability reference (Jan 2026 base expenses)
- **Bloomington:** rent $2,511 / internet $508 / electric $220 / VoIP $150
- **Fishers:** rent $5,520 / internet $508 / electric $430 / VoIP $150
- **Indianapolis:** rent $4,300 / internet $485 / electric $450 / gas $200 / VoIP $150
- All stores: royalty 5%, CPR ad $285, tech $95, budget $50
- Other income: Fieldprint payouts (~$1,400–1,500 some months), LCD credits (last received June 2026; two boxes shipped Aug)
- Area manager payroll split: 1/5 per store + 2/5 corporate overhead

Google listing links: Fishers `share.google/boLKmW7TWqLQMaUsY`, Bloomington `share.google/0XO2eEVlRVWHrUpGC`, Indianapolis `share.google/uNhlR2bdbFSjbF360`

---

## 4. The June 2026 outage (why the rules exist)
Grading/audit pipeline hardcoded `claude-sonnet-4-20250514`, retired June 15, 2026. Every AI call failed **silently** (`catch → {success:false}` HTTP 200) for ~8 days across 12 routes. Fixed via global replace → `claude-sonnet-4-6`. Same week: PostgREST max-rows cap (546) found clipping reads → raised to 100,000; `call-leaders` made cap-immune via pagination. Left a **June 15–23 hole** in `audit_results` and `ticket_grades` that has not been backfilled.

---

## 5. OPEN ITEMS (priority order)

### Priority 1 — Money owed & broken numbers
1. ~~**Streak bonus not calculating.**~~ **FIXED + BACKFILLED 2026-08-31.** Root cause was never
   the streak math — `computeStreaks()` was correct. `employee_tier_history` had **never received a
   single row**, so every streak was 0. Six defects, all confirmed against the live DB:
   (a) the snapshot wrote `updated_at`, but the column is `recorded_at` — PostgREST rejected every
   upsert; (b) `tier_celebrations` **did not exist** (PGRST205), silently no-opping 8 call sites;
   (c) `snapshotPeriod` HTTP-fetched `/scorecard` and `/sales` from inside a route (gotcha #1) and
   needed `NEXT_PUBLIC_BASE_URL`, which is not set in Vercel — now invoked in-process;
   (d) it returned `success:true` with `written:0`, which is how an empty table went unnoticed;
   (e) `priorPeriod(p, 0)` returned the *previous* month (`n = n || 1`), so backfill skipped the
   current month and did another twice; (f) streak math read the whole history table instead of
   history **up to** the period being snapshotted, so a re-run paid the same 3-month run once per
   period (Aerick briefly showed 5 × $100).
   **Payout is $500 + 1 PTO day, not the $200 expected** — see § 9. Ran
   `sql/migration_tier_celebrations.sql`. 43 history rows, 12 events, Mar–Aug 2026.
   **Still owed: Eric pays these out manually.** Nothing marks them paid yet — use the AdminTab
   celebration queue (`mark_paid`), which works now that the table exists.
2. **Daily Profit inaccurate.** **DIAGNOSED 2026-08-31 — it is a COVERAGE bug, not a math bug.** The $1,112.35 "third view" is simply **8/13's total**, not a competing figure for 8/14. Verified ticket 16346808 against RepairQ: our stored `gross_profit` ($241.06) matches RepairQ's own Analytics panel to the penny, so `gross_profit = gross_sales − discount − cost` is CORRECT and the discount is **not** double-counted (an earlier theory, disproved). Since every captured ticket matches, the $253.39 gap can only be tickets never captured → this is a subset of item 3. Two real bugs remain, **both in the Chrome extension's scraping, not in this repo** (`tickets/route.js` stores what the extension sends, unmodified): (a) `total_collected` is `gross_sales` verbatim on 815/815 discounted tickets — 16346808 stores $403.99 but the customer paid $313.32; it IS shown to employees in MyPerformanceTab. (b) 13 rows compute GP wrongly — 5 floored at $0.00 where the result goes negative, 4 drop `total_cost` entirely. **Ticket numbers are franchise-global (0.042% density), so missing tickets CANNOT be found by gap analysis** — diff against RepairQ's day view instead. Superseded:  Candidates: discount double-count/miss, duplicate ticket rows, stale wage rates (Luke's old RepairQ hourly). Feeds GP/hour (reads $75; floor quote is $80) and will feed Duncan's bonus. **Do a one-day line-by-line reconciliation of `ticket_grades` vs RepairQ before touching code.**
3. **RepairQ sync only pulls active tickets.** **REFRAMED 2026-08-31 - this is probably NOT a code
   bug.** `getTicketLinksFromReport()` in `extension/content.js` scrapes ticket links from whatever
   RepairQ report is on screen; there is **no status filter anywhere in the extension**. So "only
   active" is a consequence of which report the batch is run against. Try running it on a report
   whose date range + status cover closed tickets before writing any sync code - `check_graded`
   skips already-graded tickets, so a wider re-run is cheap. This is also the cause of the Daily
   Profit gap in item 2. Original note: Closed tickets don't sync → Matt manually marks closed; Alyssa/Duncan advanced-repair bonuses showed $0. Need: sync closed tickets + "re-sync all" that refreshes financials on stored tickets so wage-rate fixes propagate backward. Loud failures.
4. **June 15–23 backfill.** Re-run audit cron over the window + batch-grade June 15–23 tickets via extension (skip-graded makes it cheap). Two Fishers conversions depend on it: Timothy Bailey appt 6/16 → ticket #16075332; Jennifer Coffield appt 6/17 → ticket #16079316. `verify-conversions` 14-day window may need manual widen/rerun.

### Priority 2 — Answer-rate integrity (before re-tier)
5. **Test-call detection.** **PARTIALLY SHIPPED 2026-08-31** - the duration half is live: answered
   calls under 15s are excluded from the answer rate from 2026-09 (see § 2), and the response now
   returns `short_calls_excluded` / `answered_before_short_exclusion` so the count can be displayed.
   **Still open:** the transcript-based half (flag transcript-is-just-"test" as a third category),
   and actually surfacing the excluded count in the UI. Note the duration filter is a broader net
   than test-call detection - it also removes hangups, misdials and wrong numbers, which is
   intended but means the excluded count is NOT purely test calls. Original spec: Staff will say only "test" on test calls (Matt owns telling them). Dashboard: flag transcript-is-just-"test" as third category (not opportunity, not existing), exclude from answer-rate denominator, **display test-call count** so testing stays visible/praised. Going-forward only, no retroactive scrub.
6. **Store-level opportunity/existing split** in Call Performance summary (exists at employee level; surface at store level).
7. ~~**Verify short-call filter**~~ **ANSWERED 2026-08-31: there is NO short-call filter anywhere.**
   The denominator is `answered` (from the `daily_call_volume` view) + open missed. Neither consults
   `talk_duration` or `ringing_duration`, and `is_answered` is set purely from the category string in
   `saveCallRecords`.
   **⚠ UNITS TRAP — `call_records.talk_duration` and `ringing_duration` are stored in MINUTES, not
   seconds.** Verified: **0 rows above 60 across all 28,853 records**; median answered call 1.68
   (≈101s), max 32.72 (≈33 min); ringing median 0.17 (≈10s). Writing `talk_duration < 60` to mean
   "under a minute" matches EVERY call and zeroes the answer rate. Under one minute is `< 1.0`.
   Note `lib/dialpad-stats.js:221` divides Dialpad's ms `duration` by 1000 (→ seconds), which does
   **not** match what is actually stored — check the unit before trusting either path.

   Measured impact of excluding answered calls under 60s (Aug 2026) — lands in the predicted 5–10% band:

   | store | answered | <15s | <60s | open missed | rate now | excl <60s | delta |
   |---|---|---|---|---|---|---|---|
   | fishers | 456 | 76 | 186 | 65 | 87.5% | 80.6% | −6.9 |
   | bloomington | 414 | 17 | 79 | 101 | 80.4% | 76.8% | −3.6 |
   | indianapolis | 498 | 49 | 152 | 109 | 82.0% | 76.0% | −6.0 |

   Fishers has **16.7%** of answered calls under 15s vs Bloomington **4.1%** — 4×, consistent with
   the test-call theory in item 5. The 87.5% also corroborates the "88%" in § 7.
8. Expectation: rates drop ~5–10% when clean. Matt frames it as "your real number was always this."

### Priority 3 — Comp changes (need Eric sign-off)
9. Answer-rate re-tier (exact table + effective month pending).
10. Duncan non-phone bonus formula ($75 vs $50 per $1k pending; blocked on #2 and #3).

### Priority 3.5 — From the 2026-09-10 meeting (NEW)
10a. ~~**Zero / negative profit ticket report.**~~ **SHIPPED 2026-09-10** as a fourth view inside Ticket Compliance (`components/ZeroProfitTickets.js`, `app/api/dialpad/zero-profit/route.js`). Three buckets rather than one number, which is the part that makes it trustworthy: **172 real losses (−$6,128.37)**, **81 true zeros**, and **19 "not captured"** — stored $0 but the line items disagree. Twelve of those 19 are hiding **$1,260.45 of real profit** the grader never captured and seven are losses floored up to zero, so they are excluded from every total and grouping. Group by employee / month / store, click a row to filter, ticket numbers link to cpr.repairq.io. `gross_profit` is shown as stored, never recomputed — 25 of the 272 disagree with sales − discount − cost because the RepairQ export accounts for returns.
10b. ~~**Ticket views show former staff and non-humans.**~~ **SHIPPED 2026-09-10** (`c3e1600`). `tickets/route.js` `action=stats` canonicalises names through `lib/roster-resolver.js` (`resolveNamePersonish` flips "Last, First" and accepts a two-token agreement, so "Sam Tomey" → "Samuel Tomey"; "Alex Ferguson" is correctly rejected); `empStats` is active roster only, former staff sit in `empStatsOther` behind a "Show former staff" toggle in ComplianceTab, and `isSystemActor` drops "Assurant ServiceNetwork" / "API". Read path only. Original finding: `ticket_grades.employee_added` held 22 distinct names, 13 off the active roster across 837 tickets.
10c. ~~**Price sensitivity + call-to-repair conversion.**~~ **SHIPPED 2026-09-10** as its own tab (`components/PriceDemandTab.js`, `app/api/dialpad/price-demand/route.js`, `lib/device-model.js`). Baseline over 6 months: **3,712 opportunity calls, 53.5% offered an appointment, 18.0% became a repair.** Per model: list, average discount, selling price, full-price vs discounted counts, repairs, profit, and a monthly calls-vs-repairs trend. **PS5 is the biggest demand at 306 calls, 34.3% conversion, 67% of repairs discounted ($160.77 → $123.24). iPhone 17 Pro Max is the opposite: $316 list, 5.1% discount, 19.7% conversion — the price-sensitivity case with a number on it. Xbox Series S converts 5.9% despite a 79% appointment-offer rate**, so something breaks after the offer. ⚠ Deliberately does NOT claim a price change caused a volume change; the monthly trend supports the before/after test Eric described instead.
10d. **Google reviews across three listings.** `google_reviews` is keyed `(period, store)` with **no listing dimension**, so it cannot separate repairs / computers-electronics / consoles. The console listing has **2 reviews** and the computer listing carries a **3-star**. Needs a schema change. Competitive urgency: **Carmel 565 vs Fishers 639**, Carmel took 6 reviews in a week to Fishers' 6 in a month, and their owner told Matt they intend to catch us.
10e. **Store-level review bonus (needs Eric sign-off).** Eric's preference is deliberately simple — *"the store with the most reviews gets another twenty-five dollars on their bonus"* — rather than per-review accounting. Exact rule and effective month not set. ⚠ Google now asks reviewers whether they were incentivised and suppresses the review if they say yes: **never pair a review request with a discount.**
10f. **January + February 2026 profitability backfill.** Data entry, not a build. Roughly **−$6,000 combined** (January snowstorm, five payrolls, New Year's closure). Until they exist the trend's YTD is honestly labelled "6 months saved" rather than a full year.
10g. **Duncan's main-dashboard permission — open.** Matt: *"you'll have to move that permissions to manager, not just admin."* He now has the Advanced Repair Traffic tab on My Performance, which Matt said he preferred anyway; whether Duncan should also reach the main dashboard tab is undecided.
10h. **Server-side alias resolution for audits.** `MyPerformanceTab` now resolves names client-side via `?action=alias_map`. The cleaner fix is resolving in the audit route so every consumer benefits and the 1500-row payload can shrink back down.
10i. **`appointments.call_id` and `.ticket_number` are 0% populated** across all 967 rows, so the stored call → appointment → ticket chain does not exist. Price & Demand works around it by matching phone numbers (100% of calls, 86% of tickets, 30-day window). Populating those columns at intake would make conversion exact instead of inferred, and would let a specific appointment be tied to the call that created it.
10j. **iPad: 70 opportunity calls, 0 repairs closed** in the same 6 months. Either the work is going elsewhere or iPad tickets are logged under a device name that does not resolve. Worth one afternoon before assuming it is demand we are losing.
10k. **Model coverage is 77.5% of calls / 92.6% of tickets.** The long tail left unresolved is genuinely exotic (AirPods, Steam Deck, Meta Quest, Chromebook, external drives). Adding rules is cheap when a category starts to matter; `lib/device-model.js` is the one place to do it.
10l. **Recharts charts keep literal colours.** They are masked out of the theme sweep because `var()` does not resolve in SVG presentation attributes. Bar fills read fine on both grounds, but `CartesianGrid` strokes are near-invisible on white. `lib/theme-colors.js` is the fix when it starts to bother anyone — ComplianceTab already uses it.
10m. ~~**Repair Price Cheat Sheet as a page.**~~ **SHIPPED 2026-09-11** as `/prices` (`components/PriceBook.js`, `app/api/dialpad/price-book/route.js`, tables `repair_prices` + `repair_price_changes`, seeded from the xlsx by `tools/parse-price-sheet.py` → `tools/import-repair-prices.mjs`; 632 rows / 177 devices, 96.5% joined to a canonical model). Linked from the appointments header, readable by every role. **Rules that must survive edits:** agents see acceptance framing ("N of M paid full price") and never an average; `avg_collected` is admin-only; only `role === "admin"` (Eric, Matt) can edit, enforced by `requireAuth(..., ["admin"])` — the UI gate is cosmetic; every change writes `repair_price_changes` **before** touching the row, one `batch_id` per bulk edit with an `effective_date` so Price & Demand can mark it; re-seeding deletes only `updated_by like 'import:*'` rows and never re-introduces a price a person set.
10n. **RepairQ's catalog is the source of truth for prices; the sheet must match it** (Eric, 2026-09-11). The register price shown is the modal `item_details[].unit_price`, which is the catalog list price *before* the line discount (verified: 24/24 iPhone 16 Pro Max OLED lines ring $259.99 with discounts $0–$139.51 recorded separately). **First ledger event, batch `198416bb`, 2026-09-11, Eric Farr:** 19 prices matched to the register — 18 iPhone OLED screens the sheet had $20–$140 *above* RepairQ (16 Pro Max $399.99 → $259.99, 16 Pro $349.99 → $239.99, 15 Pro $279.99 → $209.99…) plus Note 20 Ultra $399.99 → $349.99 and the $188.87 typo on 12 Pro Max. **Still open: iPhone 14 Battery, sheet $159.99 vs register $149.99 on 8 jobs** — the one disagreement left after the insurance fix. `/prices` → Review them → Select all → Commit adopts it in one click if the catalog is right.
10o. **"(Protected)" catalog lines are insurance claims, not prices.** The insurer sets the price per claim (S23 Ultra: $320.76, $320.47, $320.68, $319.97…), so they never match a sheet row and on the first pass 76 lines showed as "rung at the register, not on the sheet" — for screens that were. They are now counted separately (291 claims across 60 model+repair groups in 6 months; S23 Ultra 25 @ ~$320.56, S22 Ultra 21 @ ~$329.58, iPhone 15 Pro Max 17 @ ~$404.19) and shown on the card as "not a quote". Anything that reads `item_details` for pricing must exclude `/\(protected\)/i` the same way, or insurance will look like discounting.
10p. **12 register lines have no sheet row at all** — real gaps, not attribution: MacBook Pro 14" (A2918) screen $499.99 × 7, MacBook Air 15" M3 screen $500 × 6, iPhone 15 Pro Max back glass $205 × 6, Pixel 9 Pro XL screen $369.99 × 3, iPad Pro 11" 1st-gen battery/charge port, MacBook Pro 16" battery. They are listed read-only in the reconcile panel; **adding a row to the sheet from that list is the next Price Book capability.** Also unresolved: `iPhone SE3` in `lib/device-model.js`; Price & Demand does not yet draw `repair_price_changes` as markers on the monthly trend (the ledger now has its first real event to draw). **MacBook screens** ($343–$650 collected against an $899.99 sheet / $799.99 floor) are deliberately parked: Eric and Matt will reprice them as part + labour.
10q. ~~**Book this quote.**~~ **SHIPPED 2026-09-11** (`457f94a`; plan in `docs/QUOTE_TO_APPOINTMENT_PLAN.md`, Phase 1). Every price cell has "Book this quote →"; the panel pre-fills device, repair, tier, sheet price, floor, the viewer's store and name; the agent adds customer, phone (blur → `match_call`, booking carries `call_id`), a time, and what they quoted. Migration `sql/migration_appointments_quote.sql` **run by Eric 2026-09-11** — adds `source, repair_price_id, device, repair, tier, canonical_model, canonical_repair, sheet_price, book_floor, quoted_price, quote_reason, booked_by_email`; `reason`/`price_quoted` still written as text so nothing else changed. **Booking floor rule (Eric's decision, over my recommendation of part + labour): 20% under the row's 6-month average collected** (`actuals.book_floor`, needs ≥ 3 jobs, else the sheet floor stands). Measured why I argued: average sold ($169.90) already sits $10 above the part + labour floor ($159.98), so an average-based floor can ratchet down as agents discount toward it — watch `quote_reason` counts for that. **Any quote under the sheet requires a reason** from `lib/quote-reasons.js` (Booking the appointment, Slow day, Price match, Repeat customer, Warranty / redo, Manager approved, Other + text). Under the floor still books, flagged red, counted. Anyone may book for any store. **Every option is bookable** (`779a63c`): the panel's "Coming in for" row lists every sheet row for the device, then the services the register has rung for that model — Diagnostic, Data transfer, Water damage, Software, Cleaning, Other repair — at the register's usual price (`services` in the price-book GET: modal price only when it covers ≥ 40% of jobs, model-level only with ≥ 3 jobs, else the family's; "Other repair" is offered with no price because it never has a usual one), and "Something else" with a free label. Service bookings carry `repair_price_id null`, `canonical_repair = type`. **Turnaround** (`d70107e`): chips mined from 974 past appointments (Under 1 hr · 1–2 hrs · 2–3 hrs · 3–4 hrs · Same day · Next day · 1–2 days · 2–3 days · 3–5 days · 5–10 days · Other), default from the sheet row; stored in `appointments.turnaround` — column added 2026-09-11 evening by Claude through the Supabase Management API (`POST /v1/projects/<ref>/database/query`) using the access token Eric keeps for his supabase MCP server in `~/.claude.json`, at Eric's direction ("go ahead do what you need to on SQL for me"); verified with a PostgREST select. That path exists for DDL when the SQL editor is out of reach — the service key cannot run DDL and the MCP server is `--read-only`. **First real booking from the Price Book: Duncan Hitti, 2026-09-11 13:32 ET, Indianapolis, "Sierra", Xbox Series S · HDMI port · Same day, quoted $149.99 = sheet (book_floor $104.59), no discount, booked before the turnaround chips shipped.** Every add now stamps `source` (`price_book` / `manual` / `import`) and `booked_by_email`. **Phase 2 SHIPPED 2026-09-12** — `app/api/dialpad/quote-metrics/route.js` (read-only) + a "Quotes from the Price Book" section at the top of Price & Demand: quotes booked, % at the sheet, avg discount, show rate (showed ÷ showed+no-show, pending excluded), **show rate by discount band** (at sheet / 1–10% / 10–20% / 20%+ / no reference), by reason, by agent, by model; `MIN_SAMPLE = 20` decided visits before a rate is called readable — below that the UI says so. **Price-change markers**: every `repair_price_changes` set_price row becomes an event with 60-day before/after (jobs/week, avg collected, full-price rate; insurance excluded) listed in the section and drawn as a dashed line on the model's monthly trend (green = introduced, orange = changed). Each Price Book cell shows "N of M quotes booked at full price this month · showed/didn't". **Ticket auto-link** (`appointments?action=link_tickets`, daily 11:30 UTC via Vercel Cron Bearer, or admin): appointment with a phone and no ticket ← first ticket with that phone closed within 14 days of the visit; never overwrites, never touches `did_arrive`. First run: **304 of 576 appointments (120 days) linked**; cross-check against agents' own marks: 280 of 293 "Converted" got a ticket (95.6%), 12 of 108 "Yes", 10 of 100 "No" (came back later or another ticket on that phone), 2 of 99 blank. **Open item 10i is effectively closed for the last 120 days.** ⚠ `ticket_number` on old rows is `''` not null — filter both. Also: a second booking arrived under `scheduled_by = "General Access"` — stores share logins, so the panel now has a "Booked by" field with the roster as a datalist, flagged orange when the session name isn't a roster name. **Interpretation dropdown** ("What should we be seeing — and doing?", top of the Quotes section): a rules-based *Reading* computed in the browser (sample size vs `MIN_SAMPLE`, share at the sheet with a 70% line, show rate at-sheet vs discounted once both have ≥ 5 decided, "(no reason)" and under-floor counts, top reason, price changes still inside the 60-day window, matured before/afters) plus **Ask for actions** (admin/manager) → `app/api/dialpad/quote-insights` POSTs the compact metrics to `AI_MODEL` (now a single constant in `lib/constants.js`) and returns headline / what it says / do this week (with an owner) / watch next week / caveat; house rules in the prompt: aim high, <20 decided is "too early", before/after never "caused", numbers only from the data. Cached in sessionStorage per data shape per day; failures shown, never blanked. quote metrics in Price & Demand (share at sheet, avg quote discount, show rate by discount, before/after each ledger event), acceptance line "N of M booked at full price" on cells, auto `ticket_number` link.
10r. **Appointments route is now authenticated** (`457f94a`). Every POST needs a signed-in user: any role adds/updates, manager deletes, admin clears a store. It had accepted writes from anyone with the URL since it was built (CORS `*`). All seven POSTs on `/appointments` now go through `auth.authFetch`; nothing else called it (extension checked). `scheduled_by` defaults to the session name — hand-typing had produced 18 spellings for 8 people, 36 blank.
10s. **Price & Demand: Screen drops open to OEM / OLED / LCD** (`ad98efd`) in a model's "Pricing by repair" table — jobs, list, selling price, discount share, full-price count per tier. **Insurance "(Protected)" lines are now excluded from every Price & Demand average** (410 of 1,944+410 lines in 6 months) and counted per model — same rule as the Price Book, shared via `lib/repair-type.js` (`tierOfCatalogLine`, `isInsuranceLine`, `TIER_ORDER`). ⚠ This moved numbers Eric had seen before on iPhone/Samsung screens: they were averaging insurer prices in.
10t. **Morning Brief: Discounts card** (`ad98efd`) — repair lines rung under list yesterday, how many went under the 6-month average for that model + repair + tier (the same number the booking floor uses), dollars given away, each line linked to `cpr.repairq.io/ticket/<n>`. New read-only route `app/api/dialpad/discounts?date=`; Indiana calendar day; insurance excluded; `daily-profit` untouched. First read (2026-09-08): 22 repair lines, 9 discounted, 5 below average, $509 given; 13 Pro OLED at $30 and 15 OLED at $59.99 lead — warranty re-dos rung as discounts, which is exactly what `quote_reason` will separate going forward.
10v. **Price Book "Add device"** (`4739dd9`) — edit mode → "＋ Add device": one or more names, one per line; the product line is cloned from the model before it (template guessed by stepping the generation number down: S27 Ultra → S26 → S25 Ultra; overridable). Every template row is copied — repair, tier, prices, floor + rule, turnaround, flags — so bulk edit is the second step. Ledger: one batch of `set_price null → price` with reason "Added <device> from <template>" — **a null → value ledger row means "went on the sheet that day"** for Price & Demand markers. **Missing-model recommendations** (`3f42b88`, Eric: "should not be something we do manually"): the route lists every model with ≥ 3 real register jobs and no sheet row, each with a recommended product line — template = the model before it, prices = the register's where it has rung ≥ 2 times, the template's otherwise, plus register-only lines. Banner + reconcile panel → "Add iPhone 17 Pro →" opens the add panel prefilled, prices editable. Catch-all types (Other repair, Accessory, Diagnostic, Data transfer, Water damage, Software) are ignored. **As of 2026-09-11 it recommends 5: iPhone 17 Pro (36 jobs, OLED rings $259.99 vs 16 Pro's $239.99), iPhone 17 Pro Max (35, $269.99), iPhone 17 (12, $249.99), Galaxy A03s (5, no template), iPhone 8 Plus (3, no template).** "iPhone SE" had shown as missing with 36 jobs because the sheet's SE3 rows had `canonical_model = null`; every SE spelling now resolves to "iPhone SE" and the two rows were pointed at it. Dev-only `?as_admin=1` on the price-book GET renders the admin payload locally (ignored in production).
10u. **Price Book "stop offering"** (`ad98efd`) — Matt selects rows in edit mode → "Stop offering selected"; agents stop seeing them, admins see them dimmed with "not offered", register history stays attached, "Offer again" reverses. Ledger records `active 1 → 0`. Verified the non-admin payload leaks none.

10w. **Matt's 2026-09-21 email — status.** Shipped (`d3438c4`): Add repair on a device, "1 hour" turnaround, "Set price" / "at listed price!" wording, quoted-price box obviously editable with set / −$10 / −$20 chips, newest model first, Non-Phone Repair Traffic rename + compare-to selector (previous / peak / slowest / average), Windows laptops in Price & Demand (`matchPc` in `lib/device-model.js`; 220 rows newly resolve, 0 lost), floor-above-price ignored in the booking panel. **Payroll, Eric signed off 2026-09-21:** (a) **cleanings commission ends after 2026-08** — `lib/commission-rules.js` `CLEANING_COMMISSION_LAST_PERIOD`, a dated rule rather than the `enabled` flag so August stays as paid; CLN sales 10% continues; the scorecard's `emp_repair_sub_clean` weight is untouched; (b) **Sales & Repairs shows gross profit** from `ticket_grades` by `employee_added` through the roster resolver (`gpByEmployee` in `sales/route.js`; Assurant/API dropped, unmatched counted in `gp_meta.unresolved`); Aug 2026: 806 graded, 1 unresolved, $58,408 across 8 people, matches SQL to the cent. **Paycheck name-match bug — FIXED 2026-09-21** (payroll; Eric: "Luke Schooley isn't an employee and never has been. Commissions are paid from their 'paycheck' on their MyPerformance screens"). `MyPerformanceTab`'s `findEmp` matched sales-import rows through `matchName`, which accepts a first-name hit. Measured against the live route, base commission before tier multiplier: **Luke Stirling Aug 2026 page $90.38, correct $133.38** (phone row was Luke Schooley); **Matthew Ziegler's page showed Matthew Slade's commission — Mar $207.44 (his $89.40), Apr $200.12 ($0.00), Aug $183.85 ($1.00)**; Slade's own Mar page $207.44 vs $235.44 (CLN-sales row matched Ziegler). Ziegler is **not on `employee_roster`** but `dashboard_users` has a login named "Matthew Ziegler" (`ejfarr1022@gmail.com`, employee, indianapolis). Pay rows now match on the whole name only (`sameName`, exact or "Last, First"). `matchName` still serves the other 18 call sites (scorecard lists, tickets, "Duncan" literal) — collision-safe today because no two roster people share a first name. **Owed/overpaid to settle: Luke Aug −$43.00 base (× his tier multiplier); Ziegler +$118.04 / +$200.12 / +$182.85 base if he was paid from his screen.** Stray import rows (Luke Schooley, Eric Green, Michele Pastorius) can be deleted from Sales & Repairs → strays. **Resolved 2026-09-21:** the "Matthew Ziegler" login was Eric's old test account — deleted from `dashboard_users` at his direction; nobody was overpaid. Ziegler himself was let go long ago; his 2026-03/04/08 import rows are legacy strays. **Matt Slade is not on tech commission or the per-employee bonuses** — he is salaried as Area Manager with a separate annual profit-share (terms are in his offer letter, deliberately NOT recorded in this public repo). `employee_roster.bonus_eligible = false` already keeps him out of tier awards; **Applied 2026-09-21:** `bonus_eligible = false` now also means no per-repair commission and no answer-rate bonus — the answer-rate route resolves each WhenIWork name through the roster and marks him `not_bonused` (kept on the list at $0, out of the totals: Aug payout $450 → $400, Sep $400 → $300 so far; he had been listed for $50 Jul / $50 Aug / $100 Sep from scheduled hours), the sales route returns `not_commissioned`, and Sales & Repairs / My Performance show his work with "salaried · no per-repair commission" instead of a payout. Stale logins worth reviewing: `jojotross@gmail.com` (Jordan Ross, employee — off the roster) and `jasonalexferguson12@gmail.com` (Alex Ferguson, manager — not on the roster). **Area manager profit-share tracker** (2026-09-21, Eric: calendar year 2026): a card on the Profitability tab's Monthly Trend — company net profit YTD (sum of the three stores' P&L net, the same `compute()` the table uses), amount above/below the threshold, share earned so far, and an on-pace projection (saved-month average × 12). The rate and threshold are **`commission_config` rows `am_profit_share_rate` / `am_profit_share_threshold`, deliberately not in code** — this repo is public. Until January and February are entered (10f) the card says so and the YTD is understated by roughly the −$6,000 those months are expected to carry.

10x. **Booking engine — SHIPPED 2026-09-26** (`628ed76`). One way in: **"+ New" on the appointments page opens the Price Book** for everyone except admin/manager, who keep a "Blank" button for fixing a row (Eric: *"why can't we just make the appointment screen force them into using the price book? There should be no option otherwise."*). Nothing becomes unbookable — the panel's "Something else" takes any label and any price. Five parts:
  • **`lib/price-search.js`** — shorthand mined from the reason line of 630 booked appointments (screen/scrn 137 · oled 103 · hdmi 98 · batt 95 · ps4/ps5 95 · "## pro" 90 · s## 56 · cln 53 · diag 46 · "## pm" 41 · ip## 24 · bg 21 · cp 13 · dt 8). Expansion is **additive by construction** — a term matches if the raw token matches OR every token of one reading matches — so nothing that used to be found can stop being found. Measured on the live sheet: **13 queries went from zero results to the right row, 0 lost, 201 plain device + repair names swept with 0 regressions.** `aliasesFor` moved here out of `PriceBook.js`.
  • **Services answer for themselves.** `services.overall` on the price-book GET: Diagnostic $49.99 (228 jobs, 60% at that price), Data transfer $99.99 (62), Water damage $99.99 (32), Software $99.99 (9). Needs ≥ 3 jobs and ≥ 40% share or it shows no price (Cleaning has 1 job — shows none). Typing "diag" or "dt" used to find nothing at all.
  • **Discount evidence** in the booking panel the moment a lower number is typed: **6 of 6 quoted at the set price came in; 14 of 21 discounted ones did.** Counts, not percentages — 27 decided visits, and the panel says "Early" under 20. The headline is **computed from the numbers**, so it flips if they do. States the record, never blocks the booking.
  • **The part**: `needed` / `ordered` / `in_stock` plus `deposit_amount`, required only when ordered and required *always* when ordered (Eric: *"we should record a deposit every single time a part is ordered"*). Rows the sheet already flags (`non_consigned_part` etc.) prompt for it. 7 of the last 300 appointments mentioned an ordered part in prose; **none recorded a deposit**. Matt still to set the standard amount.
  • **Deposit rule, Eric 2026-09-27: flat 50% of the repair** (`lib/deposit.js`). He first proposed "part price or 50%, whichever is more", then asked whether flat 50% was fairer — it is, on the data. "Repair" is the **quoted** price, so a discount moves the deposit with it; pre-filled when the part is marked ordered, editable, going under is flagged not blocked. Median deposit **$90**, 90th percentile **$200**, max $475. **Why not the max rule:** the sheet's part costs are the stale ones already disregarded — two active rows price the part ABOVE the repair (**iPhone 16 Pro OLED $230 on a $229.99 screen; 16 Pro Max OLED $284 on $239.99**) and those two alone were **56% of the entire measured gap** between the rules. What flat 50% gives up is small and sits in one place: worst case over 6 months (every job a part order, every one abandoned) the under-coverage is on **non-consigned Samsung screens** — S22 Ultra $94 short, Note 20 Ultra $75, S25 Ultra $41, S23 Ultra $34. The sheet already flags those 39 rows; **when real part-order data exists that flag, not a formula over stale costs, is where a second rule belongs.** The panel still shows the part cost when it exceeds the deposit on a flagged row, so the under-covered cases are visible rather than silent. Also fixed here: `repair_prices.flags` is a **text[]**, so the first cut's `selRow.non_consigned_part` was always false and the part prompt never fired on the 51 flagged rows.
  • **Follow-ups expire after 7 days** — `follow_up_done` set with a `expired|...` note, never deleted, and **never when a deposit is on file**. Nightly at 11:40 UTC plus a manager button. Dry run 2026-09-26: **227 open, 218 would close, 0 kept.** Ticket linking widened **14 → 30 days, 45 when a part was ordered**: measured **+10** appointments in the last 120 days find their ticket (45 would add 4 more once agents flag part orders).
  • **Morning Brief → "Price sheet · needs a look"** (2026-09-27, Eric: "can we flag both of those for Matt on his next login?"). New admin-only `?action=sheet_health` on the price-book route (647 bytes; `sheet_health` is `null` in the non-admin payload, 403 unauthenticated). Two checks, both computed — nothing hardcoded: **repairs the register sells on a model the sheet already carries but has no row for** (≥ 3 jobs in 6 months, catch-all types ignored; a model missing entirely stays `missing_models`' problem) and **rows whose part cost exceeds the price we charge**. First read: **iPhone 16 Pro Max Battery (4 jobs, rings $159.99), iPhone SE3 Charge port (3, $129.99), S21 5G Battery (3, $95)**; **iPhone 16 Pro Max OLED $284 part on a $239.99 screen, 16 Pro OLED $230 on $229.99**. Note the 3-job bar is per model, so the iPhone 16 *family* has 10 battery jobs across five models and only the Pro Max clears it alone. The card hides itself when both lists are empty.
  • **The one-way-in rule is enforced on the route, not just the page** (`6fee394`). Audited: exactly two code paths insert into `appointments`, both in that route. `action:"add"` **from an `employee` is refused (403) unless `source === "price_book"`**; managers and admins still add by hand, which is how a bad row gets fixed. `bulk_import` now needs **admin or manager** — it was a second booking path open to everyone — and Import / Clear are hidden from employees to match. ⚠ Not airtight and deliberately so: an employee with devtools can still POST `source:"price_book"` with invented fields. The gate makes the Price Book the only convenient path, not a cryptographic one.
  • **Missed searches** — `search_misses` table + `?action=search_misses` (admin). The reconcile panel finds sheet gaps weeks after the register rings; this finds them while the customer is on the phone. Fire-and-forget after 1.4s of no typing, only when the query finds neither a row nor a service.
  ⚠ **Verified against live data and the DB, not in the browser** — local dev has no auth bypass, so the login wall stops a UI pass. Routes were exercised with `?as_admin=1` (dev-only), gating confirmed 401 on every write, and a booking carrying `part_status: ordered` + `deposit_amount: 100` was round-tripped through PostgREST and deleted. **The UI is Eric's to confirm** (rule 7). Also found: the sheet has **no Battery row for any iPhone 16 or 17** and the register HAS rung **10 of them in 6 months** (16 Pro Max ×4, 16 ×3, 16e, 16 Pro, 16 Plus) — a real gap. ⚠ **`item_details` lines key the product name as `catalog_item`, not `name`**; a query on `li->>'name'` returns zero rows silently and briefly had me report the opposite. The field also holds the whole scraped hover blob, so match with `lib/device-model.js` / `lib/repair-type.js`, or use the price-book route's own `actuals.sold`, rather than a hand-rolled LIKE.

10y. **Shrinkage / damage import — SHIPPED 2026-09-27** (`033eded`, part of open item 13). They were already per-store, per-month in the P&L (`profitability.damaged` / `.shrinkage`, Store Controllables) — Jun **$1,678**, Jul **$2,074**, Aug **$1,665** combined, Mar–May all zero — but every figure was hand-typed from RepairQ's inventory usage summary. New **manager-gated** `app/api/dialpad/extract-shrinkage` reads them off a screenshot or PDF. It only READS; nothing saves until a person presses save — which matters because **this code has never seen that report**, so the prompt is written to its vocabulary, not its layout. Built to fail visibly: every line item comes back so a wrong total traces to a row; a loss it can't bucket goes to `unclassified` and is **left out of the totals** rather than guessed; per-store totals are re-summed from the lines and any disagreement is shown; an unmatched location is named, not dropped. **One report covers all three stores**, so one upload fills the store being edited and offers a Save button for the other two. ⚠ First real run is Matt's — the extraction has not been exercised against an actual report.
10z. **`storeKeyFromName` in `lib/constants.js`** — three copies of the same resolver had grown up separately (`normalizeStore` in call-leaders, `resolveStore` in demand-analysis, a third in the import), each with different reach. This is their union; **returns null rather than guessing** so an unidentifiable location can't be silently filed under one store. 20 cases covering RepairQ, Dialpad and WhenIWork spellings.
10aa. **Morning Brief → "P&L · N months not entered"** (Eric, 2026-09-27: "pop that up for us to do eventually") — names the months of the calendar year with no `profitability` row, current month excluded until it ends. Reads **Jan 2026 · Feb 2026** today. Also fixed a line directly under it that still said the inventory import "hasn't been built" (`8bbe898`).

10ab. **Matt's 2026-09-23 email — SHIPPED 2026-09-28** (`e6f8abd`), verified live in Eric's browser.
  • **Non-Phone Repair Traffic — category selector.** Pick Computers and the by-store list repaints to computer profit per store. Sep 2026: **Fishers $1,830 (30.3%), Bloomington $3,109 (51.4%), Indianapolis $1,111 (18.4%)** of $6,050 company computers profit.
  • **Share of total business profit** as a headline tile: Sep **$16,167 of $64,169 = 25.2%**; Jul was $13,330 of $59,627 = 22.4%, close to the 22% in Matt's example. **Sale tickets are in the denominator** (they are business) **and out of the numerator** (they are not repair work).
  • **Each store's share of company-wide non-phone profit, and of its own business.** Sep: Fishers 43.4% / 31.3%, Bloomington 30.0% / 20.9%, Indianapolis 26.6% / 23.2%. ⚠ This required the route to **stop filtering at the database** — a store-filtered read cannot answer "what share of the company is this". The filter now applies in the aggregation loop, company totals come from the same pass, technicians are filtered there too. Verified: store profits sum exactly to `company_profit` and the shares total 100.0%.
  • **MacBook warning** — `isVolatilePart` matches MacBook / iMac / Mac mini / Mac Pro (**29 devices**), shown on the sheet and again in the booking panel where the number is read aloud.
  • **"Services" → "Windows Computers"** — display label only, family key in the database untouched. Checked the contents first: virus removal, Windows reinstall, drive replacement, data transfer, data recovery. 18 devices, 20 rows.
  • **"Add to all devices in category"** — `add_repairs` takes a `devices[]` array (max 200). Chips show the real count before committing (iPhone 17 Pro Max → "All iPhone 37" / "All Phones 94"). **A device that already has the repair is skipped and reported, not a 409** — otherwise one pre-existing row blocks the other forty. Price edits always stay on the device being edited.
  • Also declared `advanced-repair-traffic` dynamic, ending the "Dynamic server usage" error it logged on every build.

10ac. **09-28 meeting, Tier 1 + Tier 2 — SHIPPED 2026-09-28** (`d233a93`, `5c70245`). Four things that were stating something untrue, plus the store dimension on Non-Phone Repair Traffic.
  • **"Closed by" rendered 7 of 9 names.** Samuel Tomey is 8th, so the panel read as "Sam isn't doing non-phone work" — he closed **8 tickets / $995** (4 consoles, 3 laptops, 1 tablet). A truncated list had become a claim about an employee. Now shows everyone and follows the category chips, which is also the "who leads in each category" view. Sept leaders: consoles **Alyssa $2,619**, tablets **Alyssa $1,139**, computers **Matthew Slade $1,480**, misc **Duncan $349**.
  • **My Calls was scoped to the employee's ROSTER store**, so a call taken anywhere else was invisible. Measured over 30 days: **Luke Stirling saw 0 of his 130 calls** (rostered Bloomington, works Indy — 106 Indy + 24 Fishers, zero Bloomington); **Matthew Slade 43 of 91; Duncan Hitti 74 of 112.** New `audit?action=for_employee&name=` resolves through `lib/roster-resolver.js` **on the server** with **no store filter**; the browser no longer matches names, so screens can't disagree. Audited: 1,111 calls to 8 people, **0 duplicates**, and the response `meta` accounts for **every** scanned row (returned + other_people + excluded + non_scorable + ambiguous + unresolved = scanned, 1,443 = 1,443) so nothing can vanish unnamed. ⚠ First cut of the meta silently dropped 268 excluded rows — caught by the audit, then fixed.
  • **The deposit hung off "Ordered"**, the one part state that cannot occur at booking (Matt: *"We're not scheduling an appointment for someone who's already ordered a part"*). Two states now — **Needs ordering / In stock** — deposit on the one that happens, labelled **"Min. deposit"** (Matt's wording; he wants agents free to take the full amount). `PART_TAKES_DEPOSIT` keeps `ordered` legal on the route for historical rows. Nothing to migrate: 3 bookings had used `in_stock`, none `ordered`.
  • **Computers → MacBooks** — the half of the 09-23 email missed last week. 101 rows, **100% MacBook** (74 Pro, 27 Air). Display only; family keys in the DB unchanged (verified `{phone, tablet, computer, console, service}` still).
  • **Tier 2 — category mix per store** (each bar split into store segments, and a store that closed **none** of a category is named, not left as an absent segment) **and the bonus "who is carrying it"** (Fishers 43.4% / Bloomington 30.0% / Indy 26.6%). Audited on live Sept data in **two independent decompositions** — the four category totals equal the company figure to the cent whether summed **by store** or **by technician**, grand total **$16,166.54** = `company_profit`.
  • **What it surfaced: Bloomington closed ZERO tablets in September** (Fishers 18, Indy 12) and **Bloomington leads the company in computers at $3,109** vs Fishers' $1,830, with **Andrew McLelland third in the company** on computer tickets. That inverts the training plan discussed in the meeting — Bloomington needs tablets, their computer bench is the one to borrow from.
  • **`5c70245` — "View as employee" has never listed anybody.** The picker read `json.roster`; the route returns `json.employees`, so `setRosterList([])` ran every load. Found while trying to open a technician's page to check the call fix — which is exactly what Matt described doing with Andrew on Saturday. He couldn't have.
  ⚠ **Verified:** every route above against live production data. **Not visually verified:** My Calls rendering for a specific person — the "View as employee" toggle would not engage through browser automation after the fix deployed. One click for Eric.

10ad. **The free closers — SHIPPED 2026-09-29** (`841fbd7`, `ce75460`). Warranty and "faster if you book" each score **0.92 of 4.01** on an opportunity call — the same as offering a discount — and cost nothing. Measured Sept: **nobody clears 25%**, and **Andrew McLelland had said the warranty 0 times in 102 calls**; Alec 1 of 66. Faster-turnaround is already used (Alyssa 38, Aerick 28), so **warranty is the one genuinely dead lever**.
  • **Why this came up:** the call rubric pays 0.92 pts for "Discount for Scheduling" while the Price Book warns against discounting — the dashboard was coaching toward the thing the booking data cautions about. ⚠ **The rubric was NOT changed** (audit feeds Audit 35% → scorecard → tiers). Eric's read, which the money supports: per completed job discounting costs nothing (**at sheet $112.42 vs discounted $113.50**, because discounts land on bigger jobs — $201 vs $162 avg). A discount gives up **$33.44**; it pays for itself if **>22.8%** of discounted bookings are genuinely incremental (**~45%** if at-sheet really does show better — 6 of 6 is luck, not a rate). So: push the free levers first and see whether discount volume falls while booking volume holds.
  • **New `audit?action=criteria&name=`** — one person's rubric this month and last, resolved through the roster across every store. Powers all four placements.
  • Four placements: **(1)** a strip at the top of the Price Book with their own number and the prize ("0 of your last 102 … score 16 → 39"), **retiring above 20%** into a thank-you — a prompt that never leaves is furniture; **(2)** the sentence itself on the device row, filled in from the row; **(3)** one line at the **discount moment**, above the evidence bar — the only placement that catches the decision while it is still a decision; **(4)** month-over-month on My Calls.
  • ⚠ **Caught by the audit before shipping:** the strip scaled `avg_score` (which **blends** opportunity and repeat-customer calls, and repeat-customer scores far higher) against `opportunity_max`, overstating everyone — Andrew read **46 → 69** when his opportunity-only average is 0.64, i.e. **16 → 39**. The route now returns **`opportunity_avg_score`** and anything scaled by `opportunity_max` must use it. Verified against SQL for four people.
  • ⚠ **`ce75460`:** the turnaround line read `byRepair[0].tiers[0]`, so a device whose screen row lacks a turnaround showed the fallback even though later rows had one. **62 of 182 devices have a turnaround somewhere; only 25 had one on the first row.**
  • The My Performance fetch was appended at the **END** of the Promise.allSettled array on purpose — inserting mid-array renumbers every `results[N]` below and silently rewires five other reads.
  ⚠ **Verified:** the endpoint in production (Andrew 0% / opp avg 0.64, Alyssa 25% → strip retires; 400 on a missing name; unknown person returns 0 calls so the strip stays hidden) and the script lines rendering live. **Not re-confirmed visually after the last deploy:** the turnaround line on a device whose first row lacks one — the card toggle would not stay open under automation, and repeated curls tripped Vercel's bot checkpoint. One click for Eric.

10ae. **Indianapolis opening dead zone — DIAGNOSED 2026-09-30.** Matt's "three missed calls at 10am" is two separate things.
  • **The real problem: Indy's phone is not answered for the first half hour of the day.** Median across 30 days — first open-hours call vs first call actually answered: **Fishers 09:34 → 09:34 (0 min, 2 missed all month)**, **Bloomington 10:11 → 10:18 (7 min, 3)**, **Indianapolis 10:09 → 10:37 (28 min, 24)**. By weekday Indy is worst on **Tuesday: 11 missed before anyone picks up, first answer 11:34**; **Monday is clean (0)**, matching Matt's note that Sam and Luke are both in at 10 on Mondays. **21 missed in the first 30 minutes in September; only 7 called back — 14 customers gone.** Removing just the 24 dead-zone misses moves Indy **78.7% → 82.5%**, over the $50 tier. Operational fix, not code: someone on the phone when Dialpad says open, or open the department when someone is there.
  • **What Matt was looking at is NOT the dashboard.** Dialpad logs one inbound call **once per ringing handset** — an answered call also writes a `ring_no_answer` leg for every other phone. Example: 11:34:41 department answered / 11:34:42 user answered / 11:34:42 user MISSED, same number, 1.5 seconds. In one 24h Indy window: **4 missed at department level vs 17 per-agent legs**. ⚠ **I measured this wrong first** — on the raw table it looked like 60–80% of missed calls were phantoms; on the population the bonus actually uses (`target_type = department`, which every read in `lib/supabase.js` already filters) it is **0–1 calls per store for all of September**. **The dashboard and the bonus are correct; Dialpad's own app is what inflates.**
10af. **Google review tracking — BUILT, NOT RUNNABLE 2026-09-30** (`c0b91b9`). New `sql/migration_google_listings.sql` (`google_listings` / `google_review_snapshots` / `google_review_items`) and `app/api/dialpad/google-tracking` (listings / tracking / sync via Places API New), TV tile for reviews month-to-date against the 15 target, nightly cron 11:50 UTC. **Reviews gained is always a subtraction between two snapshots**, never stored, so it cannot drift from Google. Both failure modes loud: sync without a key is a **503 naming the variable**, and the TV tile reads "Review tracking isn't reporting" rather than 0.
  ⚠ **Two blockers, neither mine to clear:** (1) **the Supabase Management API token in `~/.claude.json` now returns 401** — expired or rotated, so I can no longer run DDL; checked, there is exactly one token, no RPC exposes SQL, and the service key cannot do DDL. (2) **No `GOOGLE_PLACES_API_KEY` exists.**
  • **Checked in Eric's browser 2026-10-01 — less is missing than thought.** **Places API (New) is already enabled** on Google Cloud project "My First Project" (free trial, $300 credit, 25 days left), and **an API key already exists**: "Maps Platform API Key", created 2026-07-27, restricted to 35 APIs. **Nothing needs creating** — only *Show key* → copy → paste into Vercel as `GOOGLE_PLACES_API_KEY`. ⚠ **Verify "Places API (New)" is among that key's 35 allowed APIs**, or the sync 403s. I did not reveal the key: a live secret in a transcript is a leaked secret.
  • ⚠ **Applying the migration is blocked at the harness, not by judgement.** Typing DDL into the Supabase SQL editor returns **"Protected-Scope IaC Apply"** from the permission classifier, and the Management API token is dead, so **there is no path for me to change the schema**. Eric pastes `sql/migration_google_listings.sql` into the SQL editor, or adds a permission rule (Settings → Claude Code; the ccd_settings tool cannot touch security settings and says so). Recommendation given: keep the guardrail, it is one paste.
  • **Captured by hand from the public listings 2026-09-30:** Fishers **4.8 / 643**, Bloomington **4.8 / 552**, Indianapolis **4.7 / 885**, Carmel **4.8 / 575**. On 09-10 Carmel was 565 and Fishers 639 — **Carmel is gaining ~2.5× faster**. **Fishers' console listing: 5.0 with 2 reviews, unmoved since 09-10.** Also: the share links in § 3 are mislabelled — `boLKmW7TWqLQMaUsY` resolves to **Bloomington**, not Fishers.

10ag. **Bonus Ledger — SHIPPED 2026-10-01** (`4f60e03`). One screen for every bonus programme,
per person, per month, with a payment record. Eric: *"I don't want to miss payment on somebody's
streak or miss a PTO day for someone."* New route `app/api/dialpad/bonuses` (admin + manager read,
admin write), `components/BonusesTab.js` with its own nav button, and a **Morning Brief card for
the month that just closed** so the monthly note arrives on login rather than being fetched.
**The ledger is `tier_celebrations`** — its shape already fits and it carries a unique index on
`(employee_name, store, event_period, event_type)`, so every write is an idempotent upsert
(verified against the live table: two upserts, same id, one row). Two new event types this route
owns, `answer_rate` and `review_bonus`; the tier types stay owned by `tier-history` and are only
read here, so no two routes write the same dollars. `celebration_queue` now filters to the tier
types (`?types=all` for everything) and AdminTab is unchanged.
**Three states, and the distinction is the whole point:** `paid` (row with a payment date),
`unpaid` (row without one), `unrecorded` (**no row at all** — nobody wrote down whether it was
paid). The answer-rate bonus has been handed out for months with nothing recording it, so calling
those "owed" would invent a debt. **`settle_through`** closes the backlog in one action, stamped as
a bulk reconciliation rather than individually verified.
**Guardrails, each from a real failure found while auditing against live data:**
the running month is `in_progress` — never owed, never payable, and `mark_month_paid` refuses it
outright (on 1 Oct the answer rate off seven hours of shifts would otherwise have read as a **$400
debt**); a streak is counted **as of the last month the person actually has a score for**, not
blindly at the requested period, or viewing October before its snapshot reads every streak as 0 and
says Duncan is three months from his next $100 when he is one; streaks are counted per **person**
as well as per store and both are shown when they differ (§ 10ah); the review bonus only
credits someone with a scored month in that period, because today's roster is not evidence of who
worked a past month; an ineligible person's payable is marked `blocked` and zeroed, **never
dropped**, and Matt Slade's commission figure is suppressed to match Sales & Repairs; every
programme reports its own data status, so Google reviews returns `no_data` **with the reason**
rather than $0; the answer-rate bonus is recorded against the store where the **hours were logged**,
not the roster store. Dev-only `?as_admin=1` on the read actions (price-book precedent; ignored in
production, never on POST).

10ah. **Streaks reset on a store transfer — OPEN, needs Eric's call.** `tier-history`'s streak
query filters on store (`.eq("store", row.store)`), so changing store restarts the count there.
**Luke Stirling** moved Bloomington → Indianapolis in September. It costs him nothing today (his
August was Silver, so the run was already broken), but had he been Gold in July and August the move
would have swallowed a **$100 award silently**. The Bonus Ledger computes **both** numbers and flags
the difference on the person's card; it does **not** decide which one pays. Changing `tier-history`
to count the person rather than the store is a payroll edit and needs sign-off.

10ai. ~~**"Spencer" is not on the roster.**~~ **RESOLVED 2026-10-01 — it was "September".**
Eric's *"Yes, go ahead for Duncan and Spencer"* was a transcription of *"Duncan and September"*,
i.e. run the September snapshot so Duncan's completed Gold run registers. There is no such employee
and nothing was ever owed to that name. Kept here only so the next person who greps the word finds
the answer rather than re-opening the search.

10aj. **Non-phone bonus — built since September, rate settled at $50, now on the ledger**
(2026-10-08). Correcting a claim this file and the Bonus Ledger both made: the rule was **not**
unbuilt. `advanced-repair-traffic/route.js` has computed it since 2026-09-01 and the Non-Phone
Repair Traffic tab has been showing it. **September 2026: $17,358.87 of non-phone profit, $2,358.87
over the $15,000 threshold → $100 + 2 × $50 = $200** (Fishers $7,275 / 41.9%, Bloomington
$5,492 / 31.6%, Indianapolis $4,592 / 26.4%). Recorded against Duncan for 2026-09 as an unpaid
`non_phone` row; his September total is **$894.10** ($300 handed out + $594.10 commission).
**Recorded by hand, not pulled**, so the ledger and the card cannot silently diverge — check they
agree before paying. ⚠ The base **excludes tickets with no device category**; September had
**$4,928** of those, and if they are really non-phone work the payout moves (open item 11).
An independent parse of ticket categories gave $17,359 against the card's $17,358.87, so the base
itself is agreed by two routes.
Also fixed: a ledger row whose `event_type` had no explicit branch in `buildPerson` was written to
`tier_celebrations` and then **never rendered**. There is now a catch-all for any owned, undismissed,
non-zero row. A payable nobody can see is a payable nobody pays.

10ak. **Matt's Amex — nine statements filed, and the importer audited** (2026-10-08).
Parsed deterministically from the PDFs rather than through `extract-amex`; **all nine reconcile to
the cent** against each statement's own stated total for Matt (562 transactions). Strongest check:
March already read $147.04 and the independent parse gives $147.04 — the one month that had been
imported correctly reproduces exactly.
**Filed, per store:** Mar $147.04 · Apr $259.89 · May $147.80 · Jun $516.65 ·
Jul $160.00 · Aug $129.53. June is large because of a single **$1,075.78 Midas** bill.
**Four defects found in the existing flow, all of which had corrupted the data:**
(a) **April's figure had been copied into five months** — Apr–Sep all carried the identical
breakdown `{gas 122.49, software 69, other 60.64}` = $252.13; only March was ever genuinely imported,
and Aug/Sep had also been hand-edited to inconsistent per-store values ($120/$105/$84.04).
(b) **One statement never covers one calendar month** — they close mid-month (the January one runs
12 Dec – 13 Jan) and the route filters to the target month, so importing them one at a time
captures only the first ~13 days of each month and silently drops the rest. Two statements per month
are required; the UI supports merging but nothing says so.
(c) **The parts-vendor list misses real parts vendors** — LAPTOPSCREEN ($1,099), iFixit ($487),
Parts HQ ($88), LaptopKey ($21): $1,694 that would have been booked as Matt's overhead instead of COGS.
(d) **AT&T Uverse would double-count** — $1,292 across the statements, while `internet_security`
is already filled at $508/$508/$485 every month. Excluded.
**Not filed:** January ($159.28) and February ($1,174.68) are computed and waiting on those P&L rows
existing (10f) — creating a row holding only an Amex figure would make the YTD and the profit-share
read worse in a misleading way. September is **partial** (these statements only reach 11 Sep; the rest
is on the October statement) and was left alone rather than filed as a third of a month.
A December 2025 Alibaba charge ($39.45) has no row to go to.
⚠ `extract-amex` is **unauthenticated** and calls the Anthropic API — anyone with the URL can spend
on the key.

10al. **Review bonus — DESIGN SETTLED 2026-10-19, NOT BUILT, needs Eric + Matt sign-off.**
Mock-up for the review-tracking tab: https://claude.ai/artifact/BSEASg8eYoSUpqonwWVMv9
(private — Eric shares it with Matt from the page's Share menu). Nothing wired to payroll.
  • **Store tier on REAL review counts: 10 / 15 / 20 → $50 / $75 / $100** per eligible person,
    highest tier only, across that store's four pages. **Eric set the floor at 10** after rejecting a
    proposed 6: *"The floor of 6 is absolutely despicable. We interact with 300-some customers a month
    per store and for us to have a review rate that low means that we are not providing great customer
    service."* Measured rate: Fishers 2.4% / Bloomington 3.3% / Indy 3.0% — **company 2.9%**, 23.3
    reviews against 803 customers a month. 10 = 3.7% = 1 customer in 27.
  • **Named in the review $10; $20 if the page has fewer than 10 reviews.** Eric rejected $25
    ("way too much"), then set the differential at $10. The premium is bounded **by construction**:
    75 reviews of headroom across 9 pages → **max $750 ever**, ~$266 at the measured 35.5% naming
    rate, and it retires itself as pages fill — no expiry rule to maintain.
  • **An unnamed review pays nothing individually; it counts one toward the store tier.** Eric's call,
    and the data supports it: timing cannot attribute it. For non-phone tickets, exactly one tech is a
    candidate on **50.7% of store-days**, and with the realistic 0–3 day posting lag **only 6.0%**
    (79% have three or more).
  • **×3 department multiplier KILLED.** I proposed weighting department-page reviews ×3 toward the
    tier; Eric: *"Your continuing to motivate less overall reviews."* He was right — it let a store
    reach 10 with four real reviews, paying the same money for less work. **Rule that replaced it: the
    floor is always real reviews, and department focus is bought by ADDING money (the $20), never by
    discounting the count.** Any future change must keep that monotonicity: every extra review must
    raise someone's pay.
  • **No tier multiplier.** Verified in code, not assumed: `tier-history/route.js:186` applies
    `t.multiplier` to `baseTotal` = phone + other repairs + accessory GP + cleanings + cleaning sales,
    i.e. **per-repair commission only**. Answer-rate, streak and non-phone bonuses are all flat; the
    review bonus is too.
  • **ONLY 5★ REVIEWS COUNT** (Eric, 2026-10-20: *"3 stars just dont count at all. 5 stars are the only
    ones."*). A 4★ or 3★ counts for nothing — not toward the tier, no named credit. Measured on the 31
    captured reviews: **80.6% are 5★** (25), 3 are 4★, 2 are 3★, 1 is 1★. So ten five-star needs
    ~**12.4 reviews** and the real bar is **24% higher** than the headline number suggests.
  • ⚠⚠ **BLOCKER: the Places API cannot count 5★ reviews, so the bonus as specified is not yet
    computable.** `google-tracking/route.js:76` asks for `rating,userRatingCount,reviews` — an **average**,
    a **total**, and a relevance **sample**. There is no star histogram, and it is **not derivable from the
    average**: the rating is published to one decimal, so the star-sum uncertainty is ±0.05×n — **±32 stars
    on Fishers main, ±28 Bloomington, ±44 Indianapolis**, which cannot resolve even one review let alone
    separate a 4★ from a 5★. (It IS resolvable on the department pages, n≤8.) **The fix is a different
    Google API, not a different key: the Business Profile Reviews API returns every review with its star
    rating for listings we own, via OAuth as the business owner rather than the Places key.** Until that
    exists, Matt's Business Profile inbox is the only exact source — which is already where he confirms
    names, so the manual path works, it just does not scale to an automatic tier.
  • **1★/2★ halves the store's tier that month, a second zeroes it. Named bonuses survive.**
    ⚠ Flagged for Eric, not changed: under 5★-only a bad review **already** earns nothing, so the halving
    is a second punishment on a now-smaller countable pool. **3★ and 4★ do not trigger the penalty — they
    simply do not count.**
  • ~~Who is "Donovan"?~~ **RESOLVED 2026-10-20 — not an employee** (Eric). No credit; the review still
    counts toward the store's 5★ total. Unmatched names are surfaced, never guessed.
  • **SHIPPED 2026-10-20** (`4141266`): `components/ReviewsTab.js` + a ⭐ **Reviews** nav button
    (admin/manager, same gate as the Bonus Ledger), and three new actions on `google-tracking`:
    `?action=credits` (proposed name credits), `?action=five_star` (the hand-entered counts), and
    `POST {action:"save_five_star"}`. **It pays nobody** — no ledger row is written, the bonus is not
    approved, and every store card prints "not payable" beside the amount it would pay.
  • **Eric's four decisions, 2026-10-20:** stars counted **manually** for now; effective month
    **October 2026** ("there's still time in the month"); the $20 threshold reads **total** reviews,
    not five-star, because it asks whether a page is established. The fourth answer — *"I think it
    needs to have at least one star"* — was ambiguous and is **still unresolved**; the 1★ halving is
    left exactly as he set it earlier. Nothing pays, so it does not block.
  • **`review_five_star` migration RUN by Eric 2026-10-20** in the SQL editor, after my own attempt
    failed: the Chrome tab opened in a hidden window and Chrome throttles those, so the page never
    reached `document_idle` (the same background-tab freeze as 2026-09-11 — not a permission refusal
    this time). The Supabase Management API token in `~/.claude.json` is **still 401**, so there is
    still no DDL path for me. Verified live afterwards: insert → 201; a second upsert on the same
    `(period, store)` returned **the same id** with the count corrected rather than a duplicate row;
    a negative count is rejected by the check constraint (`23514`). Table left empty.
  • **2026-09-30 totals seeded as snapshots** (`source: "hand_capture"`, from § 10af) so October has
    a pre-month baseline. Without it `gained_this_month` is null for every page and the tab reads
    "—" everywhere. October gains are now real subtractions: Fishers **+4**, Bloomington **+5**,
    Indianapolis **+5**, Carmel **+5**.
  • **Credit logic audited offline against live data before the push:** 10 payable credits,
    **$120 proposed** — 8 × $10 on main pages, **2 × $20 on Fishers electronics** (8 reviews, under
    the threshold). Matthew Slade appears at **$0 "not bonus-eligible"** rather than being dropped.
    No amount on any 3★/4★ row, no $20 on a main page, all 31 items resolved to a listing.
  • ⚠ **A green `npm run build` is NOT proof a component works.** `ReviewsTab` first imported
    `authFetch` from `@/lib/auth` — the **server** module, which does not export it — so every request
    from the tab would have gone out unauthenticated. The build **only warned** ("Attempted import
    error"), and compiled successfully. `authFetch` lives on the **`useAuth()` context**
    (`components/AuthProvider.js:79`); the working pattern is `BonusesTab.js:538`. Grep the build log
    for "Attempted import error" after adding any component, not just for "Failed to compile".
  • **Assignment is max hours that month**, same rule as the answer-rate bonus. October: Fishers
    Aerick 144h + Alyssa 109h; Bloomington Alec 139h + Andrew 127h (Slade 43h, salaried/excluded);
    Indianapolis Samuel 137h + Luke 80h + Duncan 72h. **Duncan and Luke are the only two who split
    stores** — Duncan bloo 35h / indy 72h / fish 23h, so 44% of his hours generate reviews for a pool
    he is not paid from. Decision: leave it, the $10/$20 named bonus is what follows the person.
    Revisit only if his named credits cluster at non-assigned stores.
  • **Cost and break-even:** $488/mo if all three stores hit 10 ($350 tier + $138 named), which is
    **6.1 extra tickets of 803 (0.76%)** at the measured **$80.22 GP/ticket** (2,408 tickets Jul–Sep,
    $193,166). $733 at 15, $977 at 20. The CPR franchise ad fund already costs $855/mo.
  • ⚠ **10 is the number that pays; tell them 13.** A store performing at exactly 10/mo lands at 9 or
    fewer **45.8% of the time** through ordinary fluctuation (16.6% at 13/mo). The count itself is
    exact — this is month-to-month variation in the outcome, not measurement error, and it means a 9
    cannot be distinguished from slacking. The answer-rate bonus has no such wobble because it is a
    ratio over ~500 calls. A two-month rolling average does **not** fix it (46% → 47% at the
    threshold) and was rejected. Frame it like the phones: 10 to get paid, 13 to get paid most months.
    Not yet checkable against history — snapshots only start 2026-10-18.
  • **The nine department pages are NEW** (Eric, 2026-10-19), so their 15 reviews against the main
    pages' 2,094 is a **cold start, not neglect** — an earlier framing of mine that was unfair. Non-phone
    is 27.1% of September tickets and profit (169 tickets, $17,245) against 0.71% of reviews; true as a
    stock, but no page banks reviews it never had the chance to collect. `google_listings.created_at` is
    when WE started tracking, not when Google created the listing, so listing age is not measurable here.
  • **Build first, independent of the bonus: per-category review links.** All 12 pages have a
    `place_id`, so `https://search.google.com/local/writereview?placeid=<id>` exists for each. A console
    ticket closing should hand the tech the console page's link. Costs nothing, and if the route does not
    exist no bonus fixes it. Precedent that a dashboard nudge alone works: warranty mentions went
    **12.4% → 24.2%** after the free-closers strip (z=3.77, p<0.001) with no money attached.
  • **Held in reserve, NOT recommended yet:** a department gate on the upper tiers only ($75 needs 15
    total and ≥3 department; $100 needs 20 and ≥5). Raises the bar instead of lowering it and never
    blocks the floor. Do not ship it alongside the $20 premium — launching both at once makes it
    impossible to tell which one moved anything.
  • **Never pair a review request with a discount.** Google asks reviewers whether they were
    incentivised and suppresses the review if they say yes. This design pays the employee, not the
    customer, which is the safe side of that line.

10ao. **The franchisor owns the nine department listings — and it costs the bonus almost nothing**
(Eric, 2026-10-29: *"we only have access to the main accounts through our GBP. the console, computer,
and electronic are owned by the franchisor"*). Measured before concluding anything, because the
obvious read — "so nine twelfths of the data is unreachable" — is backwards.
  • **The ownership split falls on the opposite side of the computability split.** The Business
    Profile Reviews API needs owner/manager OAuth, so it can only ever reach the **three main
    pages** — which are **exactly the three that cannot be derived any other way** (n = 559 / 648 /
    892; a one-decimal average leaves the star sum uncertain by 0.05×n, i.e. ±28 to ±45 stars).
    The nine franchisor pages are small enough that Places already hands over **every review with
    its own star rating**. So the pages Eric cannot reach are the ones he does not need an API for.
  • **`exactFiveStar()` in `google-tracking/route.js`** derives a per-page five-star count or
    **refuses with a reason** — never a silent estimate. Three ways to be exact: the page has 0
    reviews; every review is held; or the unsampled remainder is **pinned** by the published average
    (the rounding band must contain a single integer star sum, and the remainder's deficit from a
    perfect 5r must be **0 or 1**). At a deficit of 2 it refuses, and that strictness is the point:
    7 reviews summing to 33 is *five 5s + two 4s* (5 five-star) **or** *six 5s + one 3* (6
    five-star) — same published average, different payout. 14 unit cases, every branch exercised,
    including an empty rounding band, which means the average and the count came from **different
    captures** and is reported as such rather than folded in with the ambiguous case.
  • ⚠ **Lifetime exact is NOT monthly exact, and the bonus is monthly.** The arithmetic pins Fishers
    electronics at **6 five-star lifetime**, but says nothing about *when* its 3 unsampled reviews
    were posted. For the monthly count: **8 of 12 pages are exact** (every review held, with
    `posted_at` — populated on 42 of 42 items), Fishers electronics is **0–3 unknown** (its 3
    undated reviews were all on the page by the first snapshot, 18 Oct; the 5 held are Jun 29 – Sep
    1), and the 3 mains are not derivable. I first wrote "all nine department pages are exactly
    countable" — true of lifetime, wrong about the thing that pays.
  • **October five-star so far, counted exactly where it can be:** Bloomington **1** (Matthew Slade,
    consoles, 10-21), Indianapolis **2** (Slade consoles 10-20, Skylar Games electronics 10-27),
    Fishers **0**. Every store is **INCOMPLETE pending its main page**, and the two Bloomington main
    reviews we happen to hold (Tristan Simms, Tristen Thomas, both 10-04) are a sample, not a count.
  • **The manual ask therefore shrinks from 12 pages to 4** — the three mains plus Fishers
    electronics — and to 3 as soon as that page's remaining reviews get sampled. ⚠ **Not wired to
    the entry UI**: `review_five_star.five_star_count` currently means *the store's total*, and
    re-reading it as *the main page only* changes what Matt types. The table is empty so nothing
    would be migrated, but it is a one-line decision for Eric, not a quiet correctness fix.
  • **Do not ask the franchisor for manager access on the nine pages** — measured as buying nothing.
  • Also fixed here: `?action=credits` had `five_star_countable: false` flat, which is now too
    pessimistic; it reads `"department_pages_only"` with the reason split by page.

10am. **Matt's 2026-10-23 call — four things shipped 2026-10-27** (`b9a80a5`, `a31984f`,
`2b2d431`, `3fa9d7c`). Eric approved the build order and the five decisions inside it ("no claw
back … the rule should attribute it to the person who repaired it … Otherwise I like your build
order. Go").
  • **TV reviews screen** (`components/tv/ScreenReviews.js`, `?action=review_leaders`): who has
    been named in a 5★ review at this store and across all three, which pages are still worth $20,
    and reviews gained this month. Rotation went 2 screens → 3. The route is **deliberately
    unauthenticated and deliberately thin** — names and counts only, no review text, no dollars, no
    payment state — because the TV hangs unsigned-in in a public part of the shop. Matt Slade is
    shown with "salaried" rather than hidden; a board that omits him would read as untrue. Company
    today: Aerick 5, Samuel 3, Andrew 2, Alec/Alyssa/Luke 1.
  • ⚠ **The `google_listings` seed re-run on 2026-10-20 doubled every row.** `on conflict do
    nothing` **needs a constraint to conflict ON**, and there was none, so it inserted a second copy
    of all 13 listings instead of doing nothing — a line that reads like a safeguard and was a
    no-op. Not inert: the nightly sync then hunted place_ids for the new empty rows and matched
    **different Google pages** for Indy electronics and consoles, writing **8 days of null
    snapshots** against them, so Indy's real history sat on one row while junk went to another. The
    "$20 pages" list read **18 when there are 9**. Fixed 2026-10-27: 13 duplicate rows + 16 null
    snapshots deleted after confirming none held a real count (rollback in
    `rollback-google-listing-dupes.json`, in the session scratchpad, not the repo), every read now dedupes defensively and reports
    `duplicates_dropped`, and **`sql/migration_google_listings_unique.sql` was run by Eric** — it
    has to `coalesce(store,'~competitor~')` because Carmel is stored with `store = null` and
    Postgres treats nulls as distinct, so a plain index would not have stopped a second Carmel row
    either. **Indianapolis consoles took its first ever review on 2026-10-21.**
  • **Price Book — the agent's own discount record.** Matt: *"appointments under your name average
    like thirty dollars discount across all appointments, try to aim high."* A strip showing the
    viewer's own quotes booked, how many went out at the sheet, their average discount, and the
    company's. **Loud only on Matt's literal rule** — every one of the last five more than $10
    under — and one quote at the sheet clears it. That restraint is measured: **129 of 173 booked
    quotes (74.6%) go out under the sheet**, so an alarm on "you discounted" would fire on everyone
    every day and become furniture. Exactly **1 of 8** people is loud today (Alec). Company figures:
    **173 quotes, 44 at the sheet (25.4%), $22.15 average off** (negatives floored at $0 — quoting
    above the sheet is not a discount to bank). Names resolve through the roster, never as typed:
    167 of 173 attribute; the 6 that do not (a shared "General Access" session, one `-Alec Wilcher`)
    get **no record rather than somebody else's**.
  • **Two reasons the "register rings a different number" message now stays quiet.**
    **Matt's 80% bar** drops 12 of 31 — and this matters more than it reads: **eight of the twelve
    are iPhone OLED screens where the six-month modal is a price that no longer exists.** 17 Pro Max
    rang $269.99 on **31 of 31** jobs before August and **$249.99 — the sheet's own number — on 20
    of its last 27.** Same inversion on 16 Pro Max, 17 Pro, 16 Pro, 17, 15 Pro Max, 14 Pro Max, 14
    Pro and S25 Ultra. **The message was telling agents the sheet was wrong when the sheet was
    right**; low agreement is the fingerprint of a price change the modal cannot see.
    **Eric's 30-day rule** (*"If you just updated it within thirty days it probably should exclude
    that altogether"*) reads `repair_price_changes` where `field = 'set_price'`, **not**
    `updated_at` — the row timestamp moves for a turnaround or a part cost too, and only a change to
    the price should silence a comparison about the price (110 rows carry a human `updated_at` in the
    window; **99** actually had their price changed). **Inert today**: none of the 99 has a register
    mismatch at all, because adopting a register price removes the mismatch by definition. It bites
    the next time Matt sets a price the register disagrees with. The reconcile panel honours the
    30-day rule but keeps its own lower 50% bar — it is Matt's review queue and should surface more
    than a live call should. **Still open there: iPhone 14 Pro Camera, sheet $149.99 vs register
    $99.99 on 4 of 4 jobs, and iPhone 14 Camera $99.99 vs $86.**
  • **Damaged & defective parts** — a fifth view in Ticket Compliance (`components/DamagedParts.js`,
    `app/api/dialpad/damaged-parts`, admin/manager). Eric's rule applied where the data carries it
    and **refused where it does not**: **defective** 17 lines with `repaired_by` filled on 17 of 17,
    but **thirteen of the seventeen are the same aftermarket grade** ("Aftermarket Pro: XO7 Soft"
    OLED assemblies) across eight people and all three stores, so **the part leads the screen** — a
    per-person list alone would read as a competence ranking of a supplier problem. Trend worth
    watching: 1 in May, then 2, 4, 2, 3, **5 in October**. **Damaged** 38 lines with `repaired_by` on
    only 7, and **31 of 38 are accessories** (Casper tempered glass, 24 at Fishers — one unit out of
    a ten-pack), so that half is reported **by store, never by person**; attributing by ticket owner
    instead would have put **21 of the 38 on Aerick** purely because the tickets are his.
    ⚠ **No dollar value exists on any of the 55 lines** — `unit_price` and `line_total` are 0 and
    `item_details` has no cost field. Joining to `repair_prices.part_price` was tried and rejected:
    those costs are the stale ones Eric already said to disregard (15 Pro Max reads $40 next to
    16 Pro Max at $370), and **$3,405.86 built on them would be fabricated**. The money is the P&L's
    damage/shrinkage lines. `priced_lines` is computed, so the message retires itself if RepairQ ever
    starts sending a value.
  • **Morning Brief → "Charges waived"** (`discounts?action=waived&date=`). A waived charge is the
    100% discount and RepairQ files it in the line's **status** ("Sold … Charge Waived"), not the
    discount column, so the Discounts card directly above it **has never counted one**: **291 lines
    in six months, Indianapolis 168 / Fishers 83 / Bloomington 40.** Yesterday's lines with ticket
    links and who rang them, then month-to-date against **the same slice** of the previous month.
    64 of 117 waived repairs match a live sheet row at **$211.94** average, so the figure is a
    **floor with the unpriced count beside it** — the rest are Diagnostic and "Other repair", which
    the sheet deliberately does not price per model, and 141 of 291 are accessories. Reads today:
    **October 49 lines, $2,189.88+ at sheet, against 42 by the same date in September.**
    ⚠ Caught while verifying: RepairQ often writes the labour line **and** the part line for one job
    and categorises both "repair", so the first cut priced one waived iPhone 11 screen twice
    ($259.98). Deduped per ticket per model+repair+tier; October-through-24 moved $1,749.90 →
    $1,619.91.
  • Also: `demand-analysis` declared dynamic, ending the "Dynamic server usage" error it logged on
    every build.
  • **Mock-up of all three, from the real rows:**
    https://claude.ai/artifact/1e5KF5XBxE9Gxq1uK8bpSR (private — Eric shares it from the page's
    Share menu). Laying them out found three more bugs, fixed in `34285ef`:
    **(a)** the damaged/defective table printed RepairQ's entire scraped hover blob per row —
    `partKey` and `gradeOf` already cut it so the grouping was right and only the cell was wrong;
    `cleanCatalogName` fixes it. **(b)** That blob is not all noise: "Inventory status" says
    whether MobileSentrix has taken the part back, and **they have taken back all seventeen**
    (15 Pending RMA, 2 RMA Sent). So a defect costs the bench time and a customer coming back, not
    the part — now a column and a stat. **(c)** Both Morning Brief cards printed `item_details`
    names as RepairQ writes them ("Stirling, Luke") while every other screen says "Luke Stirling";
    the new card would have sat directly under the old one spelling the same people two ways, so
    both now go through the roster.
  • **Motion, after Eric asked whether these were as polished as they could be** (`36d9f93`).
    The answer was partly no and partly "deliberately not". **A real defect, now fixed app-wide:**
    twelve components define `@keyframes` and exactly one (BonusesTab) ever checked
    `prefers-reduced-motion`. One block in `app/globals.css` now covers every animation and
    transition in the app, including ones added later, with a `data-keep-motion` opt-out — so a
    new component does NOT need its own guard. (Side effect: loading spinners go static under that
    setting. Correct behaviour; `data-keep-motion` reverses it if anyone objects.)
    **Damaged & Defective** had no motion at all and is the one screen where some earns its place
    — "one line dominates" is the finding, so the bars draw themselves. **The Price Book strip
    deliberately got none**: an agent reads it with a customer on the phone and anything that
    defers the number costs a call. **The Morning Brief was left alone** — it has no entrance
    animation anywhere, so animating one card would read as a glitch.
    What the strip got instead is the state it was missing: it had only loud and grey, so clearing
    a run dropped you into the same line as everyone else and nothing said you had. A **third,
    green state** now fires when your average is at or under the company's. Note the asymmetry is
    on purpose — the **alarm stays a fixed, clearable rule** (a relative alarm can never be
    cleared by everyone) while **praise is allowed to be relative**, because being above average
    costs nothing, it just gets the plain line. Today: 5 green, 2 plain, 1 loud.
  • **The by-month bars ran off the page — found by Eric in production, not by me** (`cd629c0`).
    `Ranked` scaled every bar to **`rows[0]`**, which is the largest row only when the list is sorted by
    count. `monthly()` sorts **chronologically**, so May's 1 line became the denominator and October's 5
    rendered at **500% of its track**, escaped the card and widened the whole page. Both halves were
    affected. Now scaled to the real max and the track **clips**, so a future list cannot overflow even if
    the arithmetic is wrong again. ⚠ The lesson is the one already in this file: the three panels share one
    component, and a shared component inherits an assumption from whichever caller came first — here,
    "the list is sorted by size".
  ⚠ **Verified against live production data through the routes, not in the browser** — local dev has
  no auth bypass, so the Price Book strip, the Damaged view and the waived card are Eric's to
  confirm. Routes were exercised with `?as_admin=1` where it exists and the damaged-parts route
  returns **401** without a session.

10an. ~~**$20,291.80 of gross profit is credited to nobody.**~~ **FIXED 2026-10-27** (`63f0748`), Eric: *"the rule should attribute it to the person who repaired it."*
Promised measurement before touching attribution (rule 2). `sales/route.js` groups ticket GP by
**`employee_added`** and drops system actors, so every ticket RepairQ opens under **"API, Assurant
ServiceNetwork"** — the insurance claims — is credited to **no one**. Aug–Oct 2026: **246 tickets,
$20,291.80, 10.4% of three months' GP.**
⚠ **The per-person split first recorded here was wrong and is corrected below.** Re-measured
against the live route after the change, Aug–Oct: **$173,978.14 credited before, $194,269.94
after**, 0 tickets dropped (was 246), 1 unresolved name either way. Deltas: **Samuel +$5,882.79 ·
Alyssa +$4,502.82 · Luke +$3,988.09 · Andrew +$3,471.95 · Duncan +$2,526.18 ·
Slade +$462.70 · Aerick +$8.49**, against **Alec −$551.22** — summing to $20,291.80 exactly.
The earlier note had Slade, Aerick and Alec all *losing* money; only Alec does. **605 tickets
change hands between people** and net to zero, so the recovered total is the insurance 246 alone.
Exactly the people who do insurance work. The recovery figure ($20,291.80 / 246 tickets) reproduced
exactly on both measurements; only the split moved, so treat a per-person number in this file as
needing a re-run before anyone is told it.
**The fix is one line, not a parser**: `ticket_grades.employee_repaired` and the line-level
`item_details[].repaired_by` agree on *which* tickets have a repairer (1,765 both, **0 either-only**)
and on the name in 1,692 of 1,765 — the other 73 are genuinely multi-repairer. So
`employee_repaired || employee_added` recovers all 246.
**No dollars moved.** Verified in code, not assumed: the commission base comes from the sales-import
rows, not from `ticket_grades`; `scorecard/route.js` **already** prefers `employee_repaired` and
already splits intake vs repair compliance by role. What changed is **what each person sees as their
own gross profit** on Sales & Repairs and My Performance — which is why it waited on Eric rather
than going in as a quiet correctness fix.
The route now returns **`gp_meta.by_repairer` / `by_adder`** (Aug 582/223, Sep 625/204, Oct 557/176)
so a future drop in `employee_repaired` surfaces instead of silently re-crediting whoever opened the
ticket. `sales/route.js` was the **last** route reading `employee_added` alone; scorecard, insights,
zero-profit, customer-journey and tickets were already on the fallback.
**Separate, smaller:** `zero-profit/route.js` uses `resolveName`, which does **not** flip
"Last, First". Its inputs are mostly "First Last" already so the only split is **"Sam Tomey" (4)
from "Samuel Tomey" (46)** — left alone rather than bundled.

10ao. **Review bonus simplified — every review counts, a 1★ is a flag. SHIPPED 2026-10-30.**
Eric: *"Maybe we make it simple. I think it just needs to flag if it notices that there's a 1-star
and then everything else we just count as a review. We really need to simplify this."* One decision
that **deleted the blocker instead of working around it**, and it is worth recording why: the 5★-only
rule was not computable from Places at all (§ 10al), so the tab shipped with a red banner, every
figure labelled an estimate, and two numbers per store for Matt to type each month. **The review
total is the one figure Google reports exactly.** Counting every review makes the tier exact, so the
estimate labels, the entry boxes, the `review_five_star` read/write path and the Business Profile
Reviews API ask are all gone. **Net −123 lines of route.** The simpler rule is also the *lower* bar:
80.6% of reviews are 5★, so ten reviews is ~20% easier to reach than ten five-star.
  • **Tier: 10 / 15 / 20 reviews → $50 / $75 / $100**, unchanged, now computed. **`TIERS` lives in
    the route only** — `ReviewsTab` had its own copy of the table, which is how two screens come to
    disagree about what a store earned; it now reads `tracking.tiers` / `.floor`.
  • **The 1★ is a flag, not a deduction** — the earlier rule halved a store's tier and zeroed it on a
    second. **The data is why a penalty would be wrong, not just a preference:** on a page we hold in
    full the flag is certain, but on a main page Places shows ~5 reviews of several hundred, so a
    penalty would land or not depending on **what Google chose to sample**. Measured: a 1★ moves a
    648-review 4.8 to 4.794, still printing as 4.8 — it takes **~9 in one month** to shift the first
    decimal, so the average only ever catches a catastrophe. `oneStarWatch` therefore returns
    `flag_certain` per page and the UI says "none **seen**", never "none happened".
  • **A 1★ pays nobody; 2★, 3★ and 4★ count and pay.** The only star test left.
  • **The TV board did not move** — checked before shipping rather than assumed. Under 5★-only vs
    every-but-1★ the company list is **identical** (Aerick 5, Samuel 3, Andrew 2, Alec/Alyssa/Luke/Slade
    1): no non-5★ review in the sample names a roster person, and **the single captured 1★ names
    nobody**, so the blocking rule costs no one anything today. 42 items: 36×5★, 3×4★, 2×3★, 1×1★.
  • **October, exact: Bloomington 7 · Indianapolis 7 · Fishers 5.** No store reaches 10, which is the
    third month running that the answer has been the same — **recommendation stands: make November
    the effective month.** The 1★ flag reads 1, on Bloomington's main page, posted 2026-06-25.
  • **Provable-zero baselines** (`baseline_deduced`). The nine department pages were untracked until
    2026-10-18, so their October gain had no baseline. A review count cannot go below zero, so a
    reading of **0 taken inside the month proves the page held 0 on the 1st** — the baseline is
    deduced, never written to the snapshot table. Recovers exactly **2 pages** today (Bloomington
    electronics, Indianapolis computers), both at 0. The other seven already had a review on 10-18
    and stay `null`, which is the honest answer.
  • ⚠ **Still unknown and worth one decision: Indianapolis consoles took its first ever review on
    2026-10-21** (§ 10am) and that review is **not in the +7**. Its 10-18–10-20 snapshots are `null`,
    and the provable-zero rule will not trust a null. Backfilling those nulls to 0 (offered on
    2026-10-29, still not done) would pin the baseline and credit it. **I did not backfill** — the
    nulls predate the `e6174f8` "no reviews is 0, not unknown" fix, and writing an inferred 0 into
    the snapshot table to make a count go up is exactly the invented-figure trap. Evidence it really
    was zero: the three null pages all became 0 the day the fix landed, and Indy consoles stopped
    being null **on the day it got its review**. Eric's call.
  • **No POST handler on `google-tracking` any more.** `save_five_star` was its only write; a stale
    client now gets a **405** instead of a 200 for a number nobody needs. `review_five_star` is left
    in the database, empty and unread — dropping a table is Eric's call, not a side effect of this.
  • ⚠ **One decision left, and the simplification already answered the version I asked on 10-29.**
    That question was whether Matt's entry box should mean "main page only"; there is no entry box
    now, so it is moot. What remains is whether the **1★ halving** is really dead — Eric's earlier
    rule, now replaced by a flag. Nothing pays, so it does not block.
  • Also fixed: `ReviewsTab` was using the **tier floor** where it meant the **page-established
    threshold** in three places. Both read 10, so it was invisible — and wrong the day either moves.
    Now `tracking.floor` and `credits.rules.thin_under` respectively.
  ⚠ **Verified against live production data through the routes** (tracking, review_leaders, the 401
  on credits, the 405 on POST) and with a clean `npx next build` grepped for "Attempted import
  error". **The UI is Eric's to confirm** — local dev has no auth bypass.

10ap. **The 1★ is a DEDUCTION — SHIPPED 2026-10-30.** Eric, reversing the flag-only rule the same
day: *"It should be a deduction. A 1 star should cut a bonus. Ill take your recommendations
otherwise."* **One 1★ halves the store's tier for the month; a second zeroes it.**
  • **Three recommendations I made rather than asked for, each with the reason, each reversible:**
    **(a) ONE LEVER, NOT TWO.** The 1★ still counts as a review toward the threshold and is *not*
    also subtracted. Stacking both makes one bad review worth the whole bonus at the margin: a store
    on exactly 10 drops to 9, misses the floor and gets **$0** where halving leaves **$25**. With the
    measured **45.8%** chance that a store genuinely performing at 10/month lands at 9 anyway, stacking
    punishes variance rather than service. It also keeps the count exactly what Google publishes,
    which is the property that made the simple rule possible.
    **(b) 1★ ONLY, not 2★** (his earlier draft said "1 or 2"). Cleaner line, and the data is
    indifferent: 42 captured reviews hold **one 1★ and no 2★**. `PENALTY_AT_OR_BELOW` is the one
    constant to change.
    **(c) NAMED CREDITS SURVIVE.** The tier is collective, the $10/$20 follows the person; and a 1★
    already pays its own named employee nothing.
  • **THE DEDUCTION RUNS ON EVIDENCE, which is the part that makes it defensible.** Places shows ~5
    reviews of a main page's several hundred, so "no 1★ seen" is not proof. A penalty that fired only
    when Google happened to sample the review would be arbitrary. So it applies to a 1★ we can point
    at — synced, or **recorded by a manager from the Business Profile inbox** — and one nobody has
    seen docks nobody. **The gap errs toward the employee**, same direction as the forward-only
    answer-rate rule: never take money back on a number we cannot stand behind.
  • **`record_one_star` needs NO migration.** It writes a `google_review_items` row with a `manual:`
    review_key. Verified against the live table: insert 201; the **unique index on
    (listing_id, review_key) rejects a duplicate with 409**, so recording the same review twice
    cannot dock a store twice; and the sync only ever upserts, so a manual row is never cleaned away
    by a later poll. `remove_one_star` deletes a `manual:` row **only** — a penalty clearable by
    deleting Google's own review is not a penalty (403). This re-adds the POST handler removed in
    `bbdf201`; it is now the route's only write.
  • ⚠⚠ **TWO BUGS CAUGHT IN MY OWN OUTPUT BEFORE SHIPPING, both payroll-shaped.**
    **(1) The deduction was not month-scoped.** The only 1★ we hold is dated **2026-06-25** and the
    first cut **docked OCTOBER for it**. Now scored against the month the review was POSTED; the
    all-time count is kept as context and never multiplied by anything. A 1★ with no `posted_at`
    cannot be assigned to a month, so it docks nobody and is surfaced as `one_star_undated` (42 of 42
    items carry a date today, so this is a guard).
    **(2) `penalty_applied` was true with no tier to halve** — Bloomington (1 one-star, 7 reviews,
    no tier) read "tier halved" when nothing was halved. Split into `penalty_applied` (money actually
    moved) and `penalty_pending` (on the books, bites if they reach the floor).
  • **Both figures always travel** (`tier_pays_before_penalty` and `tier_pays`). A card showing only
    the final number cannot tell "missed the threshold" from "reached it and was docked", and those
    are two different conversations with a store manager. The UI strikes through the original.
  • **10 unit cases, every branch exercised** (none of this is reachable from live data this month):
    12 reviews clean $50 · one 1★ **$25** · two **$0** · five still $0 · at the floor with a 1★
    **$25 not $0** · $75 → $37.50 · $100 → $50 → $0 · below the floor pending not halved · June 1★
    does not dock October but does dock June · undated surfaced not charged · manual told from synced.
  • **October is unaffected: 0 1★ posted this month, no store docked**, and no store reached a tier
    anyway (Bloomington 7 · Indianapolis 7 · Fishers 5, against Carmel's **+11**).
  • ⚠ **This puts an API back in scope and I told Eric the opposite the day before.** With no
    penalty, counting every review needed nothing from Google beyond what we have. With a penalty, a
    1★ we never see is **money paid that should not have been**, so detection now matters — and the
    **Business Profile Reviews API** (owner OAuth) reaches exactly the three main pages Eric owns,
    which are the three we only sample. Until then the inbox button is the complete source.
  • **RECOMMENDATION, not yet contradicted: keep the deduction OFF the TV.** `ScreenReviews` hangs
    unsigned-in in a public part of the shop and deliberately carries names and counts only. A board
    reading "Fishers: tier halved" is a disciplinary notice in front of customers, naming a whole
    team for one review nobody on it may have caused. Recognition on the wall, money on the dashboard.
  • Also fixed: **the TV badge said "Rankings" on the Reviews screen.** The rotation went 2 screens
    → 3 when that screen shipped and `TVDashboard`'s label never gained a third branch, so it has
    been hanging on the wall mislabelled since 2026-10-27.
  • **The view, from the real rows:** https://claude.ai/artifact/F7tzXcT8NExVsehswycouJ — the tab as
    it renders today, the three docked/pending states worked from the rule, and the shop TV.
    (Private; Eric shares it from the page's Share menu.)
  ⚠ **Verified through the routes against live production data** (month scoping, the applied/pending
  split, 401 on both POSTs without a session, the DB round-trip of a manual record) and a clean
  `npx next build` grepped for "Attempted import error". **The UI is Eric's to confirm** — local dev
  has no auth bypass, so neither the record form nor a real deduction has been clicked.

10aq. **TV dashboard link on every page — SHIPPED 2026-11-01** (`9163f6f`), closing **open item 17**.
Eric: *"lets make sure there is a TV dash link available to each store on their respective pages in
case they need it."* `/tv?store=<key>` has been public and unauthenticated since it shipped; the only
way onto it was remembering the query string.
  • One shared `components/TVLink.js` so the URL shape lives in one place and a store can never be
    sent to another store's board. Placed in three headers: the **main dashboard** (follows the store
    toggle), the **appointments page** (follows the store selected there — which also covers **My
    Performance**, since it renders under that header), and the **Price Book** (the viewer's own store).
  • **"All Stores" renders a three-store picker rather than guessing.** `/tv` itself still defaults to
    Fishers, which is right for a bookmark and wrong for a button somebody clicks while looking at all
    three. Opens in a new tab — the board is meant to be left up on a second screen.

10ar. **"Where to ask for a review" — SHIPPED 2026-11-01** (`24f5b67`). The free half of the review
push from § 10al, built **independent of the bonus** because no bonus fixes a link that does not
exist. The "Make It Easy" tip on My Reviews has said *"text them the direct review link"* since it was
written, with **no link anywhere in the app to text**.
  • New **`google-tracking?action=ask_pages&name=`** (any signed-in role) reads the work the person
    actually closed and maps it to the page for that kind of work. **Explicit allowlist, never a
    prefix match**: `game_console` → consoles, `laptop`/`computer` → computers,
    `tablet`/`watch`/`other` → electronics, `phone` → main. An unmapped category is **counted and
    shown**, never dropped. Card in `components/ReviewAskCard.js`, at the top of My Reviews and
    **outside** the `reviewBonus` gate — which page to ask on must not depend on the monthly sheet
    having been filled in, and that sheet is the thing that is sometimes missing.
  • ⚠⚠ **TWO CORRECTIONS TO MY OWN FIRST CUT, both found by running it against live data.**
    **(1) It dropped phone work entirely**, on the theory that only the department pages need help.
    That throws away **about 60% of every tech's tickets** (41–75 of each person's 30-day total), and
    the store **tier counts every review across all four pages**, so a phone review pays the store
    exactly like a console one. Main pages now flow through as ordinary rows; they carry **559 / 650 /
    893** reviews so they are never thin and the existing sort already puts them last — the special
    case disappeared rather than being patched.
    **(2) `thin` omitted the main-page exclusion that `credits` has.** Inert today, but a failed
    snapshot reading low on a main page would have had this screen promise the **$20** premium where
    `credits` would not — **two screens quietly disagreeing about pay**. Same test now, clause for
    clause, and `THIN_UNDER`/`NAMED_MAIN`/`NAMED_THIN` hoisted to module scope so there is one
    definition, not two (the TIERS lesson from § 10ao).
  • **The card shows NO DOLLAR FIGURES.** The route returns `named_amount`, but the bonus is not
    approved and a number on a technician's own screen reads as a promise of pay. *"Still under 10
    reviews"* ranks the same rows without promising anything. **Put the money there only once Eric
    signs the bonus off** — that is the one edit this card needs then.
  • **Measured for all 8 technicians over 30 days**, through the real `lib/roster-resolver.js` and
    the route's own bucket map. **Every person's accounting balances exactly** (`placed +
    uncategorised = tickets_matched`), "Sam Tomey" resolves to Samuel Tomey, an unknown name returns
    no rows, and `employee_repaired || employee_added` is used so the insurance tickets of § 10an
    prompt the technician who did the work.
  • **What it surfaced: all nine department pages are under ten reviews and four have NEVER been
    reviewed** (Indy computers 0, Bloomington electronics 0, Indy consoles 1, Bloomington computers 1,
    Fishers computers 1). Duncan alone closed work against **nine different department pages** in 30
    days. And **19–33 tickets per person carry no `device_category`** — 625 of 2,456 since August,
    a quarter of everything. That is **open item 11 showing through**, and the card states it in the
    person's own words ("that is a gap in how the ticket was graded, not in your work") rather than
    hiding the shortfall.
  ⚠ **Verified through the route and against live data**: 401 without a session on the new action
  (checked **before** the name validation), `?action=tracking` still unauthenticated as designed, the
  threshold hoist leaving `credits` byte-identical in behaviour, and a clean `npx next build`. **The
  card itself is Eric's to confirm.**
  • **Build method worth keeping:** Eric had a dev server on **:3001**, and `npm run build` wipes
    `.next` under a running dev server and 500s every route. Both builds this session ran in a **copy
    of the tree in the scratchpad with `node_modules` junctioned in** (3.3 MB copy, full real build),
    so his server never went down. Use that instead of killing his process.

10as. **The TV board was clipping its own cards at 1080p — FIXED 2026-11-01** (`5efcc20`). Found
while opening the board to check the new links, and **measured at the real TV size rather than
guessed**: at 1920×1080 the two top Daily Dash panels had `scrollHeight` **534 and 536 against a
`clientHeight` of 420**, so ~115px of each was being cut by the panel's own `overflow: hidden`.
  • **What was cut was not decoration.** Left panel: the entire review progress block — "0 of 15",
    the bar, and "10 more just to clear the floor". Right panel: the **bonus tier track**. Both were
    added later (§ 10af and the answer-rate tile) **underneath heroes already sized to fill the card
    on their own** — a one- or two-digit number at 140px takes a third of a 420px panel.
  • Heroes shrunk **140 → 70** and **180 → 108**, dividers and panel padding tightened. Verified by
    re-measuring: **all four panels overflow by 0**, and a sweep of every `overflow: hidden` element
    across **all three screens** finds **nothing clipped**. The three screens are mounted together and
    toggled by opacity, so one DOM pass covers the whole rotation — worth knowing for the next check.
  • **Also: "Pages still worth $20" sat above a list capped at `slice(0, 7)` when there are nine.**
    A truncated list reading as a complete one is exactly the "Closed by" defect of § 10ac. It now
    says **"the emptiest 7 of 9 pages worth $20"** when the list is cut and keeps the old wording when
    it is not; confirmed in the DOM that the longer title still fits on one line beside its label.
  ⚠ The lesson repeats: **a panel with `overflow: hidden` and a fixed grid row will swallow whatever
  is added last, silently.** Anything added below a hero on the TV needs a re-measure, not a glance.

10at. **WE DO NOT TEXT CUSTOMERS** (Eric, 2026-11-01: *"Corp guidelines prevent us from texting clients
by the way"*). **The app was telling staff to.** `MyPerformanceTab`'s "Make It Easy" tip has read
*"Have a QR code at the counter or text them the direct review link right after the repair"* since it
was written, and the new review card said a customer cannot find the department page *"unless you send
them the link"*. Both now name the two channels that are allowed and in the room: **open the page on
the counter screen while the customer is still there, or keep a QR by the register.** "Copy link"
stays — it is how you make that QR or counter card — and the card now says plainly what it is not for.
  ⚠ **Anything added to this repo that nudges a customer must pass this test.** The review push is
  the obvious place, but so is any future appointment reminder, follow-up or deposit chase. The
  channel question is a policy question, not a UX one, and the answer here is: **in person, at the
  counter.** Nobody had told the dashboard, so it had been coaching against policy for weeks.
  • Also raised the review card's 9px uppercase labels from `--text-muted` to `--text-secondary`
    (3.4:1 → 5.2:1 on the dark card).
  • **Mock of the card from the live rows**, two people because its shape changes a lot between them:
    https://claude.ai/artifact/WrdvscjDkbSzAW8eSd6L9Q (private — Eric shares it from the Share menu).

10au. **The TV review board was all-time next to a monthly tile — FIXED 2026-11-02.** Eric,
looking at the Fishers board: *"Does this reset and track monthly?"* **Half of it did.**
  • **"Reviews this month" — yes.** A real subtraction between snapshots, reading November
    two days in (Fishers 0 · Bloomington 1 · Indianapolis 1).
  • **The two name leaderboards — no.** `review_leaders` took a `period` parameter, **echoed it
    back in the response and never filtered on anything**; `posted_at` was selected and unused. So a
    lifetime tally hung directly beside a month-to-date figure on the same screen.
  • **What that was actually saying.** Measured on the 44 captured reviews: **Samuel Tomey ranked
    second company-wide on 3 credits whose most recent is JUNE**, and **Aerick's 5 span March to
    September** — while **October's real named reviews were Andrew ×2 and Alec ×1, every
    one of them Bloomington.** The Fishers panel hanging in the Fishers store named nobody who had
    earned anything that month. Named credits by month: Mar 2 · Apr 1 · May 2 · Jun 1 ·
    Jul 2 · Aug 1 · Sep 2 · Oct 3 · **Nov 0**.
  • **The month leads now, and both windows travel** (`company` / `by_store` are the month,
    `company_all_time` / `by_store_all_time` beside them). **The fall-back is deliberate**: a month
    is a small number and on the 1st it is empty, so rather than hang a board of zeros the panel
    shows all-time and **says so in the heading** ("Fishers — named, all time" · "All three
    stores — all time · nobody named yet in November"). A list under a heading that implies
    the wrong window is the § 10ac "Closed by" defect again.
  • **The $20 page list stays lifetime on purpose** and now says so (`thin_pages_window`): that
    premium asks whether a page is established yet, which is a question about the whole page.
  • Also fixed: `counted` was incremented **before** the `is_ours` check, so the sample size had
    been quietly including **Carmel's** reviews (41 → 32 on our pages). Nothing read it, but a
    per-month version now exists for a screen to show.
  • **THE PAYABLE PATH HAD THE SAME GAP — FIXED the same day on Eric's "go ahead"**, in its own
    commit as a bonus-dollar file. `?action=credits` returned **every review ever captured** with a
    $10/$20 `amount` and **no window**, so "Credits to confirm" ran from **2025-09 to 2026-10, eleven
    months, in one list**. Each row printed its own date, so nothing on screen was false — but it
    is a payment queue for a **monthly** bonus, and working it in November meant confirming $10
    against a review from March.
  • **The flat list is $150 across 13 credits. October — the month anyone would actually settle
    — is $30.** (The `$120` in § 10al was that same lifetime figure measured on 10-20, when 31
    items were held rather than 44. A lifetime total read as a month's.) Per month: Oct $30 · Sep
    $30 · Aug $20 · Jul $10 · Jun $10 · May $20 · Apr $10 · Mar $20; **November $0.**
  • **The hazard in scoping it is the opposite one** and is the part worth keeping: an empty
    current month would read as "nothing to settle" while October sat unpaid. So `months` indexes
    **every** month holding a credit with its counts and dollars, the tab renders them as a picker
    with the amount on each chip, and the running month is **always offered even when empty**.
    **A month can be hidden from the list, never from the index.**
  • **Reconciled before and after, which is the check that matters on a payable path:** sum of
    every month plus the undated bucket equals the old flat total **exactly — $150 / 13 credits
    either way, nothing lost**. A credit whose review has no date belongs to no month, so it is
    returned separately and never folded into the current one (0 of 44 items today; a guard).
    The queue's own rating-mix footer is month-scoped too, because the sentence under it is about
    the store tier and the tier is monthly; all-time kept beside it.
  • **Nothing is written to any ledger and the bonus is still unapproved.** 401 confirmed on
    `credits` with and without `period`, and on the POST; `review_leaders` still public by design.

10av. **Counter sales were the only thing scoring zero — SHIPPED 2026-11-03** (`8f343f7`).
Eric asked the question that mattered before approving it: *"Is it certain that all sales tickets
are zero right now? If so how does that impact everybody's scores? Will everybody be a platinum?"*
Measured both halves before touching anything.
  • **No, they are not all zero** — October: 35 of 211 exactly 0 (16.6%), 75 in the 1–19 band,
    **208 of 211 under 60**, three at 60+. Mostly very low, not uniformly nil. But every single
    ticket scoring **0 overall in October was a Sale**: zero Repair and zero Claim tickets score 0
    (Repair averages 74.1, Claim 72.7).
  • **No score moves and nobody changes tier**, which is the whole point. `scorecard/route.js` reads
    `ticket_grades` **exactly once** and that one query carries
    `.or("ticket_type.is.null,ticket_type.neq.Sale")`, so a Sale row has never reached the tier
    math — a row that never arrives cannot move an average. `action=stats` and `flags/route.js`
    exclude them too. **The exclusion is not a change to scoring; it stops the list lying about a
    score that was already right.**
  • **What people were actually being shown**, last 60 days — the left column is the list on their
    own page, the right is what the scorecard already used: **Luke 67.2 → 79.1 · Alyssa 69.5 → 79.0
    · Aerick 68.8 → 77.5 · Samuel 63.2 → 74.1 · Alec 63.7 → 72.8 · Duncan 68.5 → 75.1 · Slade
    59.8 → 66.4 · Andrew 49.4 → 54.5.** 8–12 points of harshness that existed only on that screen.
  • **Two read paths, not one.** `tickets?action=employee_tickets` (the technician's own list) and
    `tickets?action=list` (the Compliance table, sitting directly beneath stats that already
    excluded them). Verified live after the change: Alec's list returns **159 tickets averaging
    73.3 with zero zeros**, from 41 sales excluded. `include_sales=1` restores them on `list`.
  • **Why this blocked two things from the 11-02 meeting.** Eric's *"the most gains we can have is
    for everybody to go through and find the ones where they have zeros"* would have sent all eight
    technicians to anonymous accessory sales, and Matt's proposed *"anything below a 60 out of 100
    is unacceptable"* floor fires on 70% of Andrew's tickets with sales in and **58%** without —
    Alec **35% → 16%**. Andrew is last either way, so Matt's read on him holds.
  • The count travels on both responses and is printed on both screens. A list that quietly drops
    rows is the "Closed by" defect of § 10ac, and the fix must not become it.
  • **"So this isn't going to cost me money?"** (Eric, 2026-11-03) — **no, and it is checkable
    rather than a judgement.** The two changed actions have **exactly two consumers**:
    `employee_tickets` → `MyPerformanceTab` only, `action=list` → `ComplianceTab` only. Grepped
    every use of that ticket state: it produces a **ticket count, an average score, an average
    turnaround, an average GPM%, a device breakdown, a role split and the list itself** — **no
    dollar total is computed from it anywhere.** Gross profit appears only **per row** inside the
    list (`MyPerformanceTab.js:2465`, `:2534`), never summed. The GP figure a person sees as *theirs*
    comes from `sales/route.js` `gpByEmployee` (§ 10w, § 10an), a different read. Commission base
    is the sales-import rows; the tier multiplier comes from `tier-history`; answer-rate is calls;
    the non-phone bonus is `advanced-repair-traffic`, which already drops Sale via `isRepairish`.
    **Three display numbers do move, upward, on the technician's own page** — Tickets Graded falls,
    Avg Score rises, Avg GPM% shifts. That is the fix, not a cost.

10aw. **My Reviews was quoting a bonus rule that no longer exists — REBUILT 2026-11-03**
(`ccd2825` route, `efa07fe` screen). Eric, 2026-11-02: *"I don't see on the commission side the
review portion. So that needs to be wired in"* and *"the review data is not available down there."*
Then: *"Let's get it out. Make it new and correct."*
  • **The cause was not missing data.** `reviewBonus` computed the **superseded** rule — $5 per
    review above 10, plus **$5 per photo review**, times the team size — from `google_reviews`,
    which holds **four rows, the newest from August 2026** and three from April. So the panel either
    read "Review Data Not Available" or quoted a rule nobody agreed to, and its "Request Photos"
    tip promised *"$5 each regardless of minimum"* — money the agreed rule does not pay at all.
    **A dead table was the visible symptom; a dead rule was the actual defect.**
  • **ONE DEFINITION.** The $10/$20 named-credit rule moved out of `?action=credits` into
    module-scope `creditRowsFor()`, because the technician's screen now needs the same answer as
    the manager's queue — and this file has already shipped that exact bug twice (`ReviewsTab`'s
    private copy of `TIERS` § 10ao; `ask_pages` missing a clause of the `thin` test § 10ar), both
    invisible until the month they would cost somebody money. **Proven before pushing: the old
    inline mapper and the shared one produce 44 identical rows, 0 field-level differences, $150
    attributed either way.**
  • **New `?action=my_reviews&name=`** — any signed-in role, so a technician reads their own number
    without being a manager. Returns that person's credits and **nothing else**: no other
    employee's, no payment state, no store totals. **The tier is NOT recomputed** — it comes from
    `?action=tracking`, which already computes it and is already public, so there is no second copy
    to drift. No store filter, because named credits follow the **person** (§ 10al): Duncan works
    three stores. Verified live: **401 without a session, and 401 before the name check rather than
    400**; per-person credits reconcile exactly against the queue — **$150 over 14 credits both
    ways** — and Matthew Slade appears at **$0 "not bonus-eligible"** rather than being dropped.
  • **Four things the card refuses to do**, each because the alternative states something untrue:
    it opens with **"proposed — not approved to pay yet"** (a dollar figure on a technician's own
    page reads as a promise, and the route still says `payable:false`); **both tier figures always
    travel**, the pre-penalty one struck through, because a single number cannot tell "missed the
    threshold" from "reached it and was docked"; an **incomplete month is never shown as a tier**,
    it names how many pages lack a pre-month reading and says the real number is this one or
    higher; and **"0 named" is reported as "none we hold"**, never "nobody named you", because
    Places returns a sample.
  • ⚠ **TWO RULES FROM THE 11-02 MEETING ARE NOT IMPLEMENTED AND NEED ERIC'S WORD.** Both are now
    named constants at the top of the route, left at the route's existing behaviour:
    **`SPLIT_NAMED_CREDIT`** (a review naming two people — $5/$5 as stated in the room, or $10 to
    each as the code does) and **`NAMED_CREDIT_NEEDS_STORE_FLOOR`** (does a named credit pay when
    the store misses 10?). Guessing either way puts an unapproved number on a technician's screen,
    which is the one thing this card is built not to do. One line each, one place, both screens
    move together. Nothing pays, so it does not block.
  • **November reads $0 for everyone** and no store has a tier — Fishers 0, Bloomington 1,
    Indianapolis 1 review as of 11-03, all three counts complete, no 1★ posted. The card renders
    "10 more to clear the floor."
  • Also fixed here: the Reviews tab's **error dot followed the dead `google-reviews` route**, so a
    failure there would have flagged the tab red permanently while the real data loaded fine. It
    now follows the read that feeds the tab. **The dead fetch stays in the `Promise.allSettled`
    array as a labelled dead slot** — removing it renumbers every `results[N]` below and silently
    rewires five other reads (§ 10ad).
  ⚠ **Verified through the routes against live production data and a clean `npx next build` grepped
  for "Attempted import error". The card itself is Eric's to confirm** — local dev has no auth
  bypass. Both builds ran in a **scratchpad copy of the tree with `node_modules` junctioned**,
  because Eric had a dev server on **:3001** (§ 10ar).

10ax. **Per-store flash sales — ASKED FOR, NOT BUILT, and the first one is worth a second look.**
Eric, 2026-11-03: *"I like this direction. Should it be its own tab? I can't think of a different
place to put it. Also how will it tie into the price and demand?"* Measured the proposed sale before
designing the mechanism for it.
  • **The premise of the Indy HDMI sale does not survive the data.** Over six months,
    **Indianapolis rings the MOST HDMI work and collects the LEAST per job: 80 lines at $123.63
    average, against Fishers' 66 lines at $144.74** — on an effectively identical list price
    ($177.37 vs $182.57). Volume is steady (11–16 jobs/month, no decline), and **October's Indy
    average was already $135.45**, so a $129 promo is close to the price Indy is effectively
    charging today. The store said to be losing console work to an ex-employee's shop is the store
    winning the most of it, most cheaply. ⚠ This is across all HDMI models pooled; a single-model
    figure could differ, and that is exactly what the mechanism below would settle.
  • **Recommendation on where it lives: the PRICE goes on the Price Book row, not in a new tab.**
    A promo screen holding a price is a second price list, and an agent with a customer on the phone
    reads one place. A per-store, date-windowed override on `repair_prices` keeps one source of
    truth, and the booking floor and the 50% deposit follow automatically because both are computed
    off the **quoted** price (§ 10q, § 10x).
  • **A tab is right for the MESSAGE, wrong for the number.** Store messages are not all about
    price ("closed Thursday"), so a small Matt-editable Messages & Promotions surface earns its
    place — and it is what feeds the **fourth TV screen** Eric approved. Rotation is already 3
    (§ 10ap); `TVDashboard`'s badge label needs a fourth branch, which has been wrong once already.
  • ⚠⚠ **$129 IS NOT A DISCOUNT — IT IS ALREADY ON THE SHEET.** On a console row the "tier" is
    **turnaround, not part grade**. `Play Station 5 (all models)` · HDMI port carries four live
    rows: **Same day $199.99 · 2–3 business days $159.99 · 3–5 business days $129.99 · 5–10
    business days $99.99** — and $129.99 is the 3–5 day price, which is the turnaround § 7 says
    consoles are pitched at. Xbox Series S runs $149.99 / $129.99 / $109.99 / $99.99 the same way.
    Indy's October HDMI average of **$135.45** sits between the $129.99 and $159.99 tiers, i.e. Indy
    is already selling mostly the 3–5 day tier. **The sale with something to prove is on SAME DAY**:
    $199.99 → $169.99 gives up $30 a job; at 11 jobs a month that is $330 of revenue, and two extra
    same-day jobs at $169.99 is $340. ⚠ Whether that is *profit*-neutral is **not computable** —
    **no console row on the sheet carries a part cost** (`floor_price` null on all 40 HDMI rows), so
    only revenue can be stated.
  • ⚠ **A false gap I nearly reported:** `device ilike '%playstation%'` returns **0 rows**, because
    the sheet spells it **"Play Station 5 (all models)"** with a space. PS5 is the company's
    single biggest HDMI job (84 of 176 lines in six months) and it **is** on the sheet. Match console
    devices through `lib/device-model.js`, never a hand-rolled LIKE — the same lesson as
    `catalog_item` vs `name` in § 10x.
  • **How it ties to Price & Demand, and why a flash sale is a BETTER experiment than a permanent
    change:** every override writes `repair_price_changes` exactly as a price edit does, so the
    existing dashed markers and 60-day before/after light up for free (§ 10q Phase 2). But a window
    has an **end**, which gives a during-window and an after-window — a natural A/B instead of a
    bare before/after. The question it must answer is not "did jobs go up" but **"did total profit
    go up"**, measured as jobs/week **and** money in the window against the eight weeks before.
  • **Mock-up of all three, from the live rows** (Eric asked for each separately, 2026-11-03):
    https://claude.ai/artifact/QxUHEQjd4CWRFo19gzt95y — a Design canvas with three artboards: the
    shipped My Reviews card in **three real states** (Aerick/Fishers/November empty, Andrew's two
    real October credits at Bloomington, and a docked tier worked from the rule since no store has
    reached one), the **flash-sale row + Matt's editor + the during/after panel**, and the
    **fourth TV screen**. Private — Eric shares it from the page's Share menu. Message copy on the
    TV board is a **placeholder**, not invented text; the "booked at it" tile reads — because
    nothing is booked yet.
  • **Review sync cadence, asked the same day:** `vercel.json` runs
    `google-tracking?action=sync` at **`50 11 * * *`** — once daily, 11:50 UTC = **6:50am ET**. So a
    new review shows up the next morning, not live. ⚠ And the real lag is **Google's**, not ours:
    Places returns a relevance *sample* of each page's reviews, so a named review on a main page
    (559–893 reviews) may take days to enter the sample **or never appear at all**. The review
    TOTAL — which is what the tier counts — is exact and updates next morning; the per-person
    naming is best-effort, which is why the card says "none we hold", never "nobody named you".

10ay. **Review credits: splits 5/5, and NOTHING pays if the store misses 10 — SHIPPED 2026-11-03**
(`5773410`, payroll, isolated commit). Eric: *"Yes it splits 5/5 and no it doesnt pay if you miss 10."*
Both were already one-line constants (§ 10aw), but the floor gate needed real work: the credit rule had
no idea what its store took that month.
  • **`storeGainsByMonth()`** generalises the subtraction `?action=tracking` already does for the running
    month to ANY month, so the gate scores against the month the review was **POSTED** in. The gate and
    the tier therefore read the same count **by construction** — a second way to count a store's reviews
    is how two screens come to disagree about pay, which this file has had twice (§ 10ao, § 10ar).
  • ⚠⚠ **THE WHOLE QUEUE WENT $170 → $0.00.** No store has reached 10 in any month there are snapshots
    for — October **7 / 7 / 7**, November so far **Fishers 4 · Indianapolis 2 · Bloomington 1**. That is
    the rule working, and it means **the floor is now the entire programme's switch**: at nine reviews a
    month costs nothing at all, tier or named. Worth saying out loud before anyone reads a $0 as a bug.
  • **The 5/5 split bites exactly once today**: the Bloomington main review of **2026-10-04 names Andrew
    McLelland AND Alec Wilcher**, so $10 becomes $5 each. Andrew's October therefore reads **$15, not the
    $20** in the 11-02 mock — correct that figure if anyone quotes it.
  • **11 of the 15 credits are blocked as "we were not tracking review counts in `<month>`"** — every
    month before 2026-10 has no snapshot to subtract from. **Unknown does NOT pay, and says why**:
    inventing a count to justify a payment is the trap this file keeps away from. Nothing pre-November was
    ever going to be settled, so it costs nobody.
  • **HELD IS NOT REFUSED**, and that distinction was most of the work. The credits queue filtered on
    `amount > 0`, so under the gate it would have shown an **empty list in every month** — the
    truncated-list-under-a-complete-heading defect (§ 10ac) a third time. Both figures travel everywhere
    now: `amount` / `amount_if_floor_met`, `payable_credits` / `held_credits`. The month picker reads
    "$15 held", the queue keeps its Confirm button (the month is not over, and confirming the name is what
    makes it payable the moment they clear 10), and My Performance says **"your store is 3 short of 10"**
    instead of a bare $0.
  • **Deliberately untouched: the 1-star DEDUCTION still leaves named credits alone** (§ 10ap (c)).
    Missing the floor and being docked for a bad review are different things and only the first holds a
    credit. Anyone re-reading § 10ap should not conclude the deduction now blocks credits too.
  • Still pays nobody; no ledger row is written.

10az. **Flash sales, store messages, and a fourth TV screen — SHIPPED 2026-11-03** (`cb50e9e`).
Items 3 and 4 off the 11-02 meeting. **`sql/migration_promotions.sql` RUN by Eric 2026-11-03**
(`repair_price_sales`, `store_messages`); verified live the same hour — `?action=board` returns
`success` with empty arrays instead of `not_configured`, and the price-book GET reports
`sales_unavailable` unset with `live_sales: 0`. The whole path is wired and waiting on a first sale.
  • **A SALE CANNOT LIVE ON THE PRICE ROW.** `repair_prices` has **no store dimension** — one sheet
    serves all three stores, which is the point of it — and a sale is per store and per date window. So
    it is its own table, and **a company-wide sale is three rows**: every read stays a plain store filter
    and ending it early at one store needs no special case.
  • **What the agent sees.** The sale price leads on the row with the listed price struck through beside
    it (they are asked "is that your normal price" constantly). In the booking panel the sale price
    becomes the **REFERENCE** price, not a discount off one — so a quote at it is **not** recorded as the
    agent's discount, or the discount strip (§ 10am) and Price & Demand would both blame them for quoting
    what management told them to quote. Read **per store** from `sales_by_store`, since the panel can book
    any store: using the viewer's own sale would price a Fishers booking off an Indianapolis one. The
    average-based book floor is also suppressed under a sale price, for the same reason.
  • ⚠ **THE LEDGER LINE IS `field: "sale_price"`, NOT `"set_price"`**, and that is load-bearing in two
    places that already read `repair_price_changes`: price-book's **30-day rule** silences the "register
    rings a different number" message after someone SETS a price, and a temporary sale must not silence a
    comparison about the standing one; **quote-metrics** draws before/after with 60 days either side of a
    `set_price` event, and a sale has an END, so 60 days after is mostly the period after it finished.
    The right comparison is the window against the same number of days immediately before, computed in
    `?action=list`.
  • **Measured as DEMAND and says so**: appointments booked against that row at that store, during vs the
    same length of window before, "too early to read" under four decided bookings. It states revenue given
    up and **claims nothing about margin** — the sheet's part costs are the stale ones (§ 10x) and no
    console row carries one at all, so a profit figure would be fabricated.
  • **The TV**: fourth screen, **light theme to match the three it rotates with** (the mock was drawn
    dark; matching its neighbours beats matching the mock). The rotation's length had lived in **three**
    places — a ternary chain for the badge, a literal `% 3`, three hand-written dots — which is exactly
    why the reviews screen hung mislabelled "Rankings" when it went 2 → 3 (§ 10ap). One `SCREENS` array
    now drives the label, the modulus and the dots. Messages are capped at the three that fit at 1080p and
    the count that did not travels (§ 10as).
  • ⚠ **`store_messages` IS EFFECTIVELY PUBLIC** — the board reads it unsigned-in, like rankings and
    reviews. The compose form says so in as many words. **The 1-star deduction stays OFF the TV** for the
    same reason (§ 10ap).
  • **NEW SHARED RULE: `isMissingTable()` in `lib/constants.js`** — a missing table **degrades**,
    everything else is **loud**. Verified against the live server: PostgREST answers **PGRST205**, "Could
    not find the table 'public.x' in the schema cache"; Postgres answers 42P01. This mattered immediately:
    the first cut **threw** on the sales read, which would have **500'd `/prices` for every agent** in the
    gap between the deploy and Eric pasting the migration. Migrations here are applied by hand, so that
    gap is a permanent fact of this repo and **any new table read from an existing screen needs this
    treatment.** Confirmed through the route: price-book returns 200 with **765 rows** and
    `sales_unavailable` naming the file; the TV board returns "nothing running", which is **exactly true**
    when the table that would hold a sale does not exist.
  • Verified: **401** on `list`/`rows` and both POSTs without a session, **400** on an unknown store,
    "CPR Bloomington 2" → bloomington, **25 unit checks** on the window arithmetic and `decorate` (month
    and year ends, DST, first and last day, a one-day sale, an orphaned row whose sheet line was deleted,
    and a "sale" priced ABOVE the sheet — allowed through so the form can say it is not a sale).
    **The UI is Eric's to confirm**: local dev has no auth bypass and neither form can be clicked until
    the migration runs.

10ba. **Instruction document for Matt** (2026-11-03), covering items 1–4 as Eric asked:
https://claude.ai/artifact/UN1Ve9TNLRMVefdXVjJjDV — a Claude Docs doc, **private until Eric shares it
from the page's Share menu**. Sections: the migration that has to be pasted first and what is live
without it; counter sales out of the ticket lists with the per-tech before/after and the effect on his
proposed 60/100 floor; the review bonus as it now stands including the two new rules and why the queue
reads $0; flash sales with the **$129-is-already-the-sheet-price** finding and the same-day alternative;
the TV board and the "treat these as public" rule; and what is still open — the bonus is unapproved, the
grading prompt waits on **specific ticket numbers from Matt**, Duncan's October **$100**, and the
no-texting guideline.

10bb. **"Open the dash and verify it works and audit for ui/ux. You should do that every time."**
(Eric, 2026-11-03.) **Now CLAUDE.md rule 7**, replacing "deploy verification is via Eric" — he is the
last confirmation, not the first. **Claude in Chrome against production** is the path: his own Chrome
carries the Google session, and local dev has no auth bypass. Wait for the Vercel deploy or you are
auditing the previous build.
  • **The first audit paid for itself on the first screen.** Four defects, none of which a green build
    or a 200 from a route would ever have shown:
  • ⚠⚠ **`?action=tracking` COULD ONLY EVER ANSWER FOR THE RUNNING MONTH, and two screens with month
    pickers read it anyway.** My Performance set to October rendered **"YOUR STORE'S REVIEW BONUS ·
    2026-10" directly above NOVEMBER's review count** — heading from the picker, number from the
    route. The Reviews tab splits the same way (store cards from `tracking`, credit queue from its own
    picker). This is § 10au's defect a third time, on a screen that proposes money. `period` is now
    optional on tracking and defaults to today, so the TV is untouched; a closed month is read **as it
    stood at the end of it** (the per-listing "newest" snapshot is the last one inside the window).
  • ⚠ **The tier card was reading the wrong STORE.** `empStore` is the page header's store, so viewing
    Andrew McLelland (Bloomington) from the Fishers header showed **Fishers' tier above a banner
    quoting Bloomington's count** — one card, two stores, numbers visibly disagreeing (4 vs 7).
    `my_reviews` now returns the person's roster store and the card follows it.
  • **Two TV screens were sized by their CONTENT, not by the board.** `screenStyle` in `TVDashboard`
    is `position:absolute; inset:0` and **not a flex container**, so the `flex: 1` on `ScreenPromos`
    and `ScreenReviews` roots did nothing — Promotions rendered as two ~90px cards at the top of a
    1080p board with three quarters blank. ScreenDaily and ScreenRankings use `width/height: 100%`,
    which is why only those two ever filled. **ScreenReviews had the same bug and was hidden by having
    enough content**; a month with nobody named would have collapsed it. ⚠ My first fix
    (`gridTemplateRows`) was the wrong lever and the board said so — an explicit row cannot divide a
    height that is zero.
  • **The TV review tile named two different targets**: "2 of 15" over a bar scaled to 15, then "8
    more just to clear the floor". 15 was Eric's aim, 10 is where the money starts; the bar showed 13%
    when the store was 20% of the way to the thing that pays. First cut marked the floor inline
    ("2 of 15 · 10 pays") and flagged the aim as his call. **ANSWERED the same day: "its 10
    reviews"** — so there is now **ONE target on the board and it is the one that pays**. 15, the
    floor tick, the "· 10 pays" suffix and the two-branch sentence under the bar are all gone;
    `REV_TARGET = 10` matches `google-tracking`'s own `TIERS` floor, so the wall cannot disagree with
    what a store is paid. Amber is now `ceil(REV_TARGET * 0.7)` rather than a hardcoded 10, so moving
    the target moves the colour with it. Side effect worth having: dropping the label row returns the
    12px that had re-broken § 10as clipping.
    ⚠ **§ 10al's measured "10 pays, tell them 13" is therefore NOT what the board does** — Eric chose
    the simpler thing, which is defensible: 13 on the wall and 10 in the payout is the same
    two-numbers-one-tile problem that was just removed. The 45.8% month-to-month wobble at exactly 10
    is unchanged and still worth saying out loud to the stores in words.
  • **Panels clip at laptop height.** § 10as swept Daily Dash to zero overflow **at 1080**; at a
    1920×975 window both top panels clipped again (20px and 15px) — and **12px of that was the
    "10 pays" row I had added an hour earlier**, the § 10as lesson repeating inside one session. Label
    inlined, padding 2vh → 1.6vh, two margins 1.5vh → 1.1vh. Re-measured: **0 clipped elements across
    all four screens**, which one DOM pass covers because they are mounted together.
  • **Promotions invited an impossible action.** Both forms sat fully enabled under a banner saying
    the tables do not exist, so the obvious next move was to fill seven fields and press a button that
    cannot work. Inputs and buttons now disable and read "Needs the migration first". A loud error
    after the fact is not the same as not inviting the action.
  • Also fixed: the per-credit "why $0" repeated the banner's whole two-line sentence on every row
    (three copies on one card, figures pushed out of alignment) — short on the row, full in the banner.
  • **Confirmed working in production:** Promotions renders and degrades honestly; the review card's
    bar is 40% at 4 of 10; "split evenly" and the store-floor condition are both on screen; Andrew's
    October shows **$5.00 struck to $0.00 marked "split 2 ways"** and **$10.00 struck to $0.00**, the
    $15 the measurement predicted, held because Bloomington took 7; the "View as employee" picker is
    populated; "Where to ask for a review" lists all four page types including phone; the TV shows
    four dots and the fourth screen's badge reads PROMOTIONS; no console errors anywhere.

10bc. **A missed call at 1:52 AM was counted against Fishers — FIXED 2026-11-05** (payroll, Eric
signed off: *"Yes fix it"*). He opened the shop TV at 5:28 AM and asked why it already showed a missed
call when the store does not open until 9.
  • **The call is real** (`call_id 4938950927097856`, +1 317-753-9903) and it is the only Fishers call
    of the day, so the tile read 1 call / 0 answered / **0%** and told an empty store to pick up the
    phones.
  • ⚠⚠ **`call_records.date_started` HOLDS TWO DIFFERENT CLOCKS.** 39,132 rows carry an
    `availability` tag and store the **store's local clock** with a `+00` offset (the long-standing note
    in `lib/store-closures.js`). 1,194 rows carry a **blank** tag and store a **true UTC instant**.
    **Proved by causality, not by eye**: this row reads `06:52:40Z` with `created_at` `07:02:21Z` — read
    as local it would have been written five hours *before* the call happened. So it is UTC, and the call
    was at **01:52 ET**. Corroborated two more ways: 291 pairs of rows for the same store+number sit
    exactly 300 minutes apart, one of each shape; and shape A's `open` tags fall entirely in local hours
    9–18 while its `closed` tags fall at 0–8 and 19–23.
  • **The classification bug is separate from the clock and is the one that bit.** `isClosed()` excluded
    a missed call only when Dialpad tagged it `"closed"` or a `store_closures` row covered the day.
    **There was no business-hours rule anywhere in the repo**, so a *blank* tag — Dialpad never judged
    the call — fell through to "open".
  • **The blank tag identifies the clock EXACTLY** (0 tagged rows blank, 0 blank rows tagged, across all
    40,369), so the fix needs no fragile timestamp-precision heuristic: tagged → trust the tag and read
    the digits as local; blank → convert from UTC and judge against the store's hours.
  • **`STORE_HOURS` is read off Dialpad's own `open` tags**, not typed from memory — three months,
    14,000+ calls: **Fishers Mon–Fri 9–7, Sat 10–7, Sun 10–6; Bloomington and Indianapolis Mon–Sat
    10–7, Sun 11–5.** Matches Eric's "we don't open until 9".
  • **DELIBERATELY A FALLBACK ONLY, and that is what makes it safe on a payroll path.** Where Dialpad
    tagged the call its tag still wins, so not one of the 39,132 tagged rows changes classification and
    **no past month can be restated** — the same direction as the forward-only short-call rule.
    Verified by replaying every month of real data through old logic and new: **27 store-months examined,
    exactly 1 changed (2026-11 Fishers, 9 → 8 open-missed, 83.0% → 84.6%), and 0 bonus tiers move, so no
    dollars move.** Both figures sit under the 85% line.
  • **One definition, two consumers.** `answer-rate-bonus/route.js` and `stored/route.js` duplicated the
    `isClosed` logic, so fixing only the board would have put the wall and the bonus on different numbers
    — the failure this file keeps hitting (§ 10ao, § 10ar, § 10aw). Both now call
    `isOutsideRegularHours()`. `untagged_after_hours_missed` travels on the bonus response so a jump is
    visible rather than quietly shrinking a denominator.
  • **Also fixed, same root cause:** day buckets used the raw UTC date, which would file an untagged 7pm
    call under tomorrow (not yet observed — untagged department rows top out at 18:05 UTC); and the
    hourly / day-of-week charts used `new Date(x).getHours()`, which reads the **server's** zone and only
    ever worked because Vercel runs in UTC.
  • ⚠⚠ **THE UNTAGGED ROWS ARE THE LIVE TODAY-LEG, AND THAT IS WHY THIS MATTERS DAILY.** I first
    recorded these as a mysterious "second writer trending up" — wrong, and the code says so plainly.
    `mapLiveCall` in `lib/dialpad-stats.js` hardcodes `availability: ""` and writes
    `new Date(epochMs).toISOString()`, i.e. **true UTC**; its own comment says *"availability is left ""
    intraday — next morning's historical export re-upserts the same call_ids with Dialpad's
    authoritative categories + availability."* It exists because Dialpad's `is_today` exports stopped
    completing on 2026-06-09. So a blank tag does not mean a rogue writer, it means **"this is today's
    provisional row."**
    **The consequence is the whole point: every out-of-hours call was mis-counted ON THE DAY and only
    corrected the next morning** — which is exactly the window the shop TV is being watched in. That is
    why only 2 blank department rows exist in all of history (2026-06-28 and this one): the rest were
    overwritten before anyone looked. The fix and the overnight re-upsert agree (both land the call as
    after-hours), so nothing oscillates.
  • ⚠ **Related, NOT fixed, and it self-heals: the live leg writes durations in SECONDS**
    (`ringingMs / 1000`, `duration / 1000`) while the export path writes **MINUTES** — the suspicion
    already recorded in CLAUDE.md about `lib/dialpad-stats.js:221`, now confirmed against real rows
    (untagged ring values 3.9–22.2 vs tagged 0.1–0.6). So the sub-15-second short-call exclusion
    (`SHORT_CALL_MIN_MINUTES = 0.25`) **cannot fire on an intraday row**. It does not corrupt a payout,
    because the bonus is computed after the month closes and by then every row has been re-upserted in
    minutes — but any *intraday* display of the short-call count is wrong until morning.
  • **Considered and rejected as a stopgap:** a `store_closures` row for Fishers that day would have
    dropped the call, but it records "the store opened late", which is false. Papering a classification
    bug with a false fact is how data stops being trustworthy.
  • 50 unit cases (clock conversion both DST ways, the fallback refusing to touch tagged rows, every
    store/weekday boundary open-inclusive and close-exclusive, unknown store and missing date never
    guessed closed, the 3-argument `isOutsideHours` callers unchanged).

10bd. **We hold 1.95% of our own reviews, and that is why a named credit goes missing — DIAGNOSED
AND BUILT 2026-11-05, NOT RUNNABLE.** Eric forwarded Alec's My Reviews card: *"It doesnt show the named
review explicitly. Also it appears its missing 1 named review. Are we sure its thoroughly checking every
page?"* Then, after the measurement: *"There's no reason for us to manually find reviews for employees.
They need to be automatically synced. That's the whole premise."*
  • **Every page IS checked — all 12, nightly. The gap is reviews per page**, and it is not close:

    | page | held | page total | coverage |
    |---|---|---|---|
    | Bloomington main | 9 | 564 | **1.6%** |
    | Fishers main | 9 | 652 | 1.4% |
    | Indianapolis main | 6 | 893 | **0.7%** |
    | the nine department pages | — | — | **at or near 100%** |

    **53 items against 2,720 reviews, 1.95%.** The department pages look perfect only because a
    sample of five covers a page of three; it is the same API doing the same thing everywhere.
  • **The sample skews OLD, which is the part that matters for a monthly bonus.** The newest
    Bloomington main item we hold is dated **2026-10-04**, while the snapshot shows that page going
    560 → 563 → 564 over 3–5 Nov. Places sorts by relevance, and relevance means old
    high-engagement reviews — precisely not the population the tier and the credits are computed over.
  • **Alec was missing TWO, not one, both on the main page**: Anusha Jahin (*"Andrew and Alec were
    super helpful… water damaged ipad"*) and AB Kollman (*"Alec & Andrew made it very easy for me"*).
    Ellie Carter, Aviva Orenstein, Matthew Odle and dillon owens are not held either — six reviews
    visible on Eric's screen, zero in our data. Each names two people, so each is worth $5 + $5
    (main page = $10, split 2 ways § 10ay).
  • **THE FIX, BUILT: `?action=sync_owned`** (admin, `&dry_run=1`) + `lib/gbp-reviews.js`. Business
    Profile v4 `accounts.locations.reviews.list` returns **every** review with star, text, author and
    createTime, 50 a page, for locations the account owns — which is **the three main pages**, i.e.
    exactly the three Places cannot cover (§ 10ao's split cuts the right way again). Locations are
    matched to our rows **on `metadata.placeId`**, so no new column and no migration.
  • ⚠⚠ **THE DUPLICATE-ROW TRAP, and the reason the logic is a separate pure module.** Places keys a
    review `places/<place>/reviews/<id>`; v4 keys it `reviewId`. **Different encodings of the same
    review**, so a naive second source inserts a second row — and a second row is a second $10
    named credit. `reconcile()` matches on **author + exact timestamp**, and on **author + date** for
    hand-recorded rows whose time is a `T12:00:00Z` placeholder, then **adopts** the existing row
    (rewrites its key in place) instead of inserting. Without the manual clause, Matt typing in a
    review and the sync finding it a week later pays the same credit twice. **40 unit cases**,
    including a second run being a complete no-op and a refusal to fuzzily merge "Anusha Jahin" with
    "A. Jahin".
  • ⚠ **BLOCKED ON GOOGLE, NOT ON CODE, AND IT IS NOT A FIVE-MINUTE STEP.** Business Profile API
    access is an **application Google reviews by hand** (days to weeks); an unapproved project sits at
    **0 QPM** and the legacy API does not even appear in the Cloud console library until it is
    approved. It also needs **OAuth as the owner** — `GBP_CLIENT_ID` / `GBP_CLIENT_SECRET` /
    `GBP_REFRESH_TOKEN`, not the Places key. Missing any of the three → **503 naming them**.
  • ⚠ **NEVER RUN AGAINST THE REAL API.** The response shapes are written from Google's reference, so
    `dry_run=1` exists and **it is deliberately NOT in `vercel.json`**. Read the dry-run report before
    letting it write, and before scheduling it. A short sweep is reported against the location's own
    `totalReviewCount` because Google documents its own paging as inconsistent after page 1.
  • **Shipped alongside, and live:** the technician's card now **shows the review text** with the
    matched name bolded (the manager's queue has had it since it shipped; `my_reviews` fetched the
    text and dropped it before sending), and the coverage line is **computed per page** — "We can
    see 9 of your store's 564 main-page reviews (1.6%)…" — instead of one disclaimer that was
    near-meaningless on a main page and near-certain on a console page.
  • ⚠⚠ **A LIVE BUG ON THE PAYROLL PATH, found while reading the recorder.** `record_one_star` wrote
    *"Recorded from the Business Profile inbox by &lt;who&gt;"* into `text` — and `text` is the column
    `lib/review-credit.js` scans for roster aliases. **"eric" is a deliberate alias for Aerick Long**
    (customers write it constantly), so **every review Eric recorded by hand would have credited
    Aerick $10** for a review he was never named in. Confirmed against the resolver; **zero manual
    rows existed, so no money moved.** `text` now holds the customer's words only, and a manual row is
    identified by its `manual:` key, not by a sentence in the column the money is computed from.
  • **The recorder is generalised to any rating** (`record_review`, default 5★) with a box for the
    review text, because the gap it now closes is a missed 5★, not a 1★. It is an interim
    crutch, **not the answer** — Eric is explicit that the sync is the premise. Recording a review
    does **not** touch the store count (that is a snapshot subtraction), so it adds a credit without
    inflating the tier.

10be. **Review bonus on the Paycheck — SHIPPED 2026-11-05** (`b7e0da9`, payroll, Eric: *"Yes make
the payroll edit"*). The Grand Total was `base + advanced repairs + answer-rate + non-phone`; the review
bonus existed only in the My Reviews section further down the page. **It costs nothing today** — no
store has reached 10 — but the first month one does, the paycheck would have understated by $50–$100
plus named credits.
  • Both halves come off the **same `reviewBonus` object the card renders**, which is
    `google-tracking`'s own answer out of `lib/review-bonus.js`. No second computation, so the two
    places cannot disagree about pay — the bug this file has shipped three times (§ 10ao,
    § 10ar, § 10aw).
  • `tier_pays` is already post-1★-deduction and `my_amount` is already zero under the floor gate;
    the explicit eligibility check covers only the **tier**, which is a store number and so does not
    self-zero for a salaried person.
  • **An incomplete month pays what it can**: `gained` is a subtraction over the pages that have a
    baseline, so it is a **floor** — a missing page can only raise the count. The tier it already
    reaches can understate and cannot overstate.
  • **A $0 now says which $0** — salaried, or the count is not knowable, or "store took 7 of 10, so
    $15 of named credit is held". Held is not refused (§ 10ay).

10bf. **The review sync is probably NOT weeks away — PROBED 2026-11-05, waiting on one check by Eric.**
Eric: *"you're telling me right now, as the platform stands, you can't sync up to read reviews for all
locations or quantities for all locations?"* Fair challenge; I had said "blocked on a Google approval" without
checking the cheap route first.
  • **Quantities were never blocked.** Every page's total is synced nightly, all 12, and the tier is a
    subtraction between those totals — exact and automatic today.
  • **Only review CONTENT (who is named) is sampled**, and the number five is not the problem — RELEVANCE
    sorting is. A main page takes ~20 reviews a month; five NEWEST per nightly poll would cover that several
    times over. Fishers' newest held review is 2026-09-12 on a 652-review page, which is the stable-relevance
    sample re-reading the same five forever.
  • **`reviews_sort=newest` exists on Places API (Legacy)**, and the Cloud console shows Places API (Legacy)
    as **"API Enabled"** on "My First Project". `?action=probe_reviews` (admin, read-only, never echoes the
    key) still got **`REQUEST_DENIED`** — most likely the **key's own restriction list** (the "Maps Platform
    API Key" is restricted to 35 APIs, § 10af). **Eric to check: APIs & Services → Credentials → Maps
    Platform API Key → API restrictions → is "Places API" (legacy, not "(New)") ticked?** If that fixes it,
    the nightly sync switches to newest-first and `reconcile()` in `lib/gbp-reviews.js` already handles the
    Places-key vs GBP-key dedupe. The Business Profile route (`sync_owned`) stays as the 100% answer.
  • ⚠⚠ **"Your free trial is over… upgrade by November 25, 2026"** on the Cloud console. Without a billing
    upgrade the Places key stops and **all review tracking stops** — tier counts included. Independent of
    everything above, and a date.
  • Not changed by me: no Cloud setting was touched; that is an account change and Eric's call.

10bg. **October was missing from the Bonus Ledger because its tier snapshot was never run — FIXED the
listing 2026-11-05; the snapshot itself still needs Eric.** Eric: *"the bonus ledger is really hard to use. I dont
see october as an option on here."* The month chips were built from `employee_tier_history` alone, and that
table holds **March–September and no October rows** (verified). **Nothing runs the snapshot on a schedule** —
September's was run by hand on 2026-10-01 — so a forgotten month is the normal failure, and the ledger turned
it into an invisible one. "Everything outstanding" had the same filter, so **October's answer-rate bonuses were
missing from the owed list too**.
  • Now: every month from the first snapshot through today is listed; a closed month with no snapshot has an
    orange dot, a banner saying every total understates (multiplier counted ×1, no streak award, review bonus
    not credited), and `periods_missing_snapshot` / `tier_snapshot_missing` travel on the payload. **No dollar
    math changed** — only which months are listed and the warning.
  • **October snapshot RUN 2026-11-05 on Eric's "Yes fix october and do it monthly"**: 8 rows, 3 events.
    Alec Wilcher **Platinum 70** (up from Gold), Alyssa Gold 65, Aerick Gold 63, Luke Gold 59, Samuel **Gold 59**
    (up from Silver), Duncan Gold 58, Slade Silver 48, Andrew Silver 47. **Aerick Long completed a 6-month
    Gold run — $100 owed, unpaid.** October now totals **$2,475** on the ledger ($400 handed out + $2,075.24
    commission) against $1,968 before the snapshot — the multiplier difference the banner warned about.
  • **Monthly cron SHIPPED** (`00677f4`): `tier-history?action=snapshot_prior_month`, 12:15 UTC on the
    **2nd**, Bearer `CRON_SECRET`, and it **refuses (401) when the secret is unset** rather than following
    `checkSecret()`'s open-when-unset rule. First automatic run: **2 December 2026** for November.
  • ⚠ **Separate hole, not fixed: `tier-history` POST has no auth at all** — `snapshot`, `backfill`,
    `lock_period`, `mark_paid`, `dismiss` are all callable by anyone with the URL. October's snapshot was run
    through it. Worth gating to admin + cron.
  • **"No reviews are eligible for October"** (Eric, same message). `REVIEW_BONUS_FIRST_PERIOD = "2026-11"`
    in `lib/review-bonus.js` (`5b4d3d1`, payroll): any earlier month pays **no tier and no named credit**,
    in tracking, credits/my_reviews and the ledger alike, and an October credit reads "not eligible", not
    "held". It changed no figure — October was $0 already (7/7/7) — but that was the count, not a rule.
  • Also on that screen and stale: the **"Store review bonus — Not built"** card describes the old
    "$25 to the store with the most reviews" idea, which the 10/15/20 tier replaced (§ 10al). It sits beside the
    real "Google reviews" card and reads as if the review bonus does not exist. Left for Eric to confirm it is dead.

10bh. **The Bonus Ledger disagreed with the Paycheck — FIXED 2026-11-05** (`7c760c0`, payroll, Eric: *"Yes go
ahead"*). Eric put Duncan's two October screens side by side: **Paycheck $616.09, ledger $265.99.** The
Paycheck was right.
  • **Advanced repairs: the ledger kept the LAST spelling of a name instead of summing.** `advanced_repairs.repaired_by`
    is free text, and every 3% override line is written as the literal `"Duncan"` by `commissionFor`. October:
    Duncan **$7.45 of $257.55**, Alec **$7.00 of $34.61**, Luke **$5.60 of $36.84**. `advancedForMonth` now sums.
  • **The $100 non-phone bonus was hand-entered, and October's never was.** The ledger now reads it from
    `advanced-repair-traffic` — the same month entry the Paycheck reads — via `nonPhoneForMonth()`. A hand-recorded
    row still wins (it carries the payment state) and is flagged if it disagrees with the computed figure.
    September's recorded $200 matches. `NON_PHONE_BONUS_EMPLOYEE` now lives in `lib/commission-rules.js`; both
    screens import it.
  • After: **Duncan $616.09 on both screens.** October "to pay" reads **$2,484.19** = $2,475.24 − $400 marked paid
    since (Aerick's $100 streak, four $75 answer-rate bonuses) + $408.95 the ledger had been missing.
  • **212 `advanced_repairs.repaired_by` rows renamed to full roster names** ("Duncan" → Duncan Hitti ×114,
    "Alyssa" ×52, "Luke" ×27, "Samuel"/"Sam"/"Sam Tomey" ×17, "Alec", "Aerick"). Rollback:
    `rollback-advanced-repairs-names.json` in the session scratchpad. One blank `repaired_by` on a closed repair
    left alone — it pays nobody and needs a person to say who did it. Proved against the live route: **53 of 54
    person-months identical before and after**; the one that moved is real money —
  • ⚠ **Samuel Tomey, May 2026: his Paycheck was $10.37 short.** Ticket **15887130**, PS5 HDMI port, closed
    2026-05-06 at Indianapolis, $148.16 profit × 7%. Logged as "Sam Tomey", which the Paycheck's name match did
    not connect to "Samuel Tomey". Now credited. If May was paid from his screen, he is owed $10.37.
  • ~~"Repaired By" is still free text~~ **Roster dropdown SHIPPED 2026-11-06** (`4043dfd`, Eric: "Yes"). Both
    forms — the appointments page's Advanced Repairs panel and the main dashboard's Advanced Repair Log — now pick
    "Repaired By" from the active roster, and the log's form does the same for "Intake Employee"
    (`components/RosterSelect.js`). An off-roster value already on a row ("General Access", "Luke") shows as
    "<name> (as saved)" and stays selected, so editing an old repair never changes who it pays; if the roster fails
    to load the field falls back to free text and says so. Verified live: the new-repair form lists the 8 roster
    names; editing #16673836 shows "General Access (as saved)" for intake and Samuel Tomey selected; no console errors.
    Still free text upstream: the sync's auto-fill from `ticket_grades.employee_repaired`, which today writes full names.

10bi. **"The other phone rings late and declines itself" — MEASURED 2026-11-10, not what the board counts.**
Sam (Indy), relayed by Matt: misses come from picking up one phone while the other rings late and drops,
and only 1–2 of the 5 on the 11-06 board were real.
  • **The second-phone leg is real and is never counted.** The live feed keeps Dialpad's per-handset leg for
    the phone that did NOT answer (~470 per store since September). It starts at the **same second** as the
    answering leg on 439 of 472 Indy calls and within 5s on the rest — **0 start later than that, at any
    store**. It is a `user` row; the board and the bonus count `department` rows only (§ 10ae). It is what
    shows as "missed" in Dialpad's own app.
  • **The 11-06 five, one by one:** 10:38 both phones rang 29s, caller rang back 2 min later and was answered ·
    10:38:09 a second caller hung up before the phone rang (0s) · 11:45 both rang 5s, caller hung up, never
    rang back · 11:52 one tech on a call that began 9s earlier, the other phone rang 32s unanswered · 13:06
    both rang 34s, no callback. **3 real ring-outs, 2 debatable, 0 pick-up drops.**
  • **Indy's real gap is coverage.** Oct 8 – Nov 9: Indy **124 missed after ringing** vs Fishers 53 /
    Bloomington 53 on near-equal volume, and **99 rang ~30s on both phones** (37 / 35). Clustered at
    **10am 22, 1pm 25, 5–6pm 28** (Fishers 12 / 1 / 4) — opening, lunch, close. Week to week it swings
    45 → 10 → 31, which is who is on shift, not a fixed fault. Oct 2026 was Indy's worst month (76%).
  • **Drop signature** (answered under 15s, same number back within 3 min): Indy 10, Fishers 3, Bloomington 5
    in the same window — a small real excess, ~1 a week, and those calls count as answered, so they cost no
    answer rate. Worth a Dialpad ticket only if Matt can give the exact time of one.
  • ~~Zero-ring hang-ups count as missed~~ **FIXED 2026-11-10** (`05623fc`, payroll, Eric: *"i think thats
    fair"*). `isNeverRangHangup()` in `lib/store-closures.js`: tagged `abandoned` **and** no ringing time,
    from **2026-11-01** by the call's local day. Used by the bonus route and the TV route, so the wall and
    the pay agree; reported as `never_rang_excluded` / `<store>_never_rang`. Both halves are needed —
    `abandoned` alone also catches 12 callers since May who hung up WHILE it rang, and no-ringing alone
    catches 15 straight-to-voicemail calls in open hours; both stay counted. Replayed against production:
    **Aug–Oct identical, no tier moves.** November so far: **Fishers 85.2 → 89.7, Bloomington
    87.2 → 87.8, Indianapolis 73.7 → 76.7**. ⚠ The live today-leg never writes `abandoned`, so an intraday
    hang-up still shows as missed on the TV until next morning's export re-tags it.
  • **Misses that rang 3 seconds or less are excluded too — SHIPPED 2026-11-10** (payroll, Eric: *"Yes just 3
    seconds"*). Of 4,654 answered calls Aug 1 – Nov 9, **one** was picked up within 3s (3 within 4s, 137 within
    5s — which is why the line is 3, not 5); the fastest 5% take 5.4s. ~10 a month at every store, so not an
    Indy fault. `isShortRingMiss()` beside `isNeverRangHangup()`: ringing **above zero** and ≤ 0.05 min, from
    2026-11-01; reported as `short_ring_excluded` / `<store>_short_ring`. Ringing is stored at 0.01-minute
    (0.6s) resolution. Replayed: Aug–Oct identical; November so far **Fishers 89.7 → 90.4, which crosses into
    the $100 tier**, Bloomington 87.8 → 88.4, Indianapolis 76.7 → 77.7. My pre-build estimate said Fishers
    91.2 — it had counted one zero-ring straight-to-voicemail call, which correctly stays a miss.
  • **TV "Stores · This Month" now reads the bonus route's own count** (`f974550`, Eric: *"use the right bonus
    number"*). It summed `dailyCalls`, which still counts answered calls under 15s, so Fishers read 92% in the
    ranking beside a 90% bonus tile. Subtitle reads "Answer rate · bonus count"; falls back to the old sum,
    labelled plainly, if the bonus response is missing or for another month. **This Week stays on the raw
    sum** — the bonus is monthly, so there is no bonus number for a week. Also: **"Top tier locked in" →
    "On track for top tier — hold it to month end"**, and the reason showed up within two days: Fishers was
    90.4% on 11-10 and **87.4% ($75) on 11-12**. Verified on the live board: 125 of 143 = 87%, identical to
    the bonus route; Bloomington 155/177, Indy 152/191 likewise; no console errors.

10bj. **Morning Brief $2,390.96 vs RepairQ $2,035.81 for 2026-11-11 — DIAGNOSED + FIXED FORWARD 2026-11-12**
(`16900d6`, `602a126`; Eric: *"Go ahead"*). Gap $355.15, reconciled to the cent.
  • **$344.48 is two tablet repairs that had not closed**: #16727283 (Bloomington, Tab S9 FE, $212.44 GP, paid
    11/7, "called customer for pickup") and #16748963 (Fishers, iPad 11", $132.04, paid 11/10, "will pick up
    tomorrow"). Grouped by RepairQ's item type, every line type matched to the cent except **Repair - Tablet:
    ours $491.20, RepairQ $49.99** — exactly those two. Both were graded **before** their saved close time
    (#16727283 a day early; #16748963 at 4:54 AM before opening): the date was the promised pickup, not a close.
  • **$10.67 is cost**: $7.50 is RepairQ's "cost adjustments", which the ticket page never shows; $3.17 is
    inside ticket costs and cannot be placed without the per-ticket export.
  • **Two holes, both closed.** (1) In `extension/content.js` the `<time>`-element fallback ran right after
    the status check had discarded a date, putting one straight back — now only runs when the status is
    "closed" or unknown, and a future close date is dropped client-side. (2) `check_graded` reported every
    saved ticket as done, so a ticket graded while open was **never read again** after pickup.
  • **Server rule** `closeDateProblem()` in `tickets/route.js`: drop `date_closed` when the status is not
    "closed" or the date is later than now (Indiana wall clock, 15 min slack); logged and returned as
    `date_closed_dropped`. 8 unit cases. `check_graded` now counts a ticket as graded **only once it has a
    close date**, and a re-grade of a row saved with no close date refreshes its money columns (the
    profitability import only carries closed tickets, so nothing imported can be overwritten). 25 undated
    rows since August will be re-read by the next batch. Verified live: an undated ticket is no longer
    reported as graded, a dated one still is.
  • ⚠ **The extension half needs Eric to reload it in chrome://extensions** — pushing does not deploy it. The
    server rule works without it.
  • ⚠ **Not fixed: history.** 128 tickets since Aug ($11,546 GP; 108 in September) have a close date later than
    their first grade. Some are genuine (re-graded after closing), some are promised dates, and the row cannot
    tell which. **#16731679 is "closed" on 2026-11-13, tomorrow.** `tools/import-profitability.py` will NOT fix
    this — it writes money columns only, never `date_closed`. The fix is the extension's **Re-grade Ticket
    List** mode on those 128 numbers (list in the session scratchpad, `bad-close-dates.txt`): a re-grade
    re-reads the date under the new rules, and an open ticket comes back undated instead of on the wrong day.

10bk. **The Bonus Ledger never showed the review bonus for the running month — FIXED 2026-11-14**
(`3cf634f` payroll, `7715ce0` copy). Eric: *"I'm not seeing the reviews calculated on the bonus ledger."*
  • **Cause:** the review row needed a tier score for the month, which is only written on the 2nd of the
    next month, and it hid every $0 row. So November showed nothing while Bloomington sat at **15 ($75)** and
    Indianapolis at **11 ($50)**. Now shown whenever the bonus is in effect and the person worked the month
    (tier score **or** hours), at $0 too, with the count against the floor, the store tier, named credits,
    and named credits **held** until the store reaches 10. Store = max-hours store, as for the answer rate.
    No dollar math changed.
  • **November so far, verified live on all three screens:** Alec $90 / Andrew $90 (Bloomington $75 + $15
    named), Duncan $100 (Indy $50 + $50), Samuel $60, Luke $50, Aerick $0 and Alyssa $0 (Fishers at 8;
    Alyssa $20 held), Slade $0 salaried. Ledger card totals include it (Alec $165 handed out = $75 + $90).
    The Paycheck reads "$75.00 answer-rate bonus + $90.00 review bonus" for Alec; `my_reviews` named amounts
    match the ledger for all 7 technicians. No console errors.
  • **My Reviews banner corrected:** it still said "Nothing here has been added to a paycheck" although the
    Paycheck has included the review bonus since § 10be.
  • ⚠ **Known difference, not changed:** for a month with no tier snapshot yet, the ledger counts the tier
    multiplier as ×1 while the Paycheck applies the live tier (Alec Gold 1.25× = +$21.72). It converges when
    the 2 December snapshot runs.
  • **Review bonus is NOT multiplier-eligible** (Eric, 2026-11-14) — confirmed in code, not changed: the
    Paycheck adds it after the tier multiplier (which touches base commission only), the ledger lists it as a
    hand-out, and the snapshot's multiplier applies to `baseTotal` only.
  • **Paycheck review store now follows hours, like every other bonus** (`3bc7446`, Eric: *"place them the
    same as other bonuses"*): the answer-rate bonus's `assigned_store`, roster store only as a fallback.
    Verified live: Duncan's Paycheck **$341.16** ($64.81 base + $126.35 adv. + $50 answer rate + $100 review)
    equals his ledger card to the cent; Luke $50 review; Alyssa no review line (Fishers at 8).
  • Seen in passing: the "View as employee" picker lists "API, Assurant ServiceNetwork", "Cat Bartholomew"
    and three "Unknown (...)" entries alongside the roster.

10bl. **Server reads were being answered from the Next.js fetch cache — FIXED 2026-11-16** (`b8b09e8`).
Eric: RepairQ's Profitability by Item Type showed $8,351 of non-phone profit for Nov 1–15, the dashboard
$7,392. The table held **78 tickets / $8,408.28** (within $57 of RepairQ); the tab showed **69 / $7,391.92**
even after a reload. The route returned 78 for every window nobody had asked for (2, 3, 5, 7, 12 months)
and stale figures for exactly the two the app requests — **6 months 69, 14 months 61** (My Performance's
Advanced Repairs card). Next.js 14 caches GET fetches by URL and supabase-js reads are GETs. Every
server-side client now passes `cache: "no-store"` (`lib/no-store-fetch.js`). No query or calculation
changed. ⚠ **Which other screens were stale before the fix cannot be measured now** — the cache is
bypassed, not inspected — and 34 routes share `lib/supabase.js`, the pay screens among them. A screen
whose number moved after 2026-11-16 moved to the true value. Verified live: tab reads 78 / $8,408 /
$28,715 business profit, no console errors.
  • Remaining per-category gaps to RepairQ (consoles −$130.50, misc +$192.88) are attribution: we file the
    whole ticket under its device, RepairQ splits each line by item type.
  • **Separate: Nov 1–15 total profit is $28,715 here vs RepairQ $30,868 ($2,153 short)**, almost all phone
    repairs (RepairQ phone-repair sales $39,716 vs $32,457 held) — ungraded tickets. Batch the extension
    over Nov 1–15.

10bm. **11-16 meeting (Eric + Matt) — plan proposed, waiting on Eric's decisions. Promotions tab FIXED**
(`5f55b04`). The tab had shown "column appointments.appointment_date does not exist" since it shipped; the
sale read now counts bookings by `date_set` (the day booked). Verified live: Indy sale **4 booked during vs
1 before**.
  • ⚠ **The console sale sits on the wrong row.** Both sales are on PS5 HDMI **"2-3 business days"**
    ($159.99 → $129.99, row 570), but Matt sells it as **same day $129.99**, and the register rings it as
    **$199.99 → $129.99**. So the Price Book still shows same day at $199.99, the Morning Brief counts every
    promo job as a $70 discount "below average", and Bloomington's sale reads 0/0. Agreed in the meeting:
    run it **through end of year** (rows end 2026-11-30). Fishers is not in it.
  • **Agreed in the meeting, not built:** $40 off iPhone OLED screens (iPhone 12 and up) Black Friday
    through Sunday; a click/arrow on the TV to go to the next screen; **nightly cash + card close-out**
    (closer counts cash including coins in the RepairQ VCT, checks RepairQ's card total against Square
    "Items" filtered by device nickname — Square **locations are mislabelled**, **device nicknames are
    right**; the 2.8% surcharge is a service charge, not an item — writes it on the envelope and enters it
    on the dashboard, screenshots pasted; a mismatch flags Matt that night); **Matt's every-other-Monday
    pickup** reconciled against the RepairQ Cash Flow Summary for that store and period; **shrinkage and
    damage uploaded by store inventory managers** — Alyssa (Fishers), Luke (Indy, Duncan can view), Alec
    (Bloomington) — from Inventory Usage Summary (Damaged / Shrinkage tabs; the location filter defaults
    to "3 locations selected", so the reader must reject that), with their own trend view and an admin
    compliance view. Thresholds/consequences later. Square API to replace the screenshot if feasible.
  • **Review bonus in question again.** Matt has NOT told staff about the $50/$75/$100 tier and told Duncan
    the figure on screen was "the old bonus"; he wants named credits only, store floor of 10 as the gate.
    Eric worried the tier costs ~$6k/yr for an easy bar. November so far: Fishers 10, Bloomington 17,
    Indianapolis 12 — all three past 10 for the first time.
  • **Fishers "9 of 12 from the Price Book":** two are Alyssa's (manager, can book blank) on 11-10; the
    third is a March booking whose `date_set` was typed **3036-03-23** — corrected to 2026-03-23 on Eric's
    OK, the card now reads 9 of 11.
  • **Eric's answers, same day:** (1) **review bonus = Matt's version** — SHIPPED (`ce979fa`, `60fbdd9`,
    payroll): `STORE_TIER_PAYS = false` in `lib/review-bonus.js`, TIERS is now the floor only
    `[{at:10, pays:0}]`; named credits $10 / $20 / $5-$5 unchanged and still gated on the store reaching 10.
    Alec's November Paycheck review line went $90 → **$15**. ⚠ A 1★ now has no tier to halve, so it is
    flagged, not deducted — whether it should touch named credits is Eric's call. (2) **close-out tolerance
    $10** (cash and card). (3) Square API: "maybe, walk me through it". (4) console sale moved — **PS5 HDMI
    Same day $199.99 → $129.99, Bloomington + Indianapolis, 11-16 to 12-31**; the two 2-3 day rows ended.
    Fishers not added (not asked). (5) **Black Friday: $40 off 26 iPhone OLED rows (12 and up, incl. 16e,
    17e, Air), all three stores, 11-27 to 11-29 = 78 sale rows**, entered through the new several-devices
    form (`e08d191`). Same commit: Discounts card no longer counts a line rung at a live sale price (11-15:
    10 → 8 discounted, $371.34 → $231.34), and the TV has clickable dots, a Next button and arrow keys.
  • **2026-11-20 audit (Eric: PS5 bookings "very, very low"; reviews/ledger accuracy).** (a) **Sale
    measurement rebuilt** (`bf34ef7`): it counted only bookings on the one row on sale, and the 11-16 move
    to the same-day row restarted "before" inside the first sale. Now a campaign = touching sales on the
    same model + repair at a store; counts **register jobs** (any tier, walk-ins) + bookings on any tier.
    Indy: **10 PS5 HDMI jobs in 16 days vs 1 in the 16 before; bookings 13 vs 1**. Bloomington 5 vs 3,
    average collected **$145.99 vs $106.66**. (b) **Review spellings** (`ce84d70`, payroll): "Aeric"
    (Fishers 11-08) and "Dunkin" (Indy 11-19) paid nobody — now Aerick +$10, Duncan +$20; near-miss
    spellings show as "possibly X?" (hint only; fires once across all 79 reviews: "Allisa", March).
    November named credits **$210** = ledger total, person by person. (c) ⚠ **The credits queue's
    Confirm / Not them buttons are local only** — nothing is saved, and the ledger pays every proposed
    credit. (d) ⚠ **Nov 19 has 1 graded ticket**, so the Morning Brief's "$128 · 1 ticket" is a grading
    gap. (e) An Indy electronics review is about a hair-supply store (customer posted on the wrong
    business); it counts toward Indy's total. (f) Eric is weighing **$5 per review over 10, per
    employee** — at November's pace ~$580/month, about what the dropped tier would have cost. A cap at 20
    reviews per store is suggested; Eric still considering.
  • **Confirmation now required before a named credit pays — SHIPPED 2026-11-20** (`5329934`, payroll,
    Eric: "Yes, require confirmation before pay"). `review_credit_decisions` (one row per review + person:
    confirmed / rejected / acknowledged), `POST decide_credit` (admin/manager, upsert, `clear` undoes),
    `lib/review-decisions.js` as the one loader for the queue, My Reviews and the ledger. `held_for` is
    `"floor"` or `"confirmation"`; "not them" drops that person out of the split. ⚠ **Needs
    `sql/migration_review_credit_decisions.sql` pasted** — until then every credit waits and nothing named
    pays ($210 for November sits as "waiting for a manager to confirm"), and the Reviews tab says the
    migration is missing. Tested offline on live November data: no decisions → $0 paid / $210 waiting; all
    confirmed → $210 exactly as before; rejecting Alec on the 11-04 two-name review → Andrew $20, Alec $0.

10bn. **Nightly cash + card close-out — SHIPPED 2026-12-02** (`58b0508`, `15f0255`, `739d333`, `1525d16`).
`sql/migration_cash_controls.sql` **run by Eric 2026-12-02** (`cash_closeouts`, `cash_pickups`, private bucket
`cash-controls`, RLS on both + on `review_credit_decisions`, which had been created without it — verified the
public key is now refused: insert 42501). `/closeout` (any signed-in role, "🔒 Close out" on the store dashboard
header): store/date/closer, paste the RepairQ VCT Reconciliation Report and Square's Sales Summary, figures read
into editable boxes, live cash/card check (tolerance **$10**), envelope amount + "I wrote it on the envelope",
submit; over $10 → `flagged`, closer told to message Matt. **Cash & Controls** tab (admin/manager): flagged first
with "Mark reviewed" (note required), missing nights from 2026-12-02 (holidays + `store_closures` excluded), every
night with screenshots. Morning Brief card for flagged/missing in the last 7 days.
  • **First real test, 2026-12-02, recording the walkthrough** (Bloomington VCT of 11-15 + Square filtered to the
    terminal): reader got RepairQ cash $0, counted $0 (the $462 float taken off), card $1,005.10, and Square Items
    **$1,005.10 — an exact match**, 7 orders = 7 card transactions. The demo row and its screenshots were deleted.
  • **Square's real terminal nicknames:** "CPR Fishers Terminal", "CPR_Bloomington Terminal" (underscore), "CPR Indy
    Terminal". Filter by → **Device nickname**. ⚠ The filter chip reads **"1/3 device nicknames"** and never names
    the terminal, so a screenshot cannot prove which reader was picked — accepted with a "make sure it is X" reminder.
  • **Matt's pickup reconciliation** (`cash_pickups`) — table exists, screen NOT built yet. Then the inventory
    managers' shrinkage/damage uploads. Square API still "maybe" (Eric).
  • November tier snapshot ran on schedule 2026-12-02: Alyssa Gold 63, Alec Gold 56, Duncan Gold 55, the rest Silver.
  • **The envelope is the night's DROP, not the day's takings — FIXED 2026-12-03** (`59a2860`, `b13c1ff`). First real
    night, Indy 12-02 (Matt): drawer $240, began $230, no cash sales, **$100 dropped to bring the drawer toward float,
    $140 left**. The page assumed envelope = drawer − beginning balance ($10) and flagged a correct close; Fishers 11-15
    (Aerick, "$300 dropped") had the same shape. Now step 2 reads **drawer counted / beginning balance / cash sales /
    card**, step 5 asks for the **cash dropped** and shows **left in drawer for tomorrow**; a drop flags only if missing
    (0 is fine), negative or more than the drawer held. **New overnight check:** a night's beginning balance must equal
    what was left at the store's previous close (≤ 4 days back; pre-12-03 nights worked out from the report). Saved in
    `extracted.form` — no migration.
  • ⚠ **Indy's RepairQ rings Square card payments as "Other"** (12-02: Credit Card row $0, Other $1,356.04). The reader now
    uses Other when the Credit Card row is $0 and says so; the payment-type setup at Indy should be fixed in RepairQ.
  • **Each store now has its own Square login that only sees its location** (Matt, 12-03), so no Device-nickname filter is
    needed; the reader warns only on a multi-location report or another store's terminal/name. Both narrated videos were
    **re-recorded 2026-12-03** (`432fc83`) to the current steps: four boxes in step 2, store Square login with no filter,
    step 5 as the drop ($324 dropped, $226 left), and the new Cash & Controls tiles. Team 3:42 / 17 MB, manager 1:20 / 6 MB,
    same `_guide/` paths. The Claude Docs guides for Matt and the team still carry the old note and the 12-02 videos.
    Pipeline in the session scratchpad (`vid/render.py`, `scenes_*.json`); the demo row (Fishers 11-15) was deleted after
    capture. ⚠ PrintWindow capture needs Chrome visible and the right tab in front: pin it topmost, and the "Claude is
    debugging" infobar comes and goes, so detect it per frame (crop top 368 with it, 256 without).
  • **Matt's asks in his guide (suggestion + comment, 12-02):** a downloadable video (emailed 12-02 from Eric's personal
    Gmail) and a full procedure + video **staff can open without a Claude account** — **SHIPPED 2026-12-03 as
    `/closeout/guide`** (`96a9b7c`, `components/CloseOutGuide.js`): every signed-in role, linked from the close-out page,
    printable; steps, where each RepairQ number comes from, the envelope-as-drop with the Indy example, if it's red, the
    rules; managers also get the review video. Videos sit in the private `cash-controls` bucket under `_guide/` and are
    handed out as 6-hour signed links by `cash-closeout?action=guide` (401 without a session) — the repo is public, so
    never `public/`. Verified in Eric's Chrome: both videos load (231 s / 79 s, 1080p), download links carry
    `download=`, no console errors. **Keep the page in step with CloseOut.js** — it describes the rules in words.
  • 12-02: only Indy closed out; **Fishers and Bloomington are missing**.
  • **12-03, the first night all three stores closed out.** Fishers (Alyssa) ok: cash 285 − 210 = 75 = RepairQ, card
    $272.09 = Square, dropped $165, left $120 — but she pasted the **VCT counting screen** ("Daily cash Register
    Reconciliation"), not the report, so the RepairQ cash/card figures were typed and the screenshot cannot confirm them
    (it shows Net Collected $242.09, which does not equal 75 + 272.09). Bloomington (Alec) flagged: **cash $160.24 over**
    (began 231.22, drawer 456.46, RepairQ cash $65 — RepairQ's own report says over 160.24; Matt opened that morning),
    no Square (could not sign in; ⚠ the note contains a Square password in plain text). Indianapolis (Duncan) flagged:
    card −$20 (note: a Mon 11/30 Square charge Luke never put on a ticket, entered in RepairQ today) and **began at
    $160.03 vs $140 left at Matt's 12-02 close**; cash matched to the cent; Indy still rings Square as "Other".
    Nothing reviewed yet. Summary emailed to Matt 12-04 from Eric's Gmail (password left out).
  • **Wrong-screenshot warning SHIPPED 2026-12-04** (`b46bc4e`, Eric: "yes add the wrong-screenshot warning"). The
    reader now returns `is_reconciliation_report`; when false (or its notes say so) the page shows one red
    "Wrong screenshot" instruction instead of four "couldn't read" lines, and saving with it **flags the night**
    ("the RepairQ screenshot is the counting screen…"). Verified live with the real 12-03 screenshots: Alyssa's
    counting screen → red warning; Alec's report → no warning, four figures filled. No console errors.
  • Both Claude Docs guides updated 12-03 with the re-recorded videos, the overnight flag, the per-store Square
    login, the Indy "Other" note and a /closeout/guide pointer. The manager guide keeps the 12-02 walkthrough too,
    because Matt's comment is anchored to it; his pending suggestion (download, Indy "Other", staff page) is now done.

10bo. **Late clock-ins — SHIPPED 2026-12-03** (`f238b87`, `302c901`). Matt asked whether WhenIWork could
tell him about late clock-ins; Eric set the grace at **5 minutes** (late = more than 5:00 after the scheduled
start; exactly 5:00 is not). New **Attendance** tab (admin/manager, ⏰), a **Morning Brief card** (yesterday's
late / no-punch shifts plus anyone not clocked in yet today), route `app/api/dialpad/attendance`, rules in
`lib/attendance.js`, WhenIWork access in `lib/wheniwork.js`. **Read live from WhenIWork on every request —
nothing stored, no migration.** Not on the TV: a list of who was late is a personnel record. Not tied to pay.
  • ⚠⚠ **The timesheet is not the punch.** WhenIWork `/times` returns timesheets (which a manager edits and
    approves) AND a `punches` array (type 1 = in, 2 = out, `created_at` = when the phone/terminal punched).
    November: 129 of 139 timesheets match their punch to the second; **six were moved EARLIER by 15–39 minutes
    after the punch, all by Matt Slade** — e.g. Luke Stirling and Samuel Tomey both punched 10:38 on Nov 9 at
    Indy, timesheets read 10:00. Judged on the timesheet, those six were on time. **Lateness is judged on the
    punch; the changed timesheet is shown beside it with who changed it** — whether the edit was a fair
    correction is Matt's call. 8 timesheets were typed in by Matt with no punch at all ("Entered by manager",
    not judged). So my first answer to Matt (21 late) undercounted; the real November figure is **23 of 130
    punched shifts (18%)**.
  • **November by person** (late of punched): Luke 7 of 16 (3h 27m total, worst 69 min), Andrew 6 of 20,
    Duncan 4 of 19, Alyssa 3 of 19, Samuel 2 of 20, Aerick 1 of 16, Alec 0 of 20. **Matthew Slade is "not
    tracked"** — 21 shifts, never punches (salaried). "Not tracked" = no timesheet in the 60 days before the
    end of the range, worked out from the data rather than a hardcoded name.
  • Statuses: on time · late · no punch (past day) · not clocked in (today, more than 5 min past start) ·
    within 5 min · upcoming · entered by manager. The tab refreshes every 2 minutes when its range includes
    today. Under 10 minutes the late figure shows seconds ("5m 07s"), because "5 min" beside "more than 5
    minutes" read as a contradiction on Luke's Dec 1 10:05:07 punch.
  • WhenIWork's `end` parameter is **exclusive** (midnight); `/times` came back unpaginated for a 3-month
    range (442 records).
  • First live read, Dec 1–3: Luke late Dec 1 (5m 07s) and Dec 3 (30 min), **no punch at all on Dec 2**
    (Fishers 2–7 PM; confirmed in WhenIWork: no timesheet that day).
  • Verified in Eric's Chrome against production: November on screen matches the offline run exactly
    (138 judged / 23 late / 6 changed / 8 entered), Morning Brief card renders, no console errors, both
    themes. 14 unit cases in the session scratchpad (`attendance-test.mjs`).

10bp. **Matt's "Dashboard Changes" email (2026-12-05) — SHIPPED** (`2ebb83a`, `6ce860d` payroll, `6a4e796`,
`666e354`). Eric: *"I'll take your recommendations, let's build"* — which included sign-off on the payroll-import
edit and on making Attendance admin-only.
  • **Attendance is ADMIN ONLY now (Eric + Matt).** It was admin + manager, so Duncan, Alyssa, Luke and the stale
    Alex Ferguson login could read every colleague's punctuality. Route, tab button and Morning Brief card all gated;
    a manager's brief simply skips the card instead of reporting "WhenIWork attendance" as missing.
  • **Any day**: ◀ ▶ step the range by its own length (a month steps a month), Today / Yesterday / presets, custom
    from–to. **Employee picker** with Matt's sentence: *"Luke Stirling was late 7 times in 16 clock-ins (44%) · Nov 1 –
    Nov 30. 3h 27m late in total, worst 1h 9m. 3 timesheets typed in by a manager."* — verified live against the 12-03
    figures. The tiles follow the picker (first cut showed company totals beside one person's sentence — caught on the
    live screen).
  • **Review queue**: every `late`, `no_punch` and `entered` shift from **2026-12-01** (`REVIEW_FROM` in
    `lib/attendance.js`, so November's 23 do not land as a backlog) gets *Excused* / *Counts* + a required note, like a
    flagged close-out. The server **re-reads the shift from WhenIWork** before saving and snapshots what it said, so the
    record is not the browser's copy. Excused does not remove a shift from the late count; it is shown beside it.
    ⚠ **Needs `sql/migration_attendance_reviews.sql`** — until then the tab says so and the Review buttons stay off.
    Morning Brief adds "N waiting for review" (last 14 days, not before 12-01).
  • **Payroll import** (`extract-payroll`, payroll-sensitive, own commit): **admin only** (was open to anyone with the
    URL and spent on the Anthropic key), real HTTP errors instead of 200 + `success:false`, a failed `employee_shifts`
    read **stops** the import (it used to quietly put everyone on their roster store and that went to the P&L as the
    schedule split), `AI_MODEL` constant. The store split is byte-for-byte the same logic. **Applying** a payroll now
    also keeps each person's line (hours, Total Expense, how it was placed, the `employee_shifts` name it matched) in
    `payroll_lines`, replacing that P&L month's lines. ⚠ **Needs `sql/migration_payroll_lines.sql`**; until then the
    P&L still saves and the message says the lines were not kept.
  • **Labor tab** (💵, admin only; `lib/labor.js`, `app/api/dialpad/labor`). **The source is the payroll, not a wage**
    — Matt's "wage + ~$1/hr burden" is replaced by Total Expense, which already includes employer liability. Each
    person's period cost is spread over **their scheduled shifts in that pay period by hours — the same rule the import
    splits stores by**, so each pay period's store totals equal the P&L payroll line, and a "Pay periods against the
    P&L" table checks it on screen. Area manager ⅕ per store + ⅖ corporate, evenly per day; corporate is in no store.
    **After the last uploaded period** the cost is **estimated** from that period's cost per scheduled hour and
    labelled; a scheduled person who was not on that payroll (new hire) is **listed, not priced at $0**; days before
    any uploaded payroll show "—", never $0. Daily / weekly / monthly, per store, sort by date / labor / GP per labor $,
    with labor % of revenue, GP per $1 of labor, GP per hour, labor cost per hour, and a per-person cost-per-hour table.
    Revenue/GP = graded tickets by `date_closed`, deduped — **verified identical to Daily Profit to the cent for all
    three stores for November** (Fishers $21,491.14 / 239). ⚠ `ticket_grades.date_closed` is a **timestamp**; the read
    uses `< to+1`, because `<= to` drops the whole last day. 17 unit cases in the scratchpad (`labor-test.mjs`).
    November scheduled-hours GP per hour: **Fishers $55.39, Bloomington $51.04, Indianapolis $44.40** (hours include
    Matt's scheduled store hours).
  • ⚠ **Labor $ is empty until Eric (1) pastes `migration_payroll_lines.sql` and (2) applies a payroll.** Past
    applies kept only store totals, so March–October labor needs those PDFs **re-applied** to their P&L months (same
    figures, now with the per-person lines). November's payroll has not been uploaded at all (the P&L shows Nov 2026
    missing).
  • **2026-12-06: both migrations run, November payroll applied** (pay period Oct 26 – Nov 22, 8 people, $29,113.46;
    store totals Fishers $9,149.42 / Bloomington $8,169.15 / Indianapolis $9,559.09 + corporate $2,235.80 — the Labor tab's
    pay-period check reads "Matches P&L: Yes"). Pay period Oct 26 – Nov 22: GP per $1 of labor Fishers $1.97 · Bloomington
    $2.47 · Indianapolis $1.95; labor cost per scheduled hour $25.14 / $21.64 / $22.84. ⚠ The first attempt was **"Copy Last
    Month's Expenses"**, which carries payroll forward — November had briefly held October's payroll to the cent. **August's
    P&L payroll equals July's to the cent at all three stores**, the same artifact; re-apply August's PDF. Estimate banner now
    names the last payroll's end date and today's row reads "still open" (`38a65eb`).
  • **Copy Last Month's Expenses no longer carries payroll** (`f69550e`, payroll, Eric: *"yes make copy bring payroll over
    as $0"*). `payroll` and `corporate_overhead` come in as $0 — overhead is the payroll's corporate share (728.70 in
    four-paycheck months, 910.88 in five), so it goes with it. A payroll **already applied** to the target month is kept,
    not erased by a later copy. Verified on production against a throwaway month 2099-01 (copy → $0; fake payroll applied
    → survives a second copy; month cleared). ⚠ **Area manager expenses (Amex) still carry forward** — November's
    120 / 105 / 84.04 are September's hand-edited figures copied twice; not changed.
  • Calendar-month labor will **not** equal the P&L month: a pay period (~23rd–22nd) straddles two months. The pay
    period table is where the two reconcile; the screen says so.

10bq. **Full employee breakdown — SHIPPED 2026-12-07** (`ae5a260`, `a68a12a`, `ae28e74`, `de2910e`). Matt's "Roster
Breakdown" email; Eric: *"make sure this is jaw dropping ui/ux experience with animations, simple to use and accurate"*;
"Sales rating" = **accessory profit + sales numbers** (Eric). Main tab **Store Scorecard → Employee Breakdown**; a
**Full Breakdown** sub-tab (team board, worst warnings first) and a **"Full employee breakdown"** button on an expanded
employee row open a slide-over per person (← → between people, Esc closes). **Admin only** (route `employee-breakdown`
gates it; attendance has been admin-only since 12-05).
  • **Every figure reads the owning screen's rule, and was checked against it on production for all 8 people, Nov 2026:**
    profit credited = Sales & Repairs `gp` to the cent (and ticket counts); late clock-ins in 30 days = Attendance tab;
    named reviews = the credits queue; accessory profit = the scorecard's `accy_gp`. Scores and ranks are the scorecard's
    own (`/api/dialpad/scorecard` for the month and the two before), never re-scored.
  • Ratings: Sales (accessory profit, plus sales $ / units / margin from `sales_accessory`), Repairs, Tickets, Phone —
    rank among people with data that month, ties share, with a 3-month history. A **pattern** is written only when all
    three months sit in the same third, and it states the ranks ("Bottom third … 3 months running (#8, #7, #8 of 8)").
    Numbers: calls answered (named on the recording = audits), **GP per scheduled hour** (completed days only, vs team
    median), named reviews (month / 90 days / all time, 1★ and "not them" excluded), hours scheduled.
  • Warnings, sorted to the top: **tickets under 40 on notes** (60 days, Sale excluded), **late clock-ins** 30/60/90
    days (punch, not timesheet), **solo close with no cash close-out** (closer = last WhenIWork shift to end at that store
    that day; counted from 12-03; closures/holidays skipped). Calibrated so the board is not furniture: one late clock-in
    or under 15% weak notes is a grey note, not "needs a look". **First read: Andrew McLelland — 72 of 124 tickets under
    40 on notes (58%), 5 late in 30 days, and no close-out on his solo closes Dec 5 and Dec 6 at Bloomington.**
  • **AI overview** (button, `AI_MODEL`, from the page's own numbers, cached per person per day) — verified live on Andrew.
  • ⚠ **Length at company needs `sql/migration_roster_start_date.sql` pasted**; until then the panel says so. After it,
    an admin types each start date on the panel.
  • A month under 10 days old shows a notice and a one-click jump to the last full month — the warnings look back
    30–90 days and are reliable early; ranks are not.

10br. **Matt's "Dashboard bugfixes and adjustments" (2026-12-08) — SHIPPED** (`507855a`).
  • **"Tickets with no notes" is now present-or-absent, not the notes grade.** Matt: *"this flagging system should
    only flag in the absence of any post-repair notes ... Note grading should remain in the ticket auditing
    section."* His example, #16849861, has two notes in RepairQ — but its `raw_notes` is **"(not found on page)"**:
    the grader never captured the Notes section, so the AI scored an empty section 20. **75 of 1,083 tickets in the
    last 60 days are capture failures** (bursts mid-October and Nov 15–21), and they were **75 of the 214 "under 40"
    flags**. `noteState()` in the route reads the captured section: "[Name - date]" entries by a person = notes;
    RepairQ's "Add the first note to this ticket" or system-only entries (website lead, Assurant JIT claim) = none;
    "(not found on page)" = unread, **counted for nobody**, listed with a copy button for the extension's Re-grade
    Ticket List. 9 unit cases. Last 60 days with no notes at all: **Andrew 28 · Alec 12 · Samuel 7 · Duncan 1 (was
    20) · Aerick/Alyssa/Slade/Luke 1**. ⚠ The AI's `notes_outcome_documented` was not used: it marks "Repair complete
    no issues found, called alt # for pickup" as undocumented.
  • **Employee records + progressive discipline.** Position, hired-as, promoted-on, start date, gross pay (hourly or
    salary), per person in the slide-over and as a **Team records** table on the board; a discipline log (coaching →
    verbal → written → final) with a ladder lit to the highest step in 12 months, labelled work in progress.
    **New tables `employee_records` + `employee_discipline`, RLS on, no policies, admin route only — NOT roster
    columns, because `roster?action=list` returns every roster column to anyone.** Pay is blurred until clicked and
    never sent to the AI; neither is discipline. ⚠ **Needs `sql/migration_employee_records.sql` pasted** (replaces the
    never-run roster start-date migration — that is why Matt saw no start-date box); until then both sections say so.

10bs. **Matt's "Additional Dashboard Changes" (2026-12-09) — SHIPPED except grading + ADP average**
(`c51e08a`, `d679c1e`, `007cb4d`, `f57b4c8`, `e6da2f2`, + net-profit fallback). Eric: *"Go ahead, open the screenshots
and give recommendations"*, then *"Yes migration is ran, go"* (that was `migration_employee_records.sql`).
  • **Notes flag**: a capture holding only a system line and no note headers (the JIT claim text) means the
    notes TABLE was not read — now "unread", not "no notes". Five tickets ever: **15841843, 16725615 (Duncan),
    16179681 (Samuel), 16602214 (Luke), 16706488 (Slade)** — re-grade them with the extension's Re-grade Ticket
    List. Duncan's no-notes count is now 1 (#16766666 really is RepairQ's empty state).
  • **Price & Demand**: store chips on the tab itself.
  • **Close-out**: when the card total is off by what RepairQ shows as card refunds paid out, the closer is
    asked whether the refund was run on Square. Yes = pending, not flagged; No = flagged with the amount.
  • **Start dates from ADP's "Employee Years of Service"** (Eric, 12-09) written to `employee_records` for all 8
    on the roster (ADP spells Luke "Sterling"). ADP also lists as ACTIVE three people not on the roster:
    **Joseph Ciceu (2023-09-09), Jason Ferguson (2026-07-06), Jordan Ross (2026-02-09)** — the stale Alex
    Ferguson / Jordan Ross logins of § 10w are real ADP actives. Not acted on; Eric's call.
  • **Store Breakdown** — third view ("Stores") on Employee Breakdown → Full Breakdown, not a ScorecardTab edit.
    Built in the browser from the routes that own each figure (P&L `compute()` via new `lib/pnl.js`, Labor,
    answer-rate bonus, review tracking, close-outs), so it cannot disagree with them — checked on production
    for Dec 1–9: GP $7,580 / $4,219 / $5,031, hours 140 / 123 / 135, answer 81.2 / 88.7 / 76.7%, close-outs
    3 ok of 7 / 0 of 7 / 4 of 7, all equal to their routes. Net profit falls back to the latest P&L with revenue
    and names the month (Nov and Dec have none yet). Phone/email in new `store_info`.
  • **Duties, not roles**: `employee_records.duties` = Advanced Repair Manager / Inventory Manager, set on the
    Employment editor. `lib/duties-server.js` resolves the login through the roster. **Store Tasks** section on
    the store dashboard (shown to admins, managers and duty holders): the bi-weekly **damage & shrinkage report**
    (screenshot read by `extract-shrinkage`, which IMs/ARM can now call by duty), and **store expenses** with a
    receipt reader and a budget meter. Budget (`lib/store-ops.js`): last closed month's P&L net ≤ $500 → $100,
    to $3,500 → $200, to $4,999 → $250, $5,000+ → $300; exactly $500 counts low. Falls back up to three months
    when the last month has no revenue entered (today: October → Fishers $200, Bloomington $300, Indy $200).
    Over budget → waits for Area Manager or ARM (admin or ARM duty). Morning Brief card: new reports, overdue
    stores, expenses waiting. **Not an email** — the brief is the notice.
  • **Employee record**: last raise (date + amount, blurred with pay), health care, PTO, work email, home store,
    emergency contact, offer letter in private `employee-docs` bucket with AI-read responsibilities (prompt
    excludes pay terms). "Employment info ↓" button in the drawer header; duties + last raise in Team records.
    None of it goes to the AI overview.
  • **`sql/migration_store_ops.sql` RUN by Eric 2026-12-09 late evening** (second paste; the first never reached
    the database). Verified: `duties` column, `store_info`, `inventory_reports`, `store_expenses`, buckets
    `store-ops` + `employee-docs`. Duties set the same night by direct PATCH of `duties`/`home_store` only:
    Alyssa = IM Fishers, Luke = IM Indianapolis, Alec = IM Bloomington, Duncan = ARM (home store left blank, so
    the roster store). **Still to do: type the three store phones/emails** (Stores view → Edit contact).
  • **Grading prompt — SHIPPED 2026-12-09 on Eric's "yes"** (payroll-sensitive, own commit, forward-only).
    Matt's examples were found in the data rather than asked for: **#16271176** (pickup 30 after 2+ attempts,
    part sent back 8/29, free rework) and Luke's "called, left a VM, it's RFP" tickets, which scored **72** on
    pickup every time (16798322, 16739459, 16860764, 16738927…) because the old rubric wanted price, work done
    and pickup timing restated. New rubric: any ready-for-pickup notification (VM, email, RFP) or customer
    waiting = 100; 2+ attempts + a plan of action = 100; never deduct for not restating price/work or for no
    pickup timing; only a diagnostic that needed price approval with no price ever recorded loses up to 15.
    Free rework / warranty redo / no-charge → payment not applicable. The "Texted customer" example is gone.
    Tested old vs new on 11 tickets: 16271176 pickup 35 → 95 (overall 41 → 63), the VM tickets 72 → 100,
    no-contact controls stay 15–25. Existing grades change only when re-graded.
  • **Average pay — SHIPPED 2026-12-09** (Eric: "compute payroll based on what you have already"). From
    `payroll_lines` (pay periods ending in the last 92 days), per hour / per week / total, blurred with pay,
    on Employment and as a Team records column. It is Total Expense — wages + bonuses through payroll +
    employer taxes — and says so; not a wage rate. Today it covers ONE pay period (Oct 26 – Nov 22, the only
    one uploaded with per-person lines); re-applying Aug–Oct payroll PDFs would fill it to three. ADP's
    "Luke Sterling" mapped to Luke Stirling in `PAYROLL_SPELLINGS`. The payroll import is unchanged.
  • **Employees tab** now opens with **Employment info** for admins (Team records; a click lands on the
    person's Employment section). Matt had already typed Inventory Manager / Advanced Repair Manager into
    Position for Alyssa, Luke, Alec and Duncan.
  • **Store Tasks opened on "your login is not linked to a store" for an admin** (`68d8e11`) — an admin or
    manager has no home store, so it now starts on the store the page header shows, and the label reads
    "Admin" rather than "Manager". Found while filming. Tested on production end to end: a $24.18 expense logged
    within budget; a $189.99 one took Fishers to $214.17 of $200, was held "Waiting for approval", showed on the
    Morning Brief, and was approved with a note. Both test rows deleted (no receipts were attached).
  • **Walkthrough video for Matt** (~5.5 min, narrated, captured from production in dark mode; Luke's pay rate
    and an internal "updated by" line are blacked out; the example expenses are labelled as examples). Pipeline
    in the session scratchpad `vid3/` (`say.json`, `make_scenes.py`, `render.py`). Not filmed: an offer-letter
    upload or a damage & shrinkage upload — there was no real file to use; both are shown as the button and
    described.

10bt. **Matt's 12-10 "Dashboard Changes" — SHIPPED 2026-12-10** (`739ea2b`…`c4cdbb2` + polish).
  ⚠ **Needs `sql/migration_coaching_training.sql` pasted** — until then training levels, notes, documents,
  typed-in phones and expense categories say so; disciplinary marks, the directory (phones from WhenIWork)
  and lateness already work.
  • **Company Directory (WIP)** — store dashboard tab, every role (`api/dialpad/directory`): position,
    duties, training level, board-level capable, phone, work email, current + next shift (WhenIWork live,
    14 days). Named columns only — no pay, tenure, ranking. Internal-use warning. Phone = the typed one,
    else WhenIWork's (8 of 8 have one there, labelled "from WhenIWork"). The caller's own board-level
    start date shows on a "your training level" card (not on My Performance, which is payroll-sensitive).
  • **Store dashboard:** "Reviews & SEO" and "Analytics" taken off the nav (code kept). Store Tasks shows
    for everyone: **damage/shrinkage and logging expenses are manager role and up** (plus the ARM) — the
    Inventory Manager duty alone no longer opens them (extract-shrinkage too). ⚠ **Alec's login is
    `employee`** — he loses the report until his role is set to manager; note managers also read the Bonus
    Ledger. Everyone else sees budget / spent / left only; how the budget is set is shown to approvers only.
  • **Expenses:** six categories read off the receipt (editable). **Over budget = ask BEFORE buying**:
    it becomes a request (`kind='request'`), not counted as spent until approved, shown to the AM/ARM with
    the person's phone and work email ("message them first") and as a banner on every store-dashboard
    section; an approved request is "Mark bought" with the real cost + receipt.
  • **Coaching & Training** (main dashboard, replaces Coaching; admins + ARM duty, `api/dialpad/coaching`):
    Coaching = per-person hub — marks (same `employee_discipline` the Full Breakdown reads), notes
    (note / lateness / praise), lateness 90 days live (same rule as Attendance, verified Luke 20 late +
    1 no-punch, Dec 2), PDFs in `employee-docs`; old data-driven view underneath. Training = levels 1–5
    (`lib/training.js`), sign-off required to move (who + date), 3-month trainee lock from start date,
    board-level start required for L4+, board-capable checkbox, plan/notes. Removing a mark or document is
    admin-only. Notes + level appear in the Full Breakdown drawer.
  • **Employee Breakdown:** board sorted by overall score, highest top-left; **phone** on the record;
    **Device Technician** duty (no permissions); **est. yearly = avg payroll cost/hr × 36 × 52**, blurred
    with pay (Total Expense, so it includes employer taxes — labelled).

10bu. **Who sees what — LOCKED DOWN 2026-12-10** (`a6017ad`, `4aa2dd9`, `cf52193`; Eric: *"I dont want anyone
besides matt and I seeing the bonus ledger. Inventory managers/Duncan should have their own set of views"*, then
*"build that and lock down the routes"*). `migration_coaching_training.sql` run by Eric the same afternoon.
  • **Routes that answered anyone with the URL are closed** (`lib/route-gate.js`): sales GET signed in (My
    Performance reads its own paycheck), POST admin; scorecard GET signed in, **`?view=tv`** is the public slice
    the shop TV reads (name, store, accessory GP, repair/cleaning counts, ticket score); daily-profit and
    profitability admin; tier-history streaks signed in, queue/history/POST admin (POST was wide open); bonuses
    admin only. In-process calls (bonuses/tier-history → scorecard/sales) carry a per-process key. Verified:
    401 on all of them unauthenticated, TV rankings render signed out, Sales/Daily Profit/Bonus Ledger ($3,501,
    every programme computed) render for an admin.
  • **The browser attaches the session to every same-origin `/api/` fetch** (`AuthProvider` wraps `fetch`), so
    the ~40 plain `fetch("/api/...")` calls keep working. A NEW route can therefore require sign-in without
    touching its callers — but a page not under `AuthProvider` (the TV) sends nothing.
  • **Views.** Admin (Eric, Matt): everything. Manager (Inventory Managers): Call Performance, Phone Audit, Ticket
    Compliance, Price & Demand, Cash & Controls **own store**, store dashboard + Store Tasks **own store**. ARM
    (Duncan) adds Schedule, Non-Phone Repair Traffic, Coaching & Training and all three stores. Sales & Repairs,
    Daily Profit, Insights, Employees, Reviews, Promotions, Bonus Ledger and the **Morning Brief** are admin only
    — Duncan's expense/inventory notices now come from the store-dashboard banner and Store Tasks.
  • ⚠ **Still open:** a signed-in EMPLOYEE can read every person's sales/commission from the sales route (the
    screen shows only their own). Fix is per-person scoping in `sales/route.js` (payroll file). And **Alec's login
    is `employee`** — he gets the Inventory Manager view only once his role is set to manager.
  • **Managers always open the main dashboard** (`1898bea`): Duncan, Alyssa and Luke were "Store Only"
    (`dashboard_access` false) and so were redirected to /appointments — Matt reported "no one can access this
    aside from the appointment screen". `lib/auth.js` now gives every manager dashboard access; the Admin-tab
    switch governs employees only. The ✨ AI assistant is admin only (it reads everyone's pay and the P&L).
  • **Login role follows the duties** (`2a951fa`, Eric: *"the login role needs to be directly tied to the
    duties"*): saving Employment with Inventory Manager or ARM makes the dashboard login a Manager, neither makes
    it an Employee; Device Technician changes nothing; admins never touched. Shown on Employment as
    "Dashboard login". (The commit says Alec was brought in line — he had already been made a Manager on the
    Admin tab minutes earlier; nothing was changed by the script.)
  • `weekly-goal` HTTP-calls `/api/dialpad/scorecard` from the server (gotcha #1) and was already broken; now it
    would also be refused. Not changed.

10bv. **Cash pickups & bank deposits — SHIPPED 2026-12-14** (`0e345f8`…`8ac1df2`). Eric, after Matt's Dec 14
deposit email: *"show or get a picture of the deposit sheets ... and then the deposit slip from the bank. There should
also be a by-the-way check from Matt that each deposit matched"*, then *"a clear way for us to track this on the admin
side"* + video instructions. **No migration**: `cash_pickups` (already in `migration_cash_controls.sql`) holds one row per
STORE per pickup, the detail in `extracted` (envelopes, log photo paths, witness, slip read, flags, statement, review),
and `cash_closeouts.pickup_id` marks each close-out's envelope as picked up — so "still in the store" = close-outs with
a drop and no pickup.
  • **Matt, on his phone — `/closeout/pickup`** (`components/CashPickup.js`): store → 1 photo of the cash log (up to 4
    pages) → 2 the store's waiting envelopes pre-filled from the close-outs, ✓ or *Different* (counted / log amount /
    name on the log / note), *Envelope not listed* for one with no close-out, witness initials → 3 bank slip photo, read
    by `AI_MODEL` (amount, transaction #, branch, time — the prompt refuses account numbers) → 4 close-outs vs count vs
    slip, then Send. Photos are shrunk to 1600 px JPEG in the browser (Vercel refuses requests over 4.5 MB).
  • **Flags** (server, `judge()` in `app/api/dialpad/cash-pickups/route.js`): envelope with no close-out · counted ≠
    close-out or log · name on the log ≠ closer · count ≠ slip · no slip photo · no log photo · **no witness (flagged, not
    blocked — a solo pickup must still be recorded truthfully)** · a close-out drop left in the store · oldest envelope
    over **7 days** (`MAX_AGE_DAYS`).
  • **Eric — Cash & Controls › Pickups & deposits** (`components/CashPickupsReview.js`): still-in-store per store,
    pickups to review, deposits not ticked on the statement, total deposited; each pickup with every envelope against
    its close-out, log and count, the photos, and sign-offs: *It's on the statement* and *Mark reviewed* (note required
    when flagged), admin only. **Morning Brief card** for flagged pickups, overdue cash and unticked deposits.
    `/closeout/pickup/guide`: the procedure in words + the two videos.
  • **The real Dec 14 deposit is recorded** (entered by Eric's session from Matt's email photos, note says so):
    Indianapolis $2,220 / slip #00176 — 5 flags (Dec 5 log reads Alyssa, close-out says Samuel; Nov 27 $300 and Nov 29
    $430 predate close-outs; no witness; oldest 17 days). Fishers $985 / slip #00178 — 3 flags (Dec 2 $660 no close-out;
    no witness; oldest 12 days). Every Dec 2+ envelope matched its close-out to the dollar. **Bloomington: $1,125 in 6
    envelopes (Dec 3–12) still in the store.** Neither pickup ticked on the statement or reviewed — Eric's to do.
  • Videos: `cash-controls/_guide/pickup.mp4` (Matt, ~2.5 min) and `_guide/pickup-review.mp4` (Eric, ~1.2 min), from real
    captures of that entry; pipeline in the session scratchpad `vid4/`.

10bw. **Matt's 12-15 audit email + 12-22 "Dashboard Changes" — SHIPPED 2026-12-15 / 12-28.**
  • **Call audit warranty rule** (`03743c7`, `6d641dc`, payroll, Eric signed off both): "Lifetime Warranty
    Mentioned" became "Warranty Stated". Passes: lifetime on a standard repair; **90 days on batteries,
    soldering/HDMI port and water damage**; a sound caveat (device run over, customer's own part); lifetime
    promised on a 90-day repair (passes, noted). Fails: nothing said, a vague "we offer a warranty", or 90
    days on a lifetime repair. 83 calls Sep 15–Dec 15 had failed for stating 90 days (Samuel 47). Replayed
    Sep–Nov: **no tier moves, $0**. Forward only — December's already-graded calls were not re-graded.
    Tested on 23 live transcripts, nothing saved. Andrew on 12-27: "I'll say the word warranty a couple of
    times for the AI that's listening" — graded a fail, correctly.
  • **Knowledge Hub** (store dashboard, every role reads, admins edit; `app/api/dialpad/knowledge`,
    `components/KnowledgeHub.js`): typed policy and/or PDF; search needs every word in the title, category,
    text or the PDF's text (read once by AI_MODEL on upload; internal policy, not customer data). Private
    `knowledge` bucket. Matt's example: `Data_Transfer_Process_Phones.pdf` (email 12-22).
  • **Announcements log** — third Coaching & Training tab; admins paste what went out on Slack, ARM reads.
  • **`sql/migration_knowledge_hub.sql` RUN by Eric 2026-12-28** (verified: both tables + `knowledge` bucket).
    First policy added through the live UI: **Data Transfer Process: Phones Only** (Matt's PDF; 2,575 characters
    of its text read). Verified live: "data transfers" finds it by title, "saturday overnight" finds it by PDF text
    only, "console warranty" says nothing matches; PDF link serves the file; light + dark; no console errors.
    Announcements tab live and EMPTY on purpose — the log starts with Matt's own entries. Follow-ups shipped:
    highlight uses the same stemmed words as search (`3039032`), saved policy shows at once, list/policy wrap on
    a phone (`19af90b`, `a169763`). Mockup canvas of all six screens: https://claude.ai/artifact/EJtL6YfZggpMjnhnnZtV96
    (private to Eric).
  • **Cash & Controls › Pickups & deposits**: range (this month / 30 / 90 / 12 months), sort (newest,
    oldest, largest, smallest, store), and a month × store table with sortable columns. Verified live:
    December $1,684 / $2,885 / $2,560 = $7,129, 7 deposits.
  • **Employee Scorecard 3-month audit trend** (`components/AuditTrend.js`, display only): 3-month mean of
    the scorecard's monthly Audit score + arrow (this month vs the 3 months before; ±2 grey). Verified live
    against the route: Duncan 50/45/46 → 47 ▲, Alyssa 48/62/59 → 56 ▼, Aerick → 39 ▼.
  • Matt's church parking report (12-15): ~~$80/mo on the expense sheet~~ likely never paid; church claims
    $1,600; Matt's plan is $320 now, settle at $800, $120/mo from Jan 2027. Eric's call — not in the dashboard.

10bx. **Tech damages — BUILT 2026-12-30, tracking only** (`f0b6c52`, `ae73ea2`). Matt's "Tech Damage Policy" +
"Damages" (Knowledge Hub, effective 2027-01-01): under $150 keeps 100% of the Tech Bonus, $150–199.99 loses 33%,
$200–249.99 75%, $250+ 100%; raw part cost only; RMA, solder exception and ~$5 parts don't count; whoever caused it;
IM tracks monthly, shares by the 15th, 3-day written dispute, AM rules. Eric: *"build it, tracking only for January"*.
  • **Why not the ticket grader:** it only sees a damaged line on a ticket it grades, never with a cost — 7
    non-accessory parts since September vs hundreds of dollars a month in the P&L.
  • **RepairQ, mapped by hand:** Reports › Inventory Usage Detail, `filter[inventoryStatus]=99` (Damaged; Sold=1,
    Shrinkage=98, RMA Credit=96, Write Off=93), `filter[inventory_date_from/_to]` MM/DD/YYYY,
    `filter[location][]` (Bloomington 969, Fishers 910, Indianapolis 862). Each row → `/inventory/<catalogId>`
    (`filter[status]=99` lists that item's damaged units, newest first, **only for the store the session is set
    to**) → `/inventory/inspect/<unitId>`: `table.detail-view` (Cost, Location, Notes) and `#changelog` table, whose
    "Status from X to Damaged" row gives who, when and the ticket (`/ticket/<n>`). ⚠⚠ **RepairQ saves every filter
    in the session** — a stray value once 500'd the part pages and another left Eric's report on Damaged/Indy. The
    sweep sends the full filter set and restores defaults (report Sold, all stores, this month) in `finally`.
  • **December, measured:** Fishers $319.15 (6 lines, all 6 traced — Alyssa Xbox/PS5 HDMI $4.19/$1.84 solder,
    Alyssa iPad 10 digitizer $29.95, Luke iPhone 17 PM OLED $63.75, Duncan iPad Air 3 LCD $102.42 on Matthew's
    repair #16808411, Matthew Z Fold 8 outer OLED $117 on Aerick's #16842007), Bloomington $539.93, Indianapolis
    $24.35 = $883.43. "Marked by" ≠ "who caused it" twice in six — the IM decides those.
  • **Pieces:** `extension/damages.js` (Sweep, read-only, one store) + `extension/bridge.js` (hands a finished sweep
    to the dashboard page; no new secret) + popup button (extension **1.1.0 — Eric reloads it**);
    `app/api/dialpad/damages` (import idempotent on unit id, decide, add by hand, share, dispute, rule);
    `lib/tech-damages.js` (brackets, solder/small-part auto-sort, 27 unit cases); Store Tasks › Tech damages
    (`TechDamages.js`, IM own store / ARM / admin) and My Performance › My Damages (`MyDamages.js`). Untraced lines
    keep the report's cost with no name so every store reconciles to RepairQ. `PAY_EFFECT_FROM = null`.
  • **`sql/migration_tech_damages.sql` RUN by Eric 2026-12-30.** Fishers December imported through the live route
    (6 inserted; a re-import refreshed 6, inserted 0): solder ×2 set aside, Luke $63.75 + Alyssa $29.95 count, Duncan's
    and Matthew's parts wait for the IM. Nothing decided or shared — that's the IM's. The test found two sweep bugs, fixed
    in `e3c6d39`: a RepairQ request that never answered hung the sweep (now 20s timeout, part left untraced), and notes
    were cut short (full text is on the popover's `data-content`).
  • **All three stores swept for Nov + Dec 2026 and imported (Eric, 2026-12-30)**: 31 parts, every one traced, each
    store-month equal to RepairQ to the cent — Nov $642.84 (Fishers 11.92 / Bloomington 205.00 / Indy 425.92; P&L ~$637),
    Dec $883.43. The first pass trusted the marker where the note said otherwise (Indy iPad 10 power flex "damaged by
    Luke on install" had counted against Duncan) and pre-filled Matthew Slade, who marks parts for the stores and isn't
    on the tech bonus. Fixed in `cbb93f1`: a note naming someone else, or a non-eligible marker, leaves it to the IM with
    a suggestion (`noteNames()`; aliases under 4 letters and "Parent"/"Long" ignored). Re-applied to the 28 untouched
    rows: 8 suggestions changed, 1 decision undone. **December, if confirmed as suggested: Andrew $512.65 (100% step)** —
    $368.99 "Miscellaneous Accessory - Any" on #16759791, Pixel 9 Pro XL back $101.42 and flex $19.85 on #16826877, all
    marked by Matt; Aerick $117 (Z Fold, marked by Matt); everyone else under $150. Nothing decided or shared by me. Mockup: https://claude.ai/artifact/TXDsUe1ixyGH9ELnWM1t91 (private).
  • Open: the "Tech Bonus" the cut applies to is not yet defined in code (commission × tier? which bonuses?);
    needed before February.

### Priority 4 — New capabilities Matt requested
11. **Advanced Repair tab.** Per store + combined: monthly non-phone profit split by consoles / tablets / computers / misc (from `device_category`), total vs $15k, projected bonus, ticket counts, avg profit/ticket, turnaround time. Replaces Matt's manual "profitability by item type" screenshot. **Prereq: category diagnostic** — ~1,100 tickets show "unknown repair" in Insights; dump distinct `device_category` values + counts + summed profit per month; determine if unknowns are legacy or current grader failures; build explicit allowlist mapping raw values → 4 buckets with a visible "uncategorized" row (never silently drop). Watches → misc. Per-ticket bucket assignment, no line-item splitting.
12. **Console demand analytics.** Keyword/device extraction from call transcripts ("how many PS5 opportunity calls in Indy this month?") surfaced on the Advanced Repair tab → answers whether the constraint is call volume (marketing) vs conversion (pricing/turnaround/phone skills).
13. **Shrinkage & damage.** Screenshot upload of RepairQ inventory usage summary (monthly at reconciliation; same pattern as Amex import) → shrinkage + damages into P&L operating expenses → **shrinkage stat on TV dashboard**. Weekly (Monday) update cadence.
14. **P&L adjustments.** Move LCD credits to Other Income (with Fieldprint); add shrinkage/damage expense lines; keep misc in non-phone rollup; **grant Matt edit permission on controllable expenses** (he couldn't edit in the meeting).
15. **Dashboard declutter.** Remove Keyword Analysis (also code-audit #1: fake data); merge Missed Calls into Call Performance; drop Callback Tracking, Problem Calls, Voicemails tab (Slack zap covers voicemails). Keep Call Quality, Compliance, Insights device data, MyPerformance (don't touch). Fix Coaching tab showing Matt & Luke incorrectly. Add "busiest call days" simple stat.
16. **Morning briefing view** for Matt on login: yesterday's profit per store, answer rates, missed calls, appointments scheduled/converted, shrinkage MTD, coaching flags.
17. ~~**TV dashboard link** in main nav (top-right).~~ **SHIPPED 2026-11-01** — and on the appointments, My Performance and Price Book headers too, each pointed at the store in view (§ 10aq).

### Priority 5 — Local SEO / console reviews (no code)
18. Invisible on "video game console repair Fishers" map pack; competitor with 800+ reviews owns it. Drive ~10 console-specific Google reviews per store (employees, family, customers); post console-repair photos to GBP. Photo reviews already pay $5/employee.

### Carryover technical items
19. Confirm Profitability deploy (June dropdown fix + per-store Clear button + `clear` POST action; push component + route together).
20. Confirm DialpadDashboard deploy (Calls Audited headline was pinned at 1000; now derives from `consolidatedStores` → all-time ~3,643). Decide: keep all-time or add true 30-day server count.
21. Confirm extension file-swap fix landed → clean end-to-end batch with keep-alive surviving inactivity lock.
22. Deploy `lib/supabase.js` paginated `getEmployeeStatsFromAudits` (delivered, not confirmed deployed).
23. **Cron dispatcher:** `cron-route.js` with `AbortSignal.timeout(2000)` + `Promise.allSettled` shipped — deploy + test, then switch cron-job.org's three store crons (which time out at 30s) to single dispatcher URL.
24. **"CPR Bloomington 2" Dialpad dept ID** still needs adding to `lib/constants.js` `dialpadIds`.
25. **Freshness/sanity monitor** — latest row per table per store + alert if >24h stale. Would have caught the entire June saga in a day.
26. Code-audit findings: #1 keyword tab fake data, #3 prop mismatch, #4 duplicate tabs, #5 dead `OverviewTab` (delete). DataProvider context refactor deferred (high regression risk).
27. Light mode Phase 2: ThemeProvider built, appointments page converted; main dashboard components still need CSS-variable conversion.
28. `delete_by_employee` in audit route (may not be deployed); `migration_cleaning_sales.sql` pending + verify cleaning sales route ("Invalid action" seen).
29. Extension: auto-grade-on-view mode; optional grade-prompt trimming for monster tickets (only if timer shows many 40s+ grades).
30. QuickBooks integration — Eric interested, not priority.
31. Qualitative call scores (tone/clarity/empathy) stay **calibration-only** until explicitly approved.

---

## 6. Agreed build order (from 8/17 plan)
1. Streak fix + pay $100s; Daily Profit one-day reconciliation; sync-closed-tickets.
2. Test-call detection + store-level opp/existing split; June backfill.
3. Advanced Repair tab + console keyword analytics; shrinkage upload + TV stat + P&L lines + Matt's permissions.
4. After one clean answer-rate month: re-tier (confirmed table) + Duncan formula.
5. Ongoing: declutter + morning briefing; console review campaign starts now.

---

## 7. Key facts from the 8/17 meeting (raw reference)
- Fishers Saturday 8/15: ~$1,000–1,100 closed; only possible because Matt was there for computer repairs while Aaron (wrist) did phones/console. Zero missed calls that day.
- Fishers 88% answer rate ≈ 36 missed of ~300 calls/month; 5 points ≈ 15 calls.
- Bloomington ~79–81% answer rate, 19 appointments/month (~1/day) — needs to tick up with students back and Andrew on staff.
- Consoles pitched at 3–5 day turnaround, lifetime warranty; undercutting some competitors ($130 vs $150); PS5/PS4 cleans growing.
- Insurance claim payouts now ~$90–100 avg (flips/folds $140–150), up from ~$50.
- Ticket profit discrepancies observed: $113 vs $21; discount of $65 changing synced price to $199; Luke's hourly rate in RepairQ not saving.
- Coaching example for Alec: ticket missing final-call note and "ready for pickup."
- Matt: "Coaching tab is hard to parse." Wants concise, presented differently — not more data.
- Indy shrinkage $125 parts (40–50 are $2–5 adhesives never attached to tickets — legacy cleanup).
- Bloomington franchise renewal call was 8/17 at 3pm; Matt to help with compliance photos.

---

## 8. Recent changes log
- **2026-12-30** — **Tech damages tracking** (§ 10bx): the Chrome extension sweeps RepairQ's Damaged report per store
  and traces each part to who marked it, the ticket and its exact cost; inventory managers review and share on Store
  Tasks, technicians see and dispute on My Performance. Tracking only. One migration + an extension reload for Eric.
- **2026-12-28** — **Matt's 12-22 list + the warranty grader** (§ 10bw): the call audit now passes the warranty
  that actually applies (90 days on batteries, HDMI/soldering, water damage) — 83 calls had been failed for it,
  no tier moved. Knowledge Hub and an announcements log (one migration for Eric), deposit sorting, and a
  3-month audit trend arrow on the Employee Scorecard. All verified on production.
- **2026-12-14** — **Cash pickups & deposits** (§ 10bv): Matt records each store's pickup on his phone (log photo,
  envelopes checked against the close-outs, witness, bank slip read off its photo); Eric reviews under Cash & Controls,
  ticks the bank statement and marks reviewed. The real Dec 14 deposit is the first record. Two narrated videos.
- **2026-12-10 (later)** — **Locked down** (§ 10bu): Bonus Ledger admin only; five routes that served pay and
  profit to anyone with the URL now need a login; Inventory Managers and the ARM get their own views.
- **2026-12-10** — **Matt's 12-10 list** (§ 10bt): Company Directory, Coaching & Training (levels with
  sign-offs), manager-only damage/shrinkage + expenses with categories and ask-before-buying, board
  best-to-worst, phone, Device Technician, yearly estimate. One migration for Eric.
- **2026-12-09** — **Matt's 12-09 changes** (§ 10bs): Store Breakdown (every figure read from the route that
  owns it, verified equal on production), Inventory Manager / ARM duties with a Store Tasks page, a monthly
  store expense budget from the P&L, an expanded employee record with offer letters, the Square refund question
  on the close-out, store chips on Price & Demand, and the notes flag no longer counting an unread table as "no
  notes". ADP hire dates loaded as start dates. One migration for Eric; grading changes wait on his sign-off.
- **2026-12-07 (later)** — **CPR corporate data-compliance notice** (Joshua Baham, Assurant, 12-07): the Operations
  Manual will say customer and confidential data may not be forwarded, exported or entered into any system or tool outside
  Assurant-approved systems (RepairQ, Creatio, Microsoft 365), **including AI tools**; CPR business must use the
  CPR-issued email. Measured what that touches here: `ticket_grades` 6,998 rows with customer name / 6,067 with phone,
  `appointments` 1,419 with name + phone, `audit_results` 12,058 with name, phone and transcript excerpt,
  `call_records` 46,599 caller numbers; the ticket grader sends name, phones and notes to the AI
  (`tickets/route.js:754-773`) and call audits send Dialpad transcripts. **Eric: no changes for now — view only.**
  Consequence already applied: videos/summaries for Matt are no longer sent from Eric's personal Gmail; Eric sends them
  from his CPR email. Walkthrough video of the Dec 5–7 updates made for Matt (customer name on a review quote masked).
- **2026-12-07** — **Full employee breakdown** (§ 10bq): Store Scorecard is now Employee Breakdown, with a team board
  and a per-person slide-over — four ranked ratings with 3-month history, GP per hour, calls, named reviews, attendance
  30/60/90, and warnings for weak ticket notes, late clock-ins and solo closes with no cash close-out. Every number was
  reconciled to the screen that owns it for all eight people. Also: Copy Last Month's Expenses no longer carries payroll.
- **2026-12-05** — **Matt's "Dashboard Changes" built** (§ 10bp): Attendance went admin-only with any-day navigation,
  a person picker with a "late x times in y" sentence, and a review on every late / missed / typed-in clock-in. The
  payroll import was locked down (it had been open to anyone, answered failures with 200, and silently fell back to
  roster stores when the schedule read failed) and now keeps each person's line, which is what the new **Labor** tab
  is built from — real payroll cost per store per day against revenue and gross profit, reconciled to the P&L by pay
  period. Two migrations for Eric to paste; Labor $ fills in once a payroll is applied after that.
- **2026-12-03** — **Attendance tab** (§ 10bo): late clock-ins from WhenIWork, 5-minute grace, judged on the
  raw punch rather than the timesheet. The distinction mattered on day one — six November timesheets had been
  moved earlier after the employee punched, so a timesheet-only read called 15–39-minute-late arrivals on time.
- **2026-11-03 (later)** — **Eric asked whether the sale exclusion costs him money; it does not,
  and the check is mechanical** (§ 10av): the two changed actions have exactly two consumers, both
  display components, and **no dollar total is computed from either list** — GP appears only per
  row, never summed, and the GP people see as theirs comes from `sales/route.js`. Mocked up all
  three screens he asked for (§ 10ax). **Laying out the flash sale killed its own premise: $129
  is already the sheet price for a 3–5 day PS5 HDMI** — on a console row the tier is turnaround,
  not part grade, and Indy's $135.45 October average already sits between that and the $159.99
  2–3 day tier. The sale with something to prove is on **same day**, $199.99 → $169.99. Also
  nearly reported a false gap: PS5 looked absent from the sheet because it is spelled "Play
  Station 5 (all models)". And the answer to "how often does it update": **once a night at 6:50am
  ET** for the exact review total, best-effort and possibly never for who was named, because
  Google only hands back a sample.
- **2026-11-03** — **Three things off the 11-02 meeting, and Eric's own question was the useful
  part of it.** He approved excluding counter sales but asked first whether they are all zero and
  whether removing them would push everybody to Platinum (§ 10av). **No to both, and the second
  "no" is structural**: the scorecard reads `ticket_grades` once and that query has always excluded
  Sale, so no tier has ever counted one. What the exclusion fixes is a technician's own ticket list
  showing them a set **8–12 points harsher than the score they are graded on** — Luke 67.2 vs 79.1,
  Alec 63.7 vs 72.8 — and it was the only thing producing zeros, so it would have swallowed the
  "find your zeros" exercise and misfired Matt's 60/100 floor.
  **My Reviews was rebuilt** (§ 10aw) after the real cause turned out not to be the missing data
  Eric saw but a **dead rule**: it was computing $5-per-review-above-10 plus **$5 per photo**, which
  the agreed bonus does not pay at all. The named-credit rule now lives in one function shared with
  the manager's queue — proven identical against live data, 44 rows, 0 differences, $150 either way
  — and a technician can read their own credits through a new name-scoped action without being a
  manager. It still pays nobody and says so on the card. **Two rules stated in the meeting are
  deliberately NOT implemented** and sit as one-line constants: the $5/$5 split on a two-name
  review, and whether a named credit survives the store missing 10.
  **And the flash sale got measured before it got built** (§ 10ax): **Indianapolis already rings
  the most HDMI work in the company at the lowest price collected** — 80 lines at $123.63 against
  Fishers' 66 at $144.74, volume flat, October already averaging $135.45. The store said to be
  losing console work is the one winning most of it, cheapest. The mechanism is still worth having;
  this particular sale needs a second look.
- **2026-11-05 (later)** — **Alec could see "$10, held" and no way to tell which review, so the card
  now shows the review** — and chasing his "missing one" found it is **two**, both on the main page,
  and that **we hold 1.95% of our own reviews** (§ 10bd). Every page is synced nightly; Places just
  returns ~5 reviews per page however large it is, and it sorts by relevance, so the sample skews old
  — the newest Bloomington main review we hold is 4 October while the page has taken four since.
  Eric's answer was the right one: *"There's no reason for us to manually find reviews for employees.
  They need to be automatically synced."* So the Business Profile sync is **built** — every review,
  50 a page, for the three pages he owns, which are exactly the three Places cannot cover — and
  **blocked on Google**, whose API access is an application reviewed by hand over days to weeks. It has
  never run against the real API, so it has a dry run and is deliberately off the cron.
  The part worth keeping is the reconciliation: the two APIs key the same review differently, so a
  second source would insert a duplicate, and **a duplicate row is a second $10 credit**. 40 unit cases.
  **And reading the recorder turned up a live payroll bug**: it wrote "Recorded… by Eric Farr" into
  the `text` column, which is the column the credit resolver scans — and **"eric" is an alias for
  Aerick Long**, so every hand-recorded review would have paid Aerick $10. No manual rows existed, so
  nothing moved. Also shipped: the **review bonus is now in the Paycheck Grand Total** (§ 10be),
  which changes no number today and would have understated by $50–$100 the first month a store
  clears 10.
- **2026-11-05** — **Eric opened the shop TV at 5:28 AM and asked why Fishers already had a missed
  call when they open at 9** (§ 10bc). It was real, and it came in at **01:52**. Two findings under it:
  `call_records.date_started` holds **two different clocks** — tagged rows store the store's local time,
  blank-tagged rows store true UTC, proved by a row whose `created_at` precedes its own `date_started`
  when read as local — and, separately, **there was no business-hours rule in the repo at all**, so a
  blank `availability` ("Dialpad never judged this call") fell through to "open". Fixed as a
  **fallback only**: Dialpad's tag still wins wherever it exists, so no tagged row changes and no past
  month is restated. Replayed every month old-vs-new: **27 store-months, 1 changed, 0 tiers, no dollars.**
  The blank tag turns out to identify the clock exactly across all 40,369 rows, so the fix needed no
  precision-sniffing heuristic. And the "second writer" turned out to be the **live today-leg** added
  when Dialpad's same-day exports broke in June: a blank tag means "today's provisional row", which is
  why out-of-hours calls were wrong **on the day** and quietly corrected themselves by morning — the one
  window the shop TV is actually watched in.
- **2026-11-03 (last)** — **Migration run, and the board got one target instead of two.** Eric pasted
  `migration_promotions.sql`, so flash sales and the store-messages board stopped degrading and went
  live (verified through both routes). And on the open question the audit had flagged — 15 on the wall
  against 10 in the payout — his answer was **"its 10 reviews"**, which deletes the second number
  rather than reconciling it: no floor tick, no "· 10 pays" suffix, no two-branch sentence, and
  `REV_TARGET` now equals the route's own tier floor so the two cannot drift. § 10al's "tell them 13"
  loses to that, and reasonably — it would have reintroduced exactly the two-numbers-one-tile defect
  that was just fixed.
- **2026-11-03 (later still)** — **Eric made UI verification a standing rule, and the first pass
  found four defects** (§ 10bb). The worst was a month: `?action=tracking` can only answer for the
  running month, and My Performance put **November's review count under a 2026-10 heading** on the
  bonus card — the § 10au defect a third time, this time where it proposes money. The same card was
  also reading the page header's store rather than the viewed person's, so a Bloomington technician
  showed Fishers' tier above a banner quoting Bloomington's count, with the two numbers visibly
  disagreeing on screen. On the TV, **two screens were sized by their content** because `screenStyle`
  is not a flex container and their `flex: 1` did nothing — Promotions was two 90px cards on a 1080p
  wall, and ScreenReviews has had the same bug all along, hidden by having enough rows to fill. And
  the Daily Dash clipped again at laptop height, **12px of it the label I had added an hour before**.
  None of this was reachable from a build log or a route check.
- **2026-11-03 (later)** — **Eric settled the two named-credit rules, and the answer moved real money
  to zero.** Splits 5/5, and nothing pays if the store misses 10 (§ 10ay) — which, since no store has
  reached 10 in any month we have snapshots for, takes the whole credit queue from **$170 to $0.00**.
  That is the rule working, and it makes the floor the entire programme's switch: at nine reviews a month
  costs nothing, tier or named. Most of the work was making **held read as held rather than refused** —
  the queue filtered on "pays something", so under the gate it would have shown an empty list every
  month, the truncated-list defect for a third time. Also: the 5/5 split bites exactly once today, on the
  October Bloomington review naming Andrew **and** Alec, so Andrew's October is $15, not the $20 in
  yesterday's mock.
  Then **flash sales, store messages and a fourth TV screen** (§ 10az), both of which wait on one pasted
  migration. The sale price becomes the booking panel's **reference** price rather than a discount off
  one, so an agent quoting what management told them to quote is not recorded as discounting; its ledger
  line is filed as `sale_price`, not `set_price`, because two existing readers treat a set_price event as
  a permanent change. **A defect caught before pushing, and the most generally useful thing here:** the
  first cut threw on the new sales read, which would have 500'd `/prices` for every agent in the gap
  between the deploy and Eric's paste. `isMissingTable()` now makes a missing table degrade while every
  other error stays loud — and since every migration in this repo is applied by hand, that gap is
  permanent and any new table read from a working screen needs the same treatment.
  Finally, the instruction document for Matt covering all four (§ 10ba).
- **2026-11-02 (later)** — **Eric: "go ahead" on the payable half** (§ 10au). `?action=credits`
  had the identical all-time gap, so the "Credits to confirm" queue spanned **eleven months in one
  list with a dollar amount on every row**. Scoped to the posted month, in its own commit. **The
  flat list was $150 / 13 credits; October is $30** — the queue had been showing five times the
  month anyone would settle. The guard against the obvious regression is a month index: every month
  holding a credit is listed with what it is worth, so scoping cannot hide an unsettled October
  behind an empty November, and the running month is always offered even when empty. Reconciled
  before and after — months + undated = the old total exactly, nothing lost. Still pays nobody.
- **2026-11-02** — **Eric asked whether the TV review board resets monthly. Half of it did**
  (§ 10au): "Reviews this month" is a real subtraction, but the two name leaderboards beside it
  were lifetime tallies — the route took a `period` parameter, echoed it back and filtered on
  nothing. On the wall that meant **Samuel Tomey ranked second company-wide on work from June**
  while October's actual named reviews were all Bloomington, so the Fishers board named nobody who
  had earned anything that month. The month leads now, all-time still travels as a fall-back for an
  empty first week, and every panel states which window it drew. **Flagged and deliberately not
  fixed: `?action=credits` — the path that proposes the money — has the identical gap**, so
  the "Credits to confirm" queue spans 2025 to October in one list and the $120 in § 10al is a
  lifetime figure. That one touches bonus dollars, so it waits on Eric.
- **2026-11-01 (later still)** — **Eric: corporate guidelines forbid texting clients — and the app
  had been telling staff to do it** (§ 10at). Not a new feature's mistake: the "Make It Easy" tip has
  said "text them the direct review link" since it was written. Both that tip and the new review card
  now point at the counter screen and a QR by the register. Worth keeping in mind for anything that
  nudges a customer, not just reviews.
- **2026-11-01 (later)** — **The TV board has been clipping its own cards** (§ 10as). Opening it to
  check the new links showed the Daily Dash cutting ~115px off both top panels at 1080p — the whole
  review progress block on one side and the bonus tier track on the other, both added under heroes
  that already filled the card. Measured, shrunk, re-measured to zero, and swept every clipping
  element across all three screens. Plus the reviews screen was showing 7 of 9 "$20 pages" under a
  heading that read as a complete list — the "Closed by" defect again.
- **2026-11-01** — **Two things Eric asked for, both shipped.** A **TV dashboard link on every page**,
  pointed at the store in view, closing open item 17 (§ 10aq) — one shared component, and "All
  Stores" gets a picker rather than a guess. And **"Where to ask for a review"** on My Reviews
  (§ 10ar): the work a tech actually closed, mapped to the Google page for that kind of work, with
  the link and a copy button. Built independent of the bonus, because no bonus fixes a link that does
  not exist — and the "text them the direct review link" tip has been sitting there with no link to
  text since it was written.
  **I got the review card wrong twice and the data caught both.** It first dropped phone work
  entirely, which is about **60% of every tech's tickets**, and the store tier counts every review on
  all four pages — so a phone review pays the store exactly like a console one. And its "thin" test
  omitted a clause `credits` has, which would have had the tech's screen promise the $20 premium where
  the payable screen would not. Both fixed before the push; the second is inert today and was the kind
  of divergence that only shows up on the month it costs somebody money.
  **What it surfaced: four of the nine department pages have NEVER been reviewed**, all nine are under
  ten, and **a quarter of all tickets (625 of 2,456) carry no `device_category`** — open item 11
  showing through, now stated on the card instead of silently shrinking the counts.
  Also: both builds ran in a **scratchpad copy of the tree with `node_modules` junctioned**, because
  Eric had a dev server up on :3001 and a real build would have taken it down.
- **2026-10-29** — **Eric: the franchisor owns the nine department listings.** Measured rather
  than assumed, and the conclusion inverts the worry (§ 10ao): the Business Profile Reviews API can
  only reach the three main pages, and those are precisely the three whose five-star counts cannot
  be derived from public data at any sample size. The nine he cannot reach are small enough that
  Google already sends every review with its stars. Built `exactFiveStar()` to derive a count or
  refuse with a reason — 14 unit cases, every branch exercised. **Then caught my own overclaim:**
  the arithmetic pins a *lifetime* count, and the bonus pays *monthly*, so it is 8 of 12 pages exact
  for October, not 9. The manual entry drops from 12 pages to 4, but re-reading the entry box as
  "main page only" is Eric's call, so it is not wired. Nothing pays anybody.
- **2026-10-30 (later)** — **Eric reversed the flag into a deduction** (§ 10ap): one 1★ halves a
  store's tier, a second zeroes it. He took my three recommendations on the shape — one lever not two
  (the 1★ still counts toward the 10, so one bad review can never take the whole bonus at the
  margin), 1★ only, named credits survive — and the deduction runs on **evidence**, with a
  `record_one_star` button so a 1★ from Matt's Business Profile inbox docks the store even when
  Google never sampled it. No migration: it writes a `manual:` row into the table that already
  exists, and the unique index means recording the same review twice cannot dock twice.
  **Two payroll-shaped bugs caught in my own output before shipping**: the deduction was not
  month-scoped, so the single 1★ we hold — **dated 25 June** — docked **October**; and
  `penalty_applied` was true for a store with no tier to halve, so Bloomington read "tier halved"
  when nothing was. 10 unit cases now cover every branch, since live data reaches none of them.
  **It also reversed my advice from the morning**: a penalty makes detection matter, so the Business
  Profile Reviews API is worth connecting after all — for exactly the three main pages Eric owns.
  Recommended and not contradicted: the deduction stays **off the TV**, which hangs in public and
  should carry recognition, not discipline. Fixed there too — the badge had been labelling the
  Reviews screen "Rankings" since it shipped.
- **2026-10-30** — **Review bonus simplified on Eric's call, and the simplification removed the
  blocker rather than routing around it** (§ 10ao). Counting every review instead of only five-star
  makes the tier **exact**, because the review total is the one figure Places reports exactly — so
  the red banner, every "estimate" label, Matt's monthly entry boxes, the `review_five_star` write
  path and the Business Profile Reviews API ask all went away at once, and the bar got ~20% easier
  rather than harder. A 1★ is now a **flag, not a deduction**, and the data is the argument: on a
  main page Google shows us about five reviews of several hundred, so a penalty would land or not
  depending on what Google chose to sample, and the published average cannot help — it takes about
  nine 1★ in a month to move 4.8 off 4.8. Checked before shipping that **the TV leaderboard does
  not move** (identical under both rules; the one captured 1★ names nobody). Also deleted
  `ReviewsTab`'s private copy of the tier table, and the day's one new capability is small and
  provable: a 0 reading inside the month pins an Oct-1 baseline of 0, recovering two department
  pages without writing a snapshot. **October is exact and no store reaches 10 — Bloomington 7,
  Indianapolis 7, Fishers 5** — so the recommendation to start the bonus in November stands.
- **2026-10-27 (later)** — **GP attribution fixed** (`63f0748`, § 10an) on Eric's go-ahead, isolated
  in its own commit as a payroll-adjacent file. Aug–Oct credited GP goes **$173,978.14 → $194,269.94**;
  the 246 insurance tickets RepairQ opens as "API, Assurant ServiceNetwork" now reach the technician who
  did the work. Verified end to end against the live route, not just a probe — every per-person figure
  matched to the cent. **I also had to correct myself**: the per-person split recorded in § 10an that
  morning was wrong (it showed Slade, Aerick and Alec all losing money; only Alec does). The recovery
  total was right both times.
  Separately, **Eric caught a live rendering bug I shipped the same day** — the Damaged & Defective
  by-month bars were drawn at up to 500% of their track and ran off the page (`cd629c0`). A shared bar
  component had inherited "the list is sorted by size" from its first two callers; the month list is
  sorted by month. Scaled to the real max and the track now clips.
- **2026-10-27** — **Matt's 10-23 call built out in four commits** (§ 10am): a TV reviews screen,
  the agent's own discount record on the Price Book, two reasons the register-price message stays
  quiet, Damaged & Defective inside Ticket Compliance, and Charges Waived on the Morning Brief.
  Three findings outweigh the features. **The listings seed doubled every row** on 2026-10-20 —
  `on conflict do nothing` with no constraint to conflict on — and the sync then wrote eight days of
  snapshots against two wrong Google pages; cleaned up, deduped defensively, unique index run by
  Eric. **Matt's 80% bar turned out to be hiding a real inversion**: on nine iPhone and Samsung
  screens the register has already come DOWN to the sheet's number in the last 60 days, so the
  message was telling agents the sheet was wrong when it was right. And **$20,291.80 of GP is
  credited to nobody** because insurance tickets are owned by "API, Assurant ServiceNetwork"
  (§ 10an) — measured, not changed; it is a one-line fix and it moves no dollars, but it changes
  what five people see as their own number, so it waits on Eric.
  Two things the audits caught before shipping: `resolveName` does not flip "Last, First", so the
  damaged view first labelled all eight current employees former staff; and the waived card priced
  one iPhone 11 screen twice because RepairQ files the labour line and the part line both as
  "repair".
- **2026-10-20 (later)** — **Reviews tab shipped** (`4141266`, § 10al) and the `review_five_star`
  migration run by Eric. The tab shows what can be counted and says loudly what cannot: a red banner
  on the five-star blocker, every 5★ figure labelled an estimate, and "migration not run" in the
  entry boxes rather than a silent zero. Seeded the 30 Sep hand-captured totals so October's gains
  compute. **Nothing pays anybody.** Two bugs caught before they reached Eric: a server-module
  `authFetch` import that the build only warned about, and a test script whose `Object.assign`
  clobbered its own auth headers.
- **2026-10-20** — **Only 5★ reviews count** (Eric) and **"Donovan" resolved as not an employee**.
  The 5★ rule surfaced a real blocker rather than a tweak: **the Places API cannot count five-star
  reviews**, and the average cannot be used to derive them (±32–±44 stars of rounding on the main pages).
  The Business Profile Reviews API is the fix and needs owner OAuth, not the Places key — so the bonus
  is specified but **not computable from what is built**, and every 5★ figure on the mock-up is labelled
  an estimate at the measured 80.6% rate. 80.6% 5★ also means ten five-star takes ~12.4 reviews, i.e.
  the bar is 24% higher than it reads. See § 10al.
- **2026-10-19** — **Review bonus designed end to end** (§ 10al) and mocked up as the shipping tab.
  Two of my proposals were wrong and Eric killed both: a floor of 6 (he set 10) and a ×3 department
  multiplier that would have let a store earn the same money for four reviews instead of ten. The rule
  that replaced the multiplier is the one to keep: **the floor is always real reviews; department focus
  is bought by adding money, never by discounting the count.** Also measured and corrected: an unnamed
  review cannot be attributed by timing (only 6.0% of cases have a single candidate tech over a 0–3 day
  lag), the tier multiplier verifiably touches per-repair commission only, and a store at exactly 10
  reviews a month misses the floor 45.8% of the time through ordinary fluctuation. The nine department
  pages are new, so their low counts are a cold start rather than neglect — an earlier framing of mine
  that was unfair to the staff. **Nothing built, nothing wired to payroll.**
- **2026-10-08** — **Matt's Amex filed for Mar–Aug** after auditing the importer, which turned
  out to have been copying April's figure into five months (§ 10ak). All nine statements reconcile
  to the cent. Four defects in the existing flow documented, including a parts list that misses
  LAPTOPSCREEN and iFixit and an AT&T double-count. **Duncan's non-phone bonus** recorded for
  September at **$200**, and the $75-vs-$50 question settled at **$50** — the rule turned out to
  have been live on the Non-Phone Repair Traffic tab since 2026-09-01, so both this file and the
  Bonus Ledger were wrong to call it unbuilt (§ 10aj). Fixed a Bonus Ledger bug the same change
  exposed: a ledger row with no explicit branch was stored and never rendered.
- **2026-10-01** — **September tier snapshot run** (Eric approved): 8 history rows, 2 events.
  Final September tiers — Alyssa 70 Platinum, Aerick 68 Gold, Luke 62 Gold, Duncan 60 Gold,
  Alec 58 Gold, Samuel 53 Silver, Matthew Slade 48 Silver (not bonus-eligible), Andrew 41 Silver.
  **Duncan Hitti completed a 6-month Gold run — $100 owed, unpaid.** Alec Wilcher promoted
  Silver → Gold ($0 recognition event). **Aerick Long is one month from his next $100** (5
  months at Gold+). Checked before running: the snapshot's cleaning-commission term is $0 either way
  because the `cleanings` table has no rows at all, so it could not pay a commission Eric ended
  after August — but note the snapshot does **not** import `lib/commission-rules.js`, so if
  cleanings data ever appears it would pay it. Then **Bonus Ledger** shipped (§ 10ag), and two
  things it surfaced were written down rather than quietly fixed: streaks reset on a store transfer
  (§ 10ah) and, briefly, an unidentified "Spencer" — which Eric confirmed the same day was a
  transcription of **"September"** (§ 10ai). Nothing was owed to an unidentified name.
  **September outstanding: $400** — Duncan's $100 streak plus $300 of answer-rate bonuses with
  no payment recorded (Alec $100, Andrew $100, Alyssa $50, Aerick $50). Across all months the
  answer-rate programme shows **$1,560 with no payment record going back to March**; that is a
  missing *record*, not necessarily a missing *payment* — "Settle" closes it in one action.
- **2026-09-30** — **Indy opening dead zone diagnosed** (§ 10ae): the phone goes unanswered for a median 28 minutes after opening, worst on Tuesdays, costing 14 customers and ~4 points of answer rate. Matt's phantom missed calls are Dialpad's per-handset legs, not a dashboard fault. **Google review tracking built** (§ 10af) but blocked on a dead Supabase Management token and a missing Places key.
- **2026-09-29** — **The free closers** (§ 10ad): warranty and faster-turnaround score the same as a discount and cost nothing, yet Andrew had said the warranty 0 times in 102 calls. Four placements built on a new `criteria` endpoint, the strip retiring above 20%. Rubric untouched. The discount question answered with money rather than show rate: **break-even is ~23% incremental**.
- **2026-09-28** — **09-28 meeting Tier 1 + Tier 2 shipped** (§ 10ac): "Closed by" cropped Sam out of his own work; My Calls hid Luke's 130 calls behind a roster-store filter; the deposit hung off a part state that never happens; Computers → MacBooks; category mix and the bonus broken out per store. Plus the "View as employee" picker, empty since it was written. Earlier the same day: Matt's 09-23 email (§ 10ab).
- **2026-09-28** — **Matt's 2026-09-23 email shipped in full** (§ 10ab): category compare + two profit-share figures on Non-Phone Repair Traffic, MacBook volatility warning, "Services" → "Windows Computers", and add-a-repair across a whole line or category. Verified live in Eric's signed-in browser.
- **2026-09-27** — Tier bonuses **marked paid** in `tier_celebrations` (Eric: "Ive paid all those"; `bonus_paid_at` stamped 2026-09-27, the date recorded, not necessarily the date paid — 6 awards, $500 + 1 PTO day). **Morning Brief → "Price sheet · needs a look"** (§ 10x) and **"P&L · months not entered"** (§ 10aa). **Booking gate enforced server-side** (§ 10x). **Shrinkage / damage import** shipped (§ 10y) and `storeKeyFromName` consolidated (§ 10z).
- **2026-09-26** — **Booking engine** shipped (§ 10x): the Price Book and the appointment form become one flow, and the appointments page keeps the log. Shorthand search (13 queries fixed, 0 regressions), discount evidence from real show rates, part + deposit, follow-up expiry, a wider ticket-link window, and a record of what agents searched for and didn't find. Migration `sql/migration_booking_engine.sql` run the same day through the Management API.
- **2026-09-11 (evening)** — Four asks, four ships. **Book this quote** (§ 10q): the appointment is now a consequence of the price the agent read out; migration run; floor = 20% under average at Eric's direction, reason required under the sheet. **Appointments route authenticated** for the first time (§ 10r). **Screen tiers** OEM / OLED / LCD in Price & Demand and insurance claims removed from its averages (§ 10s). **Discounts card** on the Morning Brief with ticket links (§ 10t). **Stop offering** in the Price Book for Matt (§ 10u). Measured before deciding the floor: 27.5% of retail repair lines over 6 months closed below the sheet's own part + labour floor, and average sold sits $10 above it. The sheet's part costs are stale (16 Pro Max OLED part $284 → floor $364 above its $259.99 quote; 8 rows upside-down) — Eric: "disregard those". ⚠ Verification of the booking panel in the browser was blocked by a background-tab freeze in Eric's Chrome (timers throttled while hidden), so **the first real booking is Eric's to make and confirm**; the route was exercised only through the build and the migration.
- **2026-09-11** — **Price Book** shipped (§ 10m) and used for real the same day: Eric's first commit matched 19 iPhone OLED prices to RepairQ's catalog through the new reconcile panel, verified in the DB as one batch (§ 10n). The panel's first read was wrong in a way worth remembering — it flagged 76 "register lines not on the sheet", and Eric spotted that S22 Ultra *was* on the sheet: the lines were "(Protected)" insurance claims, each at an insurer-set price, pooled with retail (§ 10o). After separating them: unlisted 76 → 12 real gaps, disagreements 19 → 1. The reconcile panel now needs ≥ 3 jobs with the majority at one price before it calls something a disagreement. Also this session: Price & Demand split by repair type with client-side filtering (`lib/repair-type.js`, 99.3% of ticket lines classified), **unordered `.range()` pagination returns overlapping pages** — `fetchAll` now requires an `orderBy` (the 109 / 63 / 93 instability was this), 10b closed, `CRON_SECRET` set in Vercel by Eric (prod cron returns 401 without it), Chrome extension zipped for Matt's Mac with POSIX paths. ⚠ Two things flagged, not fixed: the extension's grade POST is unauthenticated (anyone with `GRADING_SECRET` from the public repo can write `ticket_grades`), and `advanced-repair-traffic` logs a "Dynamic server usage" error at build time because it reads `request.url` without `export const dynamic = "force-dynamic"` — harmless today, but it is noise in every build.
- **2026-09-10 (later)** — Build day continued. **Price & Demand** shipped as its own tab (§ 10c) on `lib/device-model.js`, a conservative model resolver in the same spirit as `lib/roster-resolver.js` — 1,155 distinct call device names against 240 ticket names, naive matching hit 109, the resolver reaches 141 with 25 unit tests. **Zero / negative profit report** shipped inside Ticket Compliance (§ 10a). **My Performance call attribution fixed twice over**: it never read roster aliases, so Alec saw 29 of his 213 calls, and the request asked for `limit=300` store-wide before narrowing to one person, which clipped every store (Bloomington has ~432 scorable audits in 30 days). The conservative resolver moved out of `call-leaders` into `lib/roster-resolver.js` and is now shared; verified byte-identical on two months of call-leaders output before/after. **Light mode finished**: `ThemeProvider` had only ever been mounted on `/appointments`, so the main dashboard defined no tokens at all and every converted component lost its card backgrounds — it now wraps the app in `app/layout.js`, ~2,100 further literals were converted, and content is capped at 1600px. **Recharts renders black on `var()`** in SVG attributes; the sweep masks those regions and `lib/theme-colors.js` resolves tokens to literals for charts. **Cron secret removed from `vercel.json`** — Vercel Cron sends `Authorization: Bearer $CRON_SECRET` and the route already accepted it, so the four store crons keep authenticating. ⚠ The value stays `cpr-audit-cron-2026-secret` at Eric's explicit direction (2026-09-10); it is in a public repo, so the ingest and audit endpoints are triggerable by anyone who finds it. `CRON_SECRET` still needs setting in Vercel.
- **2026-09-10** — Everything Eric asked for on the 09-10 call, shipped same day. **P&L manual entry**: LCD credits reclassified from EXPENSE to Other Income (entering a $1,078 credit had been moving net profit DOWN by that amount — a $2,156 swing; no month was restated because every row was 0), Fieldprint + LCD under Other Income, damage/shrinkage grouped as Store Controllables, statement figures made click-to-edit, and `copy_forward` no longer carries controllables into a new month. **Monthly Trend** chart added (`ProfitabilityTrend.js`) with YTD per store; it imports `compute()` from ProfitabilityTab so chart and table cannot drift. **Duncan** got an Advanced Repairs tab on My Performance, gated on the same rule as his bonus. **Advanced repair log** now syncs daily at 11:00 UTC (7am ET) via Vercel Cron, authenticated by `Authorization: Bearer $CRON_SECRET` — header, not query param, so no secret enters vercel.json. **Light mode** fixed across 5 components (357 colour literals → theme tokens) plus the hard-coded dark `body` in globals.css. **My Performance call attribution** fixed: Alec was seeing 29 of 213 calls. ⚠ **`CRON_SECRET` must be set in Vercel** or the daily sync returns 500 by design.
- **2026-08-31 (evening)** - Answer rate now excludes sub-15s answered calls from 2026-09 forward
  (payroll, Eric-approved; forward-only so no bonus is clawed back - verified Jul/Aug return
  byte-identical figures). Chrome extension moved into `extension/` and version controlled for the
  first time; fixed three financial-extraction bugs in `content.js` (Subtotal/Total regex collision,
  negative amounts unparseable, single-comma strip), added `popup.js` header comment and
  `extension/README.md`. **The extension must be re-loaded in chrome://extensions by Eric - pushing
  to Vercel does NOT deploy it.**
- **2026-08-31 (later)** — Diagnosed open item 2 (Daily Profit): it is a **coverage** problem, a subset
  of item 3, not a calculation error. GP verified against RepairQ to the penny. Answered open item 7:
  no short-call filter exists, and found that `talk_duration` is stored in **minutes** — a filter
  written as `< 60` would zero the answer rate. Excluding sub-60s answered calls moves rates
  −6.9 / −3.6 / −6.0 points, matching the predicted 5–10% drop. No code changed; both remaining
  Daily Profit bugs live in the Chrome extension, which is not in this repo.
- **2026-08-31** — Streak bonuses fixed end-to-end and backfilled (open item 1). One route changed
  (`tier-history`), one migration added (`tier_celebrations` + `employee_tier_history.is_locked` +
  `employee_roster.bonus_eligible`). Deployed to production and verified live. Repo had **no
  `.gitignore`** — added one before any `.env.local` existed. `CLAUDE.md` + `docs/CONTEXT.md`
  committed to the repo.
- **2026-08-30** — Migrated workflow to Claude Code (local clone + Supabase MCP read-only). Created `CLAUDE.md` + this file.
- **2026-07-08** — Extension: bounded awaits, standalone progress window, skip-already-graded, RepairQ keep-alive. Dashboard: Calls Audited headline fix (delivered), Profitability month dropdown + per-store Clear (delivered). `lib/supabase.js` pagination (delivered, unconfirmed).
- **2026-06-24** — Model string fixed across 12 routes after outage. PostgREST cap → 100k. `call-leaders` paginated.

---

## 9. Tier bonus payouts owed (calculated 2026-08-31, NOT yet paid)

Backfill of Mar–Aug 2026. **$500 cash + 1 PTO day**, across four people.

| Period | Who | Store | Award | Streak |
|---|---|---|---|---|
| 2026-05 | Alyssa Parent | fishers | $100 | 3 mo Gold+ |
| 2026-05 | Luke Stirling | bloomington | $100 | 3 mo Gold+ |
| 2026-06 | Duncan Hitti | indianapolis | $100 | 3 mo Gold+ |
| 2026-07 | Aerick Long | fishers | $100 | 3 mo Gold+ |
| 2026-08 | Alyssa Parent | fishers | $100 | 6 mo Gold+ (second award) |
| 2026-08 | Alyssa Parent | fishers | 1 PTO day | 3 mo Platinum |

Plus 6 zero-dollar `tier_up` recognition events. Summary artifact for Matt:
https://claude.ai/code/artifact/b786f32c-534a-4d02-a33b-5270c31f489f

**Rules as implemented (Eric confirmed 2026-08-31):**
- Gold streak is **recurring** — $100 per completed 3 consecutive months at Gold+, so it pays
  again at 6, 9, 12. Platinum streak (1 PTO day) works the same way.
- **Eligibility is `employee_roster.bonus_eligible`, deliberately NOT the `role` label** — a role
  rename must never silently restore someone's bonuses. Matt Slade is `false` (area manager).
  Ineligible staff still get `employee_tier_history` rows; they are excluded only from awards.

**Two things to confirm before paying:** Aerick's July $100 and Alyssa's *second* $100 were not
anticipated (the expectation was $200 total, Duncan + Alyssa). Both are correct on the scores, but
they are new.

**Related data bug, not fixed:** `employee_roster.role` for Matthew Slade reads `"Technician"`.
He is the area manager. Payroll is unaffected (eligibility uses `bonus_eligible`), but `role` feeds
the peer-comparison pools in `flags/route.js` — likely the same stale data behind open item 15
("Coaching tab showing Matt & Luke incorrectly"). Changing it shifts his peer pool, so it was left
for Eric to decide.

---

## 10. Ticket financials: RepairQ is the source of truth (2026-08-31/09-01)

**The report, not the ticket page, is authoritative for money.** The Chrome extension
scrapes the ticket page, which shows the transaction as originally rung — list prices,
before returns, adjustments and no-charge discounts. RepairQ's **Profitability by Ticket**
export shows what actually moved. Reconciled for the first time on 2026-08-31:
`ticket_grades` was understating gross profit by **$106,719** across 4,125 tickets, with
another **$86,109** on 1,060 tickets never graded at all.

Import with `tools/import-profitability.py` (dry run by default, `--apply` to write; see
`tools/README.md`). After the import, April–August reconcile to **$0.00**.

**`tickets/route.js` no longer writes financial columns on a re-grade** — only on first
insert — or every re-grade would silently revert the imported figures to scraped ones.

### Four scraping bugs found and fixed the same day
1. `/Total[:\s]*\$/i` matched the "total" inside **Subtotal**, so `total_collected` was the
   subtotal on all 815 discounted tickets. Needs `\b`, and prefer the **Payments** line.
2. **RepairQ writes losses in accounting parentheses on the line AFTER the label** —
   `"Gross Profit:\n($ 198.38)"`. The sign group didn't accept `(`, so the match failed,
   the field was never assigned, and the server's `|| 0` stored **0**. No row in 4,124 had
   ever been negative; $4,538.90 of real losses sat as break-even.
3. `.replace(",", "")` dropped only the first comma — `$1,234,567.89` parsed as `1234`.
4. **Unclosed tickets were counted as booked revenue** (see below).

### ⚠ date_closed was being invented on open tickets
The extension assigned whatever single date it found in the Summary sidebar to
`date_closed`, **including on tickets that had not closed**. An open ticket showing only its
created date was indistinguishable from a completed sale, and `daily-profit` buckets on
`date_closed` and calls it "the revenue event".

121 unclosed tickets carried **$28,276 of gross sales / $11,421 of gross profit** as if
booked — 48 of them `waiting_for_payment`, money not yet collected. 101 sat in August and
accounted for the entire August discrepancy. **This was also the original 8/14 Fishers
question** ($1,747 vs $1,493.61) — never a discount-math problem.

`content.js` now reads ticket status and discards the date unless the ticket is closed.
`tools/clear-unclosed-dates.py` remediated the existing rows. August now reconciles at
804 vs RepairQ's 813 tickets, 0.07% on gross sales; the 9 remaining are ungraded.

**Optional, not yet run:** `alter table public.ticket_grades add column if not exists status text;`
The extension already sends `ticket_status`; the server does not persist it yet.

### Store attribution
`tickets/route.js` used to **always** overwrite the ticket's store with the employee's
roster store. Every employee had 100% of their tickets at their home store and zero
elsewhere — Matt's 597 area-manager tickets all on Bloomington, Luke's post-move Indy work
still Bloomington. Fixed forward 2026-08-31: the ticket page wins, roster is the fallback.
**History keeps its old attribution until re-graded.**

### Gotchas the export taught us
- The export's **`Date` column is the CREATED date**, not the close date — a Feb–Aug
  close-date filter returns rows dated 2025. Never group months by it.
- **The export has no location column.** Per-store figures need one export per location.
- The report paginates at **100 rows** in the browser; the extension's batch only sees the
  rendered page. Use the extension's **Re-grade Ticket List** mode, which goes straight to
  `/ticket/<number>` and ignores pagination.
