// Nightly cash + card close-out (11-16 meeting, Eric + Matt; tolerance $10,
// Eric 2026-11-28). Tables: sql/migration_cash_controls.sql.
//
// The closer, on the store computer at close:
//   1. counts the drawer into RepairQ's VCT (coins included),
//   2. pastes the VCT Reconciliation Report screenshot,
//   3. pastes Square's Sales Summary for THIS store -- each store has its own
//      Square login that only sees its own location (Matt, 2026-12-03); an
//      owner login has to filter by Device nickname instead (Square's location
//      names are swapped). "Items" should equal RepairQ's card total (the 2.8%
//      card surcharge is a service charge, not an item),
//   4. types the cash DROPPED into the envelope tonight and ticks that it is
//      written on it. The drop is the closer's call -- enough to bring the
//      drawer back toward the float (Indy 12-02: counted $240, dropped $100,
//      left $140) -- so it is NOT compared with the day's cash sales. What is
//      left in the drawer must be what the drawer starts with next morning;
//      that carry-over is checked night to night.
//   5. submits. Anything off by more than the tolerance is FLAGGED and Matt
//      sees it on his next login; the closer is told on screen to message him.
//
// The screenshots are READ by the model and every figure lands in an editable
// box -- nothing is saved until a person presses Submit, and every figure on
// the saved row is one a person looked at. If a screenshot cannot be read the
// boxes are typed by hand and the row says so (square_source = 'typed').
//
// Loud failures throughout (CLAUDE.md rule 3): a failed read, upload or save
// is an error on screen, never a quiet zero.
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { AI_MODEL, isMissingTable } from "@/lib/constants";
import { indyToday } from "@/lib/review-bonus";
import { holidaysFor } from "@/lib/store-closures";
import { callerDuties } from "@/lib/duties-server";

// Which store a caller may see (Eric, 2026-12-10): admins and the Advanced Repair
// Manager see all three; any other manager sees their own store only. Returns
// null for "all", a store key, or "" when the manager has no store on file
// (they then see nothing rather than everything).
async function cashScope(authResult) {
  if (authResult.role === "admin") return null;
  var who = await callerDuties(supabase, authResult);
  if (who.duties.indexOf("advanced_repair_manager") >= 0) return null;
  return who.store || "";
}

export const dynamic = "force-dynamic";

