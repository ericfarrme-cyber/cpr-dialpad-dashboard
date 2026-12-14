// Cash pickups and bank deposits (Eric, 2026-12-14). Matt (or whoever collects)
// takes the envelopes from a store, counts them, deposits them, and records it
// here. Every envelope is checked against the close-out that night: the closer
// typed what they dropped, so the envelope, the paper log, Matt's count and the
// bank slip should all say the same thing.
//
// One cash_pickups row per STORE per pickup (a trip that deposits two stores is
// two rows, two slips). The detail lives in cash_pickups.extracted:
//   envelopes   [{closeout_id|null, business_date, dropped_by, closeout_amount,
//                 on_log, counted, log_name, note, check}]
//   log_photo_paths, witness, slip (what the reader took off the slip photo),
//   flags, statement {by, at}, review {by, at, note}, entered_by, source
// so this needs no migration beyond sql/migration_cash_controls.sql. A close-out
// that was picked up gets cash_closeouts.pickup_id, so "still in the store" is
// every close-out with a drop and no pickup.
//
// GET  ?action=waiting&store=          envelopes still in a store (from close-outs)
// GET  ?action=list[&days=60]          pickups + what is still in each store
// GET  ?action=guide                   signed link to the how-to video
// POST {action:"read_slip", image}                     read a bank deposit slip
// POST {action:"submit", store, picked_up_on, ...}     record a pickup
// POST {action:"statement_checked", id}                admin: both show on the statement
// POST {action:"review", id, note}                     admin: mark reviewed
// POST {action:"delete", id}                           admin: remove, un-link its close-outs
//
// Who: admins and the Advanced Repair Manager see all stores; another manager
// sees their own store (the same rule as Cash & Controls). Review, the
// statement tick and delete are admins only. Failures are loud (rule 3).
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { AI_MODEL, isMissingTable } from "@/lib/constants";
import { indyToday } from "@/lib/review-bonus";
import { callerDuties } from "@/lib/duties-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

var STORES = ["fishers", "bloomington", "indianapolis"];
var BUCKET = "cash-controls";
var FEATURE_START = "2026-12-02";     // close-outs began; nothing before can be matched
var MAX_AGE_DAYS = 7;                 // an envelope older than this should have been picked up
var CENT = 0.005;

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function num(v) {
  if (v === null || v === undefined || v === "") return null;
  var n = Number(String(v).replace(/[$,\s]/g, ""));
  return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
function r2(n) { return Math.round(n * 100) / 100; }
function text(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max || 200) : null; }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000); }
function usd(n) { return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function nice(ymd) { return ymd ? new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "?"; }
function isDay(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")); }
function sameName(a, b) { return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase(); }

async function who(request, roles) {
  var g = await requireAuth(request, { requiredRoles: roles || ["admin", "manager"] });
  if (!g.authorized) return { response: g.response };
  var scope = null;
  if (g.result.role !== "admin") {
    var d = await callerDuties(supabase, g.result);
    scope = d.duties.indexOf("advanced_repair_manager") >= 0 ? null : (d.store || "");
  }
  return { g: g, scope: scope, name: g.result.name || g.result.email };
}
function inScope(scope, store) { return scope === null || scope === store; }

async function signed(path) {
  if (!path) return null;
  var r = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return r.data ? r.data.signedUrl : null;
}
async function upload(store, day, kind, image) {
  if (!image || !image.data) return null;
  var mt = image.media_type || "image/jpeg";
  var ext = /pdf/.test(mt) ? "pdf" : /png/.test(mt) ? "png" : /webp/.test(mt) ? "webp" : "jpg";
  var path = "pickups/" + store + "/" + day + "/" + kind + "-" + Date.now() + "-" + Math.floor(Math.random() * 1000) + "." + ext;
  var buf = Buffer.from(image.data, "base64");
  if (buf.length > 10 * 1024 * 1024) throw new Error("The " + kind + " photo is over 10 MB.");
  var up = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: mt, upsert: false });
  if (up.error) throw new Error("Could not save the " + kind + " photo: " + up.error.message);
  return path;
}

