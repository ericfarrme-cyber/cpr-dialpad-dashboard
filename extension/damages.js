// Damages sweep — reads RepairQ's Damaged report for one store and month
// Runs on cpr.repairq.io/* pages (content script). READ ONLY: it fetches RepairQ
// pages with the user's own session and keeps the result in chrome.storage; the
// dashboard imports it under the user's dashboard sign-in (bridge.js). Nothing is
// sent anywhere from here.
//
// What it reads (mapped by hand, 2026-12-30):
//   /report/inventoryUsageDetail  filter[inventoryStatus]=99 (Damaged),
//        filter[inventory_date_from/_to] (MM/DD/YYYY), filter[location][]=<id>
//        -> one row per catalog item: "Type: Name", qty, avg cost, total, View Details
//   /inventory/<catalogId>  filter[status]=99 -> that item's damaged units (newest
//        first). RepairQ lists units only for the store the session is set to,
//        which is why a sweep covers ONE store: the one RepairQ is set to.
//   /inventory/inspect/<unitId> -> Cost, Location, Notes, and the Change Log, whose
//        "Status from X to Damaged" row names who did it, when, and the ticket.
//
// RepairQ SAVES FILTERS IN THE SESSION. Every request sends the full filter set,
// and the sweep always puts the defaults back when it ends (report: Sold, all three
// stores, this month; inventory: RepairQ's own defaults), so the user's own screens
// look as they did. Requests are spaced out so RepairQ is never hammered.
(function () {
  var INV_DEFAULTS = { "filter[query]": "", "filter[serial_number]": "", "filter[item_location]": "0", "filter[location]": "0", "filter[type]": "0", "filter[manufacturer]": "0", "filter[carrier]": "0", "filter[supplier]": "0", "filter[status]": "", "filter[condition]": "", "filter[activeCatalogItem]": "0", "filter[reorderRequired]": "0", "filter[instockOnly]": "0", "filter[backorderedOnly]": "0", "filter[orderedOnly]": "0", "filter[partsOnly]": "0" };
  var STATUS_DAMAGED = "99", STATUS_SOLD = "1";
  var STORE_KEY = { "CPR Fishers": "fishers", "CPR Bloomington": "bloomington", "CPR Indianapolis": "indianapolis" };
  var MAX_UNITS_PER_LINE = 15, PAUSE_MS = 300;

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function parse(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function clean(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function money(s) { var n = parseFloat(String(s || "").replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : null; }
  function mdy(d) { return String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0") + "/" + d.getFullYear(); }
  // Every RepairQ read is bounded: one request that never answers once left a
  // sweep "running" forever, with the filters not yet put back.
  var FETCH_TIMEOUT_MS = 20000;
  async function rq(url) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, FETCH_TIMEOUT_MS);
    try { return await fetch(url, { credentials: "same-origin", signal: ctl.signal }); }
    catch (e) { if (e && e.name === "AbortError") throw new Error("RepairQ did not answer within " + (FETCH_TIMEOUT_MS / 1000) + "s for " + url.split("?")[0]); throw e; }
    finally { clearTimeout(t); }
  }
  async function get(url) {
    var r = await rq(url);
    if (!r.ok) throw new Error("RepairQ answered " + r.status + " for " + url.split("?")[0]);
    return r.text();
  }

  function setProgress(p) { try { chrome.storage.local.set({ ftDamageSweepProgress: Object.assign({ at: Date.now() }, p) }); } catch (e) {} }

  // The store RepairQ is set to, from the header's location menu.
  function currentStoreName(doc) {
    var els = (doc || document).querySelectorAll("a, span, li, button");
    for (var i = 0; i < els.length; i++) { var t = clean(els[i].textContent); if (STORE_KEY[t]) return t; }
    return null;
  }
  // A field from the unit page's detail table ("Cost" -> "$ 102.42"). Only the
  // detail-view table: the page also carries a price-check form whose "Location"
  // label sits beside a menu of every store, which a looser search reads instead.
  function field(doc, label) {
    var rows = doc.querySelectorAll("table.detail-view tr");
    for (var i = 0; i < rows.length; i++) {
      var th = rows[i].querySelector("th"), td = rows[i].querySelector("td");
      if (!th || !td || clean(th.textContent) !== label) continue;
      // Long values (Notes) are cut to "Broke while opening devic..." in the cell;
      // the whole text is on the popover link.
      var pop = td.querySelector("[data-content]");
      var v = clean(pop ? pop.getAttribute("data-content") : td.textContent);
      return v === "-" ? "" : v;
    }
    return null;
  }

  async function reportLines(period, locId) {
    var y = +period.slice(0, 4), m = +period.slice(5, 7);
    var from = new Date(y, m - 1, 1), to = new Date(y, m, 0);
    var p = new URLSearchParams({ "filter[inventoryStatus]": STATUS_DAMAGED, "filter[inventory_date_from]": mdy(from), "filter[inventory_date_to]": mdy(to) });
    p.append("filter[location][]", locId);
    var doc = parse(await get("/report/inventoryUsageDetail?" + p));
    var chosen = Array.from((doc.querySelector('[name="filter[location][]"]') || { selectedOptions: [] }).selectedOptions).map(function (o) { return o.value; });
    if (chosen.length !== 1 || chosen[0] !== locId) throw new Error("RepairQ did not filter the report to one store; nothing was saved.");
    return Array.from(doc.querySelectorAll("tr")).filter(function (r) { return /View Details/.test(r.textContent) && r.cells.length >= 4; }).map(function (r) {
      var label = clean(r.cells[0].textContent), cut = label.indexOf(": ");
      var a = Array.from(r.querySelectorAll("a")).find(function (x) { return /View Details/.test(x.textContent); });
      return { item_type: cut > 0 ? label.slice(0, cut) : null, catalog_item: cut > 0 ? label.slice(cut + 2) : label, qty: parseInt(clean(r.cells[1].textContent), 10) || 1, cost_each: money(r.cells[2].textContent), total: money(r.cells[3].textContent), href: a ? a.getAttribute("href").split("?")[0] : null };
    });
  }

  async function damagedUnits(href) {
    var doc = parse(await get(href + "?" + new URLSearchParams(Object.assign({}, INV_DEFAULTS, { "filter[status]": STATUS_DAMAGED }))));
    var seen = {}, out = [];
    Array.from(doc.querySelectorAll("a")).forEach(function (a) {
      var h = (a.getAttribute("href") || "").split("?")[0];
      if (/\/inventory\/inspect\/\d+$/.test(h) && !seen[h]) { seen[h] = 1; out.push(h); }
    });
    return out;
  }

  async function readUnit(href) {
    var html = await get(href);
    var doc = parse(html);
    var head = doc.getElementById("changelog");
    var table = head ? head.nextElementSibling : null;
    while (table && table.tagName !== "TABLE") table = table.nextElementSibling;
    if (!table) return null;
    var ev = null;
    Array.from(table.querySelectorAll("tr")).some(function (tr) {
      if (tr.cells.length < 4) return false;
      if (!/Status from .* to Damaged/i.test(clean(tr.cells[1].textContent))) return false;
      ev = { damaged_by: clean(tr.cells[0].textContent), damaged_at: clean(tr.cells[3].textContent), ticket_number: ((tr.innerHTML.match(/\/ticket\/(\d+)/) || [])[1]) || null };
      return true; // newest first
    });
    if (!ev) return null;
    return Object.assign(ev, { unit_id: (href.match(/(\d+)$/) || [])[1], cost: money(field(doc, "Cost")), location: field(doc, "Location"), note: field(doc, "Notes") || null });
  }

  function inMonth(rqTime, period) {
    var m = String(rqTime || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (!m) return false;
    var y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return y + "-" + String(m[1]).padStart(2, "0") === period;
  }

  async function restoreDefaults(anyCatalogHref, period) {
    try {
      if (anyCatalogHref) await rq(anyCatalogHref + "?" + new URLSearchParams(INV_DEFAULTS));
      var now = new Date();
      var p = new URLSearchParams({ "filter[inventoryStatus]": STATUS_SOLD, "filter[inventory_date_from]": mdy(new Date(now.getFullYear(), now.getMonth(), 1)), "filter[inventory_date_to]": mdy(now) });
      var doc = parse(await get("/report/inventoryUsageDetail"));
      Array.from((doc.querySelector('[name="filter[location][]"]') || { options: [] }).options).forEach(function (o) { p.append("filter[location][]", o.value); });
      await rq("/report/inventoryUsageDetail?" + p);
    } catch (e) { console.warn("[FT-damages] could not put RepairQ's filters back:", e); }
  }

  async function sweep(period) {
    var storeName = currentStoreName(document);
    if (!storeName) throw new Error("Couldn't tell which store RepairQ is set to. Open any RepairQ page with the store menu at the top and try again.");
    var store = STORE_KEY[storeName];
    var form = parse(await get("/report/inventoryUsageDetail"));
    var opt = Array.from((form.querySelector('[name="filter[location][]"]') || { options: [] }).options).find(function (o) { return clean(o.textContent) === storeName; });
    if (!opt) throw new Error("RepairQ's report has no location called " + storeName + ".");
    var anyHref = null;
    try {
      setProgress({ running: true, store: storeName, period: period, message: "Reading the Damaged report…" });
      var lines = await reportLines(period, opt.value);
      var items = [], untraced = [], usedUnits = {}, misses = [];
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i];
        setProgress({ running: true, store: storeName, period: period, done: i, total: lines.length, message: "Tracing " + (i + 1) + " of " + lines.length + ": " + L.catalog_item.slice(0, 60) });
        var found = [];
        if (L.href) {
          anyHref = anyHref || L.href;
          // A part RepairQ will not show is left untraced (it keeps the report's
          // cost, so the store still adds up) instead of failing the whole sweep.
          var units = [];
          try { units = await damagedUnits(L.href); } catch (e) { console.warn("[FT-damages]", e); misses.push(L.catalog_item); }
          for (var u = 0; u < units.length && u < MAX_UNITS_PER_LINE && found.length < L.qty; u++) {
            await sleep(PAUSE_MS);
            var unit = null;
            try { unit = await readUnit(units[u]); } catch (e) { console.warn("[FT-damages]", e); misses.push(L.catalog_item); continue; }
            if (!unit || usedUnits[unit.unit_id]) continue;
            if (!inMonth(unit.damaged_at, period)) continue;
            if (unit.location && /^CPR /.test(unit.location) && unit.location !== storeName) continue;
            usedUnits[unit.unit_id] = 1;
            found.push(Object.assign(unit, { catalog_item: L.catalog_item, item_type: L.item_type, cost: unit.cost == null ? L.cost_each : unit.cost }));
          }
        }
        items = items.concat(found);
        if (found.length < L.qty) untraced.push({ catalog_item: L.catalog_item, item_type: L.item_type, qty: L.qty - found.length, cost_each: L.cost_each });
        await sleep(PAUSE_MS);
      }
      var total = lines.reduce(function (a, l) { return a + (l.total || 0); }, 0);
      var result = {
        id: store + "-" + period + "-" + Date.now(), status: "ready", period: period, store: store, location_name: storeName,
        report: { lines: lines.length, qty: lines.reduce(function (a, l) { return a + l.qty; }, 0), total: Math.round(total * 100) / 100 },
        items: items, untraced: untraced, lookup_failures: misses.length, swept_at: new Date().toISOString(),
        extension_version: chrome.runtime.getManifest().version,
      };
      var got = await chrome.storage.local.get("ftDamageSweeps");
      var list = (got.ftDamageSweeps || []).filter(function (x) { return !(x.store === store && x.period === period && x.status === "ready"); });
      list.unshift(result);
      await chrome.storage.local.set({ ftDamageSweeps: list.slice(0, 12) });
      setProgress({ running: false, store: storeName, period: period, ok: true, message: "Done: " + lines.length + " report lines, $" + result.report.total.toFixed(2) + ". Traced " + items.length + "; " + untraced.reduce(function (a, x) { return a + x.qty; }, 0) + " to name on the dashboard." + (misses.length ? " RepairQ did not answer " + misses.length + " lookup(s); those parts are untraced." : "") });
      return result;
    } finally {
      await restoreDefaults(anyHref, period);
    }
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg.action !== "sweep_damages") return;
    if (!/^\d{4}-\d{2}$/.test(String(msg.period || ""))) { sendResponse({ success: false, error: "Pick a month." }); return; }
    var storeName = currentStoreName(document);
    if (!storeName) { sendResponse({ success: false, error: "Couldn't tell which store RepairQ is set to. Open a RepairQ page and try again." }); return; }
    sendResponse({ success: true, started: true, store: storeName });
    sweep(msg.period).catch(function (e) {
      console.error("[FT-damages] sweep failed:", e);
      setProgress({ running: false, store: storeName, period: msg.period, ok: false, message: "Sweep failed: " + (e && e.message ? e.message : String(e)) + " Nothing was saved." });
    });
  });
})();