var STORES = ["fishers", "bloomington", "indianapolis"];
var STORE_LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
// Square device nicknames, exactly as Square's Device nickname filter lists
// them (read off Square 2026-12-02 -- note the underscore in Bloomington's).
var SQUARE_DEVICE = { fishers: "CPR Fishers Terminal", bloomington: "CPR_Bloomington Terminal", indianapolis: "CPR Indy Terminal" };
var TOLERANCE = 10;           // dollars, cash and card alike (Eric, 2026-11-28)
var FEATURE_START = "2026-12-02"; // no night before this can be "missing"
var BUCKET = "cash-controls";

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function num(v) {
  if (v === null || v === undefined || v === "") return null;
  var n = parseFloat(String(v).replace(/[$,\s]/g, ""));
  return isFinite(n) ? Math.round(n * 100) / 100 : null;
}
function usd(n) { return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ── what the two screenshots should yield ────────────────────────────────────
var VCT_PROMPT = 'This is a screenshot of a RepairQ cash drawer "Reconciliation Report" (a VCT close). ' +
  'Read it exactly; do not guess. Reply with ONLY a JSON object, no prose:\n' +
  '{\n' +
  '  "is_reconciliation_report": true or false  // false for the VCT COUNTING screen ("Daily Cash Register Reconciliation", with boxes for each bill and coin) or anything else that is not the finished report\n' +
  '  "location": "the store name printed top-left, e.g. CPR Bloomington",\n' +
  '  "opened_at": "as printed", "closed_at": "as printed", "closed_by": "as printed",\n' +
  '  "beginning_balance": number,\n' +
  '  "cash_net_collected": number   // the CASH row, Net Collected column, bottom table\n' +
  '  "cash_counted_total": number   // the CASH row, Counted Totals column (includes the beginning balance)\n' +
  '  "cash_over_short": number      // the CASH row, Over/Short; negative if in parentheses\n' +
  '  "card_net_collected": number   // the CREDIT CARD row, Net Collected column\n' +
  '  "other_net_collected": number  // the OTHER row, Net Collected column (some card payments get rung as Other)\n' +
  '  "card_paid_out": number   // the CREDIT CARD row: money paid back out (a Paid Out / Payouts / Refunds column), as a POSITIVE number; 0 if that cell is empty or zero; null if the table has no such column\n' +
  '  "other_paid_out": number  // the same for the OTHER row\n' +
  '  "card_transactions": number or null,\n' +
  '  "notes": "anything unclear, cut off or unusual"\n' +
  '}\n' +
  'Amounts in parentheses are negative. Use null for anything not visible. If this is not a RepairQ Reconciliation Report, set every number to null and say so in notes.';

var SQUARE_PROMPT = 'This is a screenshot of Square\'s Sales Summary report. Read it exactly; do not guess. ' +
  'Reply with ONLY a JSON object, no prose:\n' +
  '{\n' +
  '  "date_shown": "the date or range the report covers, as printed",\n' +
  '  "filters_shown": "every filter visible, especially a device / device nickname filter, as printed; empty string if none visible",\n' +
  '  "device_filter": "the device nickname the report is filtered to if its NAME is visible, else null",\n' +
  '  "device_filter_count": "if a device-nickname filter chip shows a count such as 1/3 device nicknames, that text exactly; else null",\n' +
  '  "locations_chip": "the Locations filter chip exactly as printed, e.g. Locations 3/4 or Locations 1/1; null if there is none",\n' +
  '  "location_names": "any store / location names printed on the report, comma separated; empty string if none",\n' +
  '  "gross_sales": number, "items": number, "service_charges": number,\n' +
  '  "returns": number, "discounts": number, "net_sales": number,\n' +
  '  "orders": number or null,\n' +
  '  "notes": "anything unclear, cut off or unusual"\n' +
  '}\n' +
  'Use null for anything not visible. If this is not a Square Sales Summary, set every number to null and say so in notes.';

async function readScreenshot(image, prompt) {
  var apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured");
  var res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: AI_MODEL, max_tokens: 1500,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: image.media_type || "image/png", data: image.data } },
        { type: "text", text: prompt },
      ] }],
    }),
  });
  if (!res.ok) {
    var t = await res.text();
    var msg = "Screenshot reader failed (" + res.status + ")";
    try { var ej = JSON.parse(t); msg = (ej.error && ej.error.message) || msg; } catch (e) { /* keep status */ }
    throw new Error(msg);
  }
  var out = await res.json();
  var text = "";
  (out.content || []).forEach(function(c) { if (c.type === "text") text += c.text; });
  text = text.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  var m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Could not read the screenshot. The reader said: " + text.slice(0, 160));
  return JSON.parse(m[0]);
}

function storeFromText(s) {
  var t = String(s || "").toLowerCase();
  if (/fisher/.test(t)) return "fishers";
  if (/bloom/.test(t)) return "bloomington";
  if (/indy|indianapolis/.test(t)) return "indianapolis";
  return null;
}

// Fishers 12-03: the VCT counting screen was pasted instead of the report. It
// has no store name and no Cash / Credit Card rows, so the RepairQ figures had
// to be typed and the screenshot could not confirm any of them.
var NOT_REPORT_WARNING = "This is the VCT counting screen, not the Reconciliation Report. Finish closing the drawer in RepairQ, open the Reconciliation Report, and paste that instead. If you save with this one, the night is flagged for Matt because the RepairQ figures can't be checked.";
function isNotReport(x) {
  if (!x) return false;
  if (x.is_reconciliation_report === false) return true;
  return /not a repairq reconciliation report/i.test(String(x.notes || ""));
}