// Close-outs with a drop that no pickup has taken yet.
async function stillInStore(store, upTo) {
  var q = supabase.from("cash_closeouts").select("id, store, business_date, closed_by, envelope_amount, status")
    .gte("business_date", FEATURE_START).is("pickup_id", null).gt("envelope_amount", 0)
    .order("business_date", { ascending: true });
  if (store) q = q.eq("store", store);
  if (upTo) q = q.lte("business_date", upTo);
  var r = await q;
  if (r.error) throw r.error;
  return r.data || [];
}

// The checks, one place. Returns { envelopes (each with .check), flags[] }.
function judge(p) {
  var flags = [];
  var envs = p.envelopes.map(function (e) {
    var check = "matches";
    if (!e.closeout_id) check = "log_only";
    else if (Math.abs((e.counted || 0) - (e.closeout_amount || 0)) > CENT || (e.on_log != null && Math.abs(e.on_log - e.counted) > CENT)) check = "amount_differs";
    else if (e.log_name && !sameName(e.log_name, e.dropped_by)) check = "name_differs";
    return Object.assign({}, e, { check: check });
  });
  envs.forEach(function (e) {
    var label = nice(e.business_date) + " " + usd(e.counted || 0);
    if (e.check === "log_only") flags.push(label + ": no close-out that night — only the paper log says this envelope existed.");
    if (e.check === "amount_differs") flags.push(label + ": counted " + usd(e.counted || 0) + ", close-out says " + usd(e.closeout_amount || 0) + (e.on_log != null ? ", log says " + usd(e.on_log) : "") + ".");
    if (e.check === "name_differs") flags.push(label + ": the log reads " + e.log_name + "; the close-out says " + e.dropped_by + ".");
  });
  var counted = r2(envs.reduce(function (a, e) { return a + (e.counted || 0); }, 0));
  if (p.slip_amount == null) flags.push("No bank slip amount.");
  else if (Math.abs(p.slip_amount - counted) > CENT) flags.push("Counted " + usd(counted) + " but the bank slip says " + usd(p.slip_amount) + ".");
  if (!p.slip_photo) flags.push("No photo of the bank slip.");
  if (!p.log_photos) flags.push("No photo of the cash log.");
  if (!p.witness) flags.push("No witness initialled the count.");
  p.left_behind.forEach(function (c) { flags.push("Left in the store: " + nice(c.business_date) + " " + usd(c.envelope_amount) + " (" + c.closed_by + ") was not picked up."); });
  var oldest = envs.reduce(function (a, e) { return !a || e.business_date < a ? e.business_date : a; }, null);
  if (oldest && daysBetween(oldest, p.picked_up_on) > MAX_AGE_DAYS) flags.push("Oldest envelope (" + nice(oldest) + ") sat in the store " + daysBetween(oldest, p.picked_up_on) + " days — pick up within " + MAX_AGE_DAYS + ".");
  return { envelopes: envs, flags: flags, counted: counted };
}

var SLIP_PROMPT = 'This is a photo of a bank deposit receipt or deposit slip. Read it exactly; never guess. Return ONLY JSON, no markdown:\n' +
  '{"bank": "bank name or null", "branch": "branch name or null", "date": "YYYY-MM-DD or null", "time": "HH:MM or null", ' +
  '"amount": 0.00, "transaction": "transaction or reference number, or null", "cash_amount": 0.00 or null, "store_written": "any store name handwritten on it, or null", "notes": "anything unclear"}\n' +
  'Do NOT return any account number, even partly. Use null for anything you cannot read.';

async function readImage(image, prompt) {
  var apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured");
  var res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: AI_MODEL, max_tokens: 600, messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: image.media_type || "image/jpeg", data: image.data } },
      { type: "text", text: prompt },
    ] }] }),
  });
  if (!res.ok) { var t = await res.text(); console.error("[cash-pickups] slip read", res.status, t.slice(0, 300)); throw new Error("Could not read the slip (" + res.status + "). Type the amount in instead."); }
  var out = await res.json();
  var s = (out.content || []).filter(function (c) { return c.type === "text"; }).map(function (c) { return c.text; }).join("").trim();
  var m = s.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Could not read the slip. Type the amount in instead.");
  return JSON.parse(m[0]);
}