// What the closer should be told about a screenshot BEFORE they submit.
function vctWarnings(x, store) {
  // One clear instruction instead of four "couldn't read" lines that all
  // follow from it -- on 12-03 those four were read past.
  if (isNotReport(x)) return [NOT_REPORT_WARNING];
  var w = [];
  var at = storeFromText(x.location);
  if (!x.location) w.push("Couldn't see the store name on the report.");
  else if (at && at !== store) w.push("This report is for " + STORE_LABEL[at] + ", not " + STORE_LABEL[store] + ".");
  if (x.cash_net_collected === null || x.cash_net_collected === undefined) w.push("Couldn't read the cash Net Collected.");
  if (x.card_net_collected === null || x.card_net_collected === undefined) w.push("Couldn't read the credit card Net Collected.");
  return w;
}
function squareWarnings(x, store) {
  var w = [];
  // Each store's own Square login only sees its own location (Matt,
  // 2026-12-03), so a report with no filter at all is normal. The real risks
  // are a report covering several locations (an owner login with no device
  // filter) and one filtered to another store's terminal.
  var dev = storeFromText(x.device_filter);
  var loc = String(x.locations_chip || "");
  var locM = loc.match(/(\d+)\s*\/\s*(\d+)/);
  var many = locM ? Number(locM[1]) > 1 : /all locations/i.test(loc);
  var count = String(x.device_filter_count || "");
  var oneTerminal = !!x.device_filter || /^\s*1\s*\/\s*\d+/.test(count);
  if (x.device_filter && dev && dev !== store) {
    w.push("The Square report is filtered to " + x.device_filter + ", not " + SQUARE_DEVICE[store] + ".");
  } else if (many && !oneTerminal) {
    w.push("This Square report covers " + (locM ? locM[1] + " locations" : "all locations") + ". Sign in with the " + STORE_LABEL[store] + " store's Square login, or filter by Device nickname → " + SQUARE_DEVICE[store] + ", then screenshot again.");
  }
  var named = storeFromText(x.location_names);
  if (named && named !== store && !x.device_filter) w.push("The Square report looks like " + STORE_LABEL[named] + "'s, not " + STORE_LABEL[store] + "'s.");
  if (x.items === null || x.items === undefined) w.push("Couldn't read the Items line.");
  return w;
}

// SQUARE REFUNDS (Matt, 2026-12-09). A refund shows in RepairQ the moment it is
// paid out, but takes 3-4 hours to come off Square's numbers, so tonight's Square
// reads high by exactly the refund. When the card gap equals what RepairQ paid out
// (within $1), the closer is asked whether the refund was run on Square:
//   "yes" -> refund pending, the gap is explained and the night is not flagged
//   "no"  -> flagged, and the page tells them to run it now
// Recomputed here from the saved figures -- the browser's answer alone never
// clears a flag.
var REFUND_MATCH = 1;
function refundState(row) {
  var form = (row.extracted && row.extracted.form) || {};
  var paid = Number(form.card_paid_out);
  if (!(paid > 0) || row.repairq_card == null || row.square_items == null) return null;
  var gap = Number(row.square_items) - Number(row.repairq_card);
  if (Math.abs(gap - paid) > REFUND_MATCH) return null;
  return form.refund_answer === "yes" ? "pending" : form.refund_answer === "no" ? "no" : "unanswered";
}

// status of a saved night: ok, or flagged with the reasons
function judge(row) {
  var why = [];
  var tol = row.tolerance != null ? Number(row.tolerance) : TOLERANCE;
  var form = (row.extracted && row.extracted.form) || {};
  if (row.repairq_cash == null || row.cash_counted == null) why.push("cash figures missing");
  else if (Math.abs(row.cash_counted - row.repairq_cash) > tol) why.push("cash off by $" + Math.abs(row.cash_counted - row.repairq_cash).toFixed(2));
  if (row.repairq_card == null || row.square_items == null) why.push("card figures missing");
  else if (Math.abs(row.square_items - row.repairq_card) > tol) {
    var rf = refundState(row);
    if (rf === "no") why.push("a $" + Number(form.card_paid_out).toFixed(2) + " card refund was paid out in RepairQ but the closer said it was NOT run on Square");
    else if (rf !== "pending") why.push("card off by $" + Math.abs(row.square_items - row.repairq_card).toFixed(2));
  }
  // The envelope is the closer's drop -- any amount up to what the drawer held.
  if (row.envelope_amount == null) why.push("no envelope amount entered (type 0 if nothing was dropped)");
  else if (row.envelope_amount < 0) why.push("the envelope amount is negative");
  else if (form.drawer_counted != null && row.envelope_amount > form.drawer_counted + 0.005) {
    why.push("envelope says $" + row.envelope_amount.toFixed(2) + " but the drawer only held $" + Number(form.drawer_counted).toFixed(2));
  }
  if (row.envelope_amount > 0 && !row.written_on_envelope) why.push("not confirmed as written on the envelope");
  if (isNotReport(row.extracted && row.extracted.vct)) {
    why.push("the RepairQ screenshot is the counting screen, not the Reconciliation Report — the RepairQ figures were typed and can't be checked against it");
  }
  // Overnight: the drawer must start with what was left in it at the last close.
  var c = form.carry;
  if (c && c.prev_left != null && form.beginning_balance != null && Math.abs(form.beginning_balance - c.prev_left) > tol) {
    why.push("drawer started at $" + Number(form.beginning_balance).toFixed(2) + " but $" + Number(c.prev_left).toFixed(2) + " was left in it at the " + c.prev_date + " close");
  }
  return why;
}

async function uploadShot(store, date, kind, image) {
  if (!image || !image.data) return null;
  var ext = /jpe?g/.test(image.media_type || "") ? "jpg" : /webp/.test(image.media_type || "") ? "webp" : "png";
  var path = store + "/" + date + "/" + kind + "-" + Date.now() + "." + ext;
  var buf = Buffer.from(image.data, "base64");
  if (buf.length > 8 * 1024 * 1024) throw new Error("Screenshot is too large (over 8 MB)");
  var { error } = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: image.media_type || "image/png", upsert: false });
  if (error) throw new Error("Could not save the " + kind + " screenshot: " + error.message);
  return path;
}