export async function GET(request) {
  var sp = new URL(request.url).searchParams;
  var action = sp.get("action") || "list";
  var a = await who(request);
  if (a.response) return a.response;
  try {
    if (action === "guide") {
      var out = {};
      for (var k of ["pickup", "pickup-review"]) {
        var path = "_guide/" + k + ".mp4";
        var pl = await supabase.storage.from(BUCKET).createSignedUrl(path, 6 * 3600);
        var dl = await supabase.storage.from(BUCKET).createSignedUrl(path, 6 * 3600, { download: k + ".mp4" });
        out[k] = pl.data ? { play: pl.data.signedUrl, download: dl.data ? dl.data.signedUrl : null } : null;
      }
      return json({ success: true, videos: out });
    }

    if (action === "waiting") {
      var store = sp.get("store");
      if (STORES.indexOf(store) < 0) return json({ success: false, error: "Pick a store." }, 400);
      if (!inScope(a.scope, store)) return json({ success: false, error: "That store is not yours." }, 403);
      var w = await stillInStore(store, null);
      var today = indyToday();
      return json({ success: true, store: store, today: today, max_age_days: MAX_AGE_DAYS, feature_start: FEATURE_START,
        envelopes: w.map(function (c) { return Object.assign({}, c, { age_days: daysBetween(c.business_date, today) }); }) });
    }

    if (action === "list") {
      var days = Math.min(Math.max(parseInt(sp.get("days") || "60", 10) || 60, 7), 400);
      var since = addDays(indyToday(), -days);
      var q = supabase.from("cash_pickups").select("*").gte("picked_up_on", since).order("picked_up_on", { ascending: false }).order("id", { ascending: false });
      if (a.scope !== null) q = q.eq("store", a.scope || "~none~");
      var r = await q;
      if (r.error) { if (isMissingTable(r.error)) return json({ success: true, not_configured: true }); throw r.error; }
      var rows = r.data || [];
      for (var i = 0; i < rows.length; i++) {
        var ex = rows[i].extracted || {};
        rows[i].log_photo_urls = [];
        for (var j = 0; j < (ex.log_photo_paths || []).length; j++) rows[i].log_photo_urls.push(await signed(ex.log_photo_paths[j]));
        rows[i].slip_url = await signed(rows[i].deposit_slip_path);
      }
      var waiting = await stillInStore(a.scope === null ? null : (a.scope || "~none~"), null);
      var today2 = indyToday();
      var byStore = {};
      STORES.forEach(function (s) { if (inScope(a.scope, s)) byStore[s] = { store: s, count: 0, amount: 0, oldest: null, oldest_days: null, overdue: false, envelopes: [] }; });
      waiting.forEach(function (c) {
        var b = byStore[c.store]; if (!b) return;
        b.count++; b.amount = r2(b.amount + Number(c.envelope_amount));
        if (!b.oldest || c.business_date < b.oldest) b.oldest = c.business_date;
        b.envelopes.push({ business_date: c.business_date, closed_by: c.closed_by, amount: Number(c.envelope_amount) });
      });
      Object.keys(byStore).forEach(function (s) { var b = byStore[s]; if (b.oldest) { b.oldest_days = daysBetween(b.oldest, today2); b.overdue = b.oldest_days > MAX_AGE_DAYS; } });
      return json({ success: true, today: today2, days: days, max_age_days: MAX_AGE_DAYS, feature_start: FEATURE_START,
        is_admin: a.g.result.role === "admin", pickups: rows, in_store: STORES.map(function (s) { return byStore[s]; }).filter(Boolean) });
    }
    return json({ success: false, error: "unknown action: " + action }, 400);
  } catch (e) {
    if (isMissingTable(e)) return json({ success: true, not_configured: true });
    console.error("[cash-pickups] GET", action, e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST(request) {
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
  var act = body && body.action;
  var a = await who(request);
  if (a.response) return a.response;
  var isAdmin = a.g.result.role === "admin";
  try {
    if (act === "read_slip") {
      if (!body.image || !body.image.data) return json({ success: false, error: "No photo attached." }, 400);
      var x = await readImage(body.image, SLIP_PROMPT);
      var amt = typeof x.amount === "number" ? x.amount : num(x.amount);
      return json({ success: true, slip: { bank: x.bank || null, branch: x.branch || null, date: isDay(x.date) ? x.date : null, time: x.time || null,
        amount: amt != null && !isNaN(amt) ? amt : null, transaction: x.transaction ? String(x.transaction).slice(0, 40) : null, store_written: x.store_written || null, notes: x.notes || null } });
    }

    if (act === "submit") {
      var store = body.store;
      if (STORES.indexOf(store) < 0) return json({ success: false, error: "Pick a store." }, 400);
      if (!inScope(a.scope, store)) return json({ success: false, error: "That store is not yours." }, 403);
      var day = isDay(body.picked_up_on) ? body.picked_up_on : indyToday();
      if (day > indyToday()) return json({ success: false, error: "The pickup date is in the future." }, 400);
      var raw = Array.isArray(body.envelopes) ? body.envelopes : [];
      if (!raw.length) return json({ success: false, error: "No envelopes counted." }, 400);
      // The close-outs this pickup claims, re-read from the database -- never the
      // browser's copy of what they said.
      var ids = raw.map(function (e) { return parseInt(e.closeout_id, 10); }).filter(function (n) { return n > 0; });
      var co = {};
      if (ids.length) {
        var cr = await supabase.from("cash_closeouts").select("id, store, business_date, closed_by, envelope_amount, pickup_id").in("id", ids);
        if (cr.error) throw cr.error;
        (cr.data || []).forEach(function (c) { co[c.id] = c; });
      }
      var envs = [];
      for (var i = 0; i < raw.length; i++) {
        var e = raw[i];
        var counted = num(e.counted);
        if (counted == null || isNaN(counted) || counted < 0) return json({ success: false, error: "Every envelope needs the amount you counted." }, 400);
        var c = e.closeout_id ? co[parseInt(e.closeout_id, 10)] : null;
        if (e.closeout_id && !c) return json({ success: false, error: "A close-out on this pickup no longer exists. Reload and try again." }, 409);
        if (c && c.store !== store) return json({ success: false, error: "A close-out from another store is on this pickup." }, 400);
        if (c && c.pickup_id) return json({ success: false, error: c.business_date + " was already picked up on another pickup." }, 409);
        var onLog = num(e.on_log);
        envs.push({
          closeout_id: c ? c.id : null,
          business_date: c ? c.business_date : (isDay(e.business_date) ? e.business_date : null),
          dropped_by: c ? c.closed_by : text(e.dropped_by, 80),
          closeout_amount: c ? Number(c.envelope_amount) : null,
          on_log: onLog == null || isNaN(onLog) ? counted : onLog,
          counted: counted,
          log_name: text(e.log_name, 80),
          note: text(e.note, 300),
        });
        if (!envs[envs.length - 1].business_date) return json({ success: false, error: "An envelope not on the close-outs needs its date." }, 400);
      }
      var slipAmt = num(body.slip && body.slip.amount);
      var logPhotos = Array.isArray(body.log_photos) ? body.log_photos.filter(function (p) { return p && p.data; }).slice(0, 4) : [];
      var takenIds = envs.map(function (x) { return x.closeout_id; }).filter(Boolean);
      var left = (await stillInStore(store, day)).filter(function (c2) { return takenIds.indexOf(c2.id) < 0 && c2.business_date < day; });
      var j = judge({ envelopes: envs, slip_amount: slipAmt == null || isNaN(slipAmt) ? null : slipAmt, slip_photo: !!(body.slip_photo && body.slip_photo.data),
        log_photos: logPhotos.length > 0, witness: text(body.witness, 12), left_behind: left, picked_up_on: day });

      var logPaths = [];
      for (var k = 0; k < logPhotos.length; k++) logPaths.push(await upload(store, day, "log", logPhotos[k]));
      var slipPath = await upload(store, day, "slip", body.slip_photo);
      var dates = j.envelopes.map(function (x) { return x.business_date; }).sort();
      var row = {
        store: store, picked_up_on: day, period_from: dates[0], period_to: dates[dates.length - 1],
        picked_up_by: text(body.picked_up_by, 80) || a.name,
        envelopes_expected: r2(j.envelopes.reduce(function (s2, x) { return s2 + (x.closeout_amount || 0); }, 0)),
        envelopes_counted: j.counted,
        bank_deposit_amount: slipAmt == null || isNaN(slipAmt) ? null : slipAmt,
        deposit_slip_ref: text(body.slip && body.slip.transaction, 40),
        deposit_slip_path: slipPath,
        extracted: {
          envelopes: j.envelopes, log_photo_paths: logPaths, witness: text(body.witness, 12), flags: j.flags,
          slip: { bank: text(body.slip && body.slip.bank, 60), branch: text(body.slip && body.slip.branch, 80), date: body.slip && isDay(body.slip.date) ? body.slip.date : null, time: text(body.slip && body.slip.time, 10), read: !!(body.slip && body.slip.read) },
          entered_by: a.name, entered_email: a.g.result.email, source: text(body.source, 40) || "app",
        },
        note: text(body.note, 1000),
        status: j.flags.length ? "flagged" : "ok",
      };
      var ins = await supabase.from("cash_pickups").insert(row).select("*").single();
      if (ins.error) {
        var rm = logPaths.concat(slipPath ? [slipPath] : []).filter(Boolean);
        if (rm.length) await supabase.storage.from(BUCKET).remove(rm);
        throw new Error(ins.error.message);
      }
      if (takenIds.length) {
        var lk = await supabase.from("cash_closeouts").update({ pickup_id: ins.data.id }).in("id", takenIds).is("pickup_id", null).select("id");
        if (lk.error) throw new Error("The pickup was saved but its close-outs were not linked: " + lk.error.message);
        if ((lk.data || []).length !== takenIds.length) console.error("[cash-pickups] linked", (lk.data || []).length, "of", takenIds.length);
      }
      return json({ success: true, pickup: ins.data, flags: j.flags });
    }

    if (act === "statement_checked" || act === "review" || act === "delete") {
      if (!isAdmin) return json({ success: false, error: "Admins only." }, 403);
      var id = parseInt(body.id, 10);
      var cur = await supabase.from("cash_pickups").select("*").eq("id", id).maybeSingle();
      if (cur.error) throw cur.error;
      if (!cur.data) return json({ success: false, error: "No such pickup." }, 404);
      var ex = Object.assign({}, cur.data.extracted || {});
      if (act === "statement_checked") {
        ex.statement = body.undo ? null : { by: a.name, at: new Date().toISOString() };
        var u1 = await supabase.from("cash_pickups").update({ extracted: ex }).eq("id", id).select("*").single();
        if (u1.error) throw u1.error;
        return json({ success: true, pickup: u1.data });
      }
      if (act === "review") {
        var note = text(body.note, 1000);
        if (cur.data.status === "flagged" && !note) return json({ success: false, error: "Say what happened with the flagged items — the note is the record." }, 400);
        ex.review = { by: a.name, at: new Date().toISOString(), note: note };
        var u2 = await supabase.from("cash_pickups").update({ extracted: ex, status: "reviewed" }).eq("id", id).select("*").single();
        if (u2.error) throw u2.error;
        return json({ success: true, pickup: u2.data });
      }
      var un = await supabase.from("cash_closeouts").update({ pickup_id: null }).eq("pickup_id", id);
      if (un.error) throw un.error;
      var del = await supabase.from("cash_pickups").delete().eq("id", id);
      if (del.error) throw del.error;
      var paths = (ex.log_photo_paths || []).concat(cur.data.deposit_slip_path ? [cur.data.deposit_slip_path] : []).filter(Boolean);
      if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
      return json({ success: true });
    }
    return json({ success: false, error: "unknown action: " + act }, 400);
  } catch (e) {
    var bad = /must|needs|Pick|No /.test(e.message);
    if (!bad) console.error("[cash-pickups] POST", act, e.message);
    return json({ success: false, error: e.message }, bad ? 400 : 500);
  }
}