// ── GET ─────────────────────────────────────────────────────────────────────
export async function GET(request) {
  try {
    var { searchParams } = new URL(request.url);
    var action = searchParams.get("action") || "status";

    // Has this store closed out for this day yet? Any signed-in user -- it is
    // the closer's own screen.
    if (action === "status") {
      var g1 = await requireAuth(request, {});
      if (!g1.authorized) return g1.response;
      var store = searchParams.get("store");
      var date = searchParams.get("date") || indyToday();
      if (STORES.indexOf(store) < 0) return json({ success: false, error: "unknown store" }, 400);
      var { data: row, error: e1 } = await supabase.from("cash_closeouts")
        .select("id,store,business_date,closed_by,status,created_at,updated_at,cash_variance,card_variance")
        .eq("store", store).eq("business_date", date).maybeSingle();
      if (e1 && isMissingTable(e1)) return json({ success: true, not_configured: true, existing: null, tolerance: TOLERANCE, square_device: SQUARE_DEVICE[store] });
      if (e1) return json({ success: false, error: e1.message }, 500);
      return json({ success: true, existing: row || null, tolerance: TOLERANCE, square_device: SQUARE_DEVICE[store], today: indyToday() });
    }

    // The how-to videos for /closeout/guide. They live in the private bucket
    // (the repo is public and the videos show real figures), so every signed-in
    // user gets short-lived links; the manager's review video only goes to
    // admin and manager.
    if (action === "guide") {
      var gg = await requireAuth(request, {});
      if (!gg.authorized) return gg.response;
      var vids = [{ key: "team", path: "_guide/close-out-team.mp4", file: "Close-Out - How To.mp4" }];
      if (gg.result.role === "admin" || gg.result.role === "manager") {
        vids.push({ key: "manager", path: "_guide/close-out-manager.mp4", file: "Close-Out - Manager Review.mp4" });
      }
      var out = {};
      for (var v of vids) {
        var { data: play, error: pe1 } = await supabase.storage.from(BUCKET).createSignedUrl(v.path, 6 * 3600);
        var { data: dl, error: pe2 } = await supabase.storage.from(BUCKET).createSignedUrl(v.path, 6 * 3600, { download: v.file });
        if (pe1 || pe2) throw new Error("Could not open the " + v.key + " video: " + (pe1 || pe2).message);
        out[v.key] = { play: play.signedUrl, download: dl.signedUrl };
      }
      return json({ success: true, videos: out, square_device: SQUARE_DEVICE, tolerance: TOLERANCE });
    }

    // Every night in a window, every store, with what is missing. Admin and
    // manager only: these are cash figures.
    if (action === "list") {
      var g2 = await requireAuth(request, { requiredRoles: ["admin", "manager"] });
      if (!g2.authorized) return g2.response;
      var scope = await cashScope(g2.result);
      var today = indyToday();
      var to = searchParams.get("to") || today;
      var from = searchParams.get("from") || addDays(to, -13);
      var q2 = supabase.from("cash_closeouts")
        .select("*").gte("business_date", from).lte("business_date", to)
        .order("business_date", { ascending: false }).limit(2000);
      if (scope !== null) q2 = q2.eq("store", scope || "~none~");
      var { data: rows, error: e2 } = await q2;
      if (e2 && isMissingTable(e2)) return json({ success: true, not_configured: true, rows: [], missing: [] });
      if (e2) return json({ success: false, error: e2.message }, 500);

      // Screenshot links, signed for an hour -- the bucket is private.
      for (var i = 0; i < (rows || []).length; i++) {
        var r = rows[i];
        r.flag_reasons = r.status === "flagged" ? judge(r) : [];
        for (var k of ["vct_screenshot_path", "square_screenshot_path"]) {
          if (!r[k]) continue;
          var { data: su } = await supabase.storage.from(BUCKET).createSignedUrl(r[k], 3600);
          r[k.replace("_path", "_url")] = su ? su.signedUrl : null;
        }
      }

      // Missing nights: a past day, on or after the feature started, not a
      // store closure or holiday, with no close-out. Today is never missing
      // until it is over.
      var { data: closures, error: e3 } = await supabase.from("store_closures").select("store,closure_date");
      if (e3 && !isMissingTable(e3)) return json({ success: false, error: e3.message }, 500);
      var closed = {};
      (closures || []).forEach(function(c) { closed[c.store + "|" + String(c.closure_date).slice(0, 10)] = true; });
      var holidays = {};
      [Number(from.slice(0, 4)), Number(to.slice(0, 4))].forEach(function(y) {
        (holidaysFor(y) || []).forEach(function(h) { holidays[h.date] = true; });
      });
      var have = {};
      (rows || []).forEach(function(r) { have[r.store + "|" + r.business_date] = true; });
      var missing = [];
      for (var d = (from > FEATURE_START ? from : FEATURE_START); d <= to && d < today; d = addDays(d, 1)) {
        STORES.forEach(function(s) {
          if (scope !== null && s !== scope) return;
          if (have[s + "|" + d] || closed[s + "|" + d] || holidays[d]) return;
          missing.push({ store: s, business_date: d });
        });
      }
      return json({
        success: true, from: from, to: to, today: today, tolerance: TOLERANCE,
        rows: rows || [], missing: missing,
        flagged: (rows || []).filter(function(r) { return r.status === "flagged"; }).length,
        feature_start: FEATURE_START, scope_store: scope,
      });
    }

    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    console.error("[cash-closeout] GET failed:", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

// ── POST ────────────────────────────────────────────────────────────────────
export async function POST(request) {
  try {
    var body = await request.json();
    var action = body && body.action;

    // Read one screenshot. Nothing is saved.
    if (action === "read") {
      var g1 = await requireAuth(request, {});
      if (!g1.authorized) return g1.response;
      var store = body.store;
      if (STORES.indexOf(store) < 0) return json({ success: false, error: "unknown store" }, 400);
      if (!body.image || !body.image.data) return json({ success: false, error: "no screenshot" }, 400);
      var kind = body.kind === "square" ? "square" : "vct";
      var x = await readScreenshot(body.image, kind === "square" ? SQUARE_PROMPT : VCT_PROMPT);
      var fields, warnings;
      if (kind === "vct") {
        var begin = num(x.beginning_balance), counted = num(x.cash_counted_total);
        var cardNet = num(x.card_net_collected), otherNet = num(x.other_net_collected);
        fields = {
          repairq_cash: num(x.cash_net_collected),
          drawer_counted: counted,
          beginning_balance: begin,
          repairq_card: cardNet,
          card_paid_out: num(x.card_paid_out),
        };
        warnings = vctWarnings(x, store);
        if (isNotReport(x)) return json({ success: true, kind: kind, fields: fields, warnings: warnings, not_report: true, raw: x });
        if (counted === null) warnings.push("Couldn't read the drawer's Counted Totals for cash. Type it.");
        if (begin === null) warnings.push("Couldn't read the beginning balance. Type it.");
        // Indy 12-02: seven Square card payments were rung as "Other", so the
        // Credit Card row read $0 against Square's $1,356.03.
        if (otherNet && otherNet > 0) {
          if (!cardNet) {
            fields.repairq_card = otherNet;
            fields.card_paid_out = num(x.other_paid_out);
            warnings.push("RepairQ has the card payments under \"Other\", not \"Credit Card\" (" + usd(otherNet) + "). Used that figure — tell Matt the payment type is set wrong.");
          } else {
            warnings.push("RepairQ also shows " + usd(otherNet) + " under \"Other\" payments. If those were card payments, add them to the card figure.");
          }
        }
      } else {
        fields = { square_items: num(x.items) };
        warnings = squareWarnings(x, store);
      }
      // The reader's free-text notes stay in `raw` (and on the saved row), not
      // in the warnings: on the first real screenshot they were three lines of
      // commentary under two correct figures, which teaches people to ignore
      // the warning box.
      return json({ success: true, kind: kind, fields: fields, warnings: warnings, raw: x });
    }

    // Save (or correct) tonight's close-out.
    if (action === "submit") {
      var g2 = await requireAuth(request, {});
      if (!g2.authorized) return g2.response;
      var s = body.store;
      if (STORES.indexOf(s) < 0) return json({ success: false, error: "unknown store" }, 400);
      var date = String(body.business_date || indyToday()).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ success: false, error: "business_date must be YYYY-MM-DD" }, 400);
      if (date > indyToday()) return json({ success: false, error: "That date is in the future." }, 400);
      var closedBy = String(body.closed_by || "").trim();
      if (!closedBy) return json({ success: false, error: "Pick who closed." }, 400);

      var drawer = num(body.drawer_counted), begin = num(body.beginning_balance);
      var envelope = num(body.envelope_amount);
      // What came in today = drawer counted minus what it started with. Typed
      // directly only by an older page that did not send the drawer figures.
      var takings = drawer !== null && begin !== null ? Math.round((drawer - begin) * 100) / 100 : num(body.cash_counted);
      var form = { drawer_counted: drawer, beginning_balance: begin,
        left_in_drawer: drawer !== null && envelope !== null ? Math.round((drawer - envelope) * 100) / 100 : null,
        card_paid_out: num(body.card_paid_out),
        refund_answer: body.refund_answer === "yes" || body.refund_answer === "no" ? body.refund_answer : null };
      // The most recent earlier close for this store (a closed Sunday is skipped).
      var { data: prev, error: pe } = await supabase.from("cash_closeouts")
        .select("business_date,extracted,envelope_amount")
        .eq("store", s).lt("business_date", date).gte("business_date", addDays(date, -4))
        .order("business_date", { ascending: false }).limit(1).maybeSingle();
      if (pe && !isMissingTable(pe)) throw new Error("Could not read the previous close: " + pe.message);
      var pf = prev && prev.extracted && prev.extracted.form;
      var pv = prev && prev.extracted && prev.extracted.vct;
      if (pf && pf.left_in_drawer != null) form.carry = { prev_date: prev.business_date, prev_left: pf.left_in_drawer };
      // Nights saved before 2026-12-03 have no form: work it out from the report.
      else if (pv && num(pv.cash_counted_total) !== null && prev.envelope_amount != null) {
        form.carry = { prev_date: prev.business_date, prev_left: Math.round((num(pv.cash_counted_total) - Number(prev.envelope_amount)) * 100) / 100 };
      }

      var row = {
        store: s, business_date: date, closed_by: closedBy,
        submitted_by_email: g2.result.email || null,
        repairq_cash: num(body.repairq_cash), cash_counted: takings,
        envelope_amount: num(body.envelope_amount),
        written_on_envelope: body.written_on_envelope === true,
        repairq_card: num(body.repairq_card), square_items: num(body.square_items),
        square_source: ["screenshot", "typed", "api"].indexOf(body.square_source) >= 0 ? body.square_source : "typed",
        tolerance: TOLERANCE,
        extracted: Object.assign({}, body.extracted || {}, { form: form }),
        note: body.note ? String(body.note).slice(0, 1000) : null,
        updated_at: new Date().toISOString(),
      };
      row.vct_screenshot_path = await uploadShot(s, date, "vct", body.vct_image);
      row.square_screenshot_path = await uploadShot(s, date, "square", body.square_image);
      // A correction that does not re-paste keeps the screenshots it had.
      if (!row.vct_screenshot_path) delete row.vct_screenshot_path;
      if (!row.square_screenshot_path) delete row.square_screenshot_path;

      var why = judge(row);
      row.status = why.length ? "flagged" : "ok";
      // A correction clears an earlier review -- the night is judged afresh.
      row.reviewed_by = null; row.reviewed_at = null; row.review_note = null;

      var { data: saved, error: se } = await supabase.from("cash_closeouts")
        .upsert(row, { onConflict: "store,business_date" }).select("*").single();
      if (se) {
        return json({
          success: false,
          error: isMissingTable(se) ? "Close-outs can't be saved until sql/migration_cash_controls.sql is run." : se.message,
        }, isMissingTable(se) ? 503 : 500);
      }
      return json({ success: true, closeout: saved, flag_reasons: why, tolerance: TOLERANCE, refund: refundState(row) });
    }

    // Matt (or Eric) has looked at a flagged night and says what happened.
    if (action === "review") {
      var g3 = await requireAuth(request, { requiredRoles: ["admin", "manager"] });
      if (!g3.authorized) return g3.response;
      var id = parseInt(body.id, 10);
      if (!id) return json({ success: false, error: "id is required" }, 400);
      var note = String(body.review_note || "").trim();
      if (!note) return json({ success: false, error: "Say what happened — the note is the record." }, 400);
      var scope3 = await cashScope(g3.result);
      if (scope3 !== null) {
        var { data: cur3 } = await supabase.from("cash_closeouts").select("store").eq("id", id).maybeSingle();
        if (!cur3 || cur3.store !== scope3) return json({ success: false, error: "You can review your own store's close-outs only." }, 403);
      }
      var { data: rv, error: re } = await supabase.from("cash_closeouts")
        .update({ status: "reviewed", reviewed_by: g3.result.name || g3.result.email, reviewed_at: new Date().toISOString(), review_note: note.slice(0, 1000) })
        .eq("id", id).select("*").single();
      if (re) return json({ success: false, error: re.message }, 500);
      return json({ success: true, closeout: rv });
    }

    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    console.error("[cash-closeout] POST failed:", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
