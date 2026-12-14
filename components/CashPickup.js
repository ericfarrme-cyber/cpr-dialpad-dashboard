'use client';
// /closeout/pickup -- recording a cash pickup and bank deposit (Eric, 2026-12-14).
// Phone-first: Matt does it at the store and at the bank. One store at a time:
//   1. photo of the cash log page(s), before taking the envelopes
//   2. count each envelope against the close-outs (pre-filled), the person on
//      shift initials the count, add any envelope that is not on a close-out
//   3. deposit, then photo of the bank slip (the amount is read off it)
//   4. check and send
// Rules and flags: app/api/dialpad/cash-pickups/route.js.
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";

var STORES = ["fishers", "bloomington", "indianapolis"];
var LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };
function money(n) { return n == null || !isFinite(Number(n)) ? "—" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function day(ymd) { return ymd ? new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "—"; }
function today() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function n(v) { var x = Number(String(v == null ? "" : v).replace(/[$,\s]/g, "")); return v === "" || v == null || !isFinite(x) ? null : Math.round(x * 100) / 100; }
// Phone photos are 2-4 MB; Vercel refuses a request over 4.5 MB, and a pickup
// sends a log photo AND a slip photo. Shrink to 1600 px on the long side as a
// JPEG (still easily readable) before sending.
var MAX_SIDE = 1600;
function toB64(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onerror = function () { rej(new Error("Could not read the photo.")); };
    fr.onload = function () {
      var src = String(fr.result);
      var img = new Image();
      img.onerror = function () { rej(new Error("That file is not a photo this page can read.")); };
      img.onload = function () {
        var k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL("image/jpeg", 0.85);
        res({ data: out.slice(out.indexOf(",") + 1), media_type: "image/jpeg", name: file.name, preview: out });
      };
      img.src = src;
    };
    fr.readAsDataURL(file);
  });
}

var card = { background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 14, padding: 16, display: "grid", gap: 12 };
var h2 = { margin: 0, fontSize: 16, fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 10 };
var sub = { fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.45 };
var inp = { width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-input, var(--bg-card-inner))", color: "var(--text-primary)", fontSize: 15, fontFamily: "inherit" };
var btn = { minHeight: 44, padding: "0 16px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
var CSS = "@keyframes pk-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.pk-in{animation:pk-in .35s both}";

function Step({ num, done, title, children, delay }) {
  return (
    <section className="pk-in" style={Object.assign({}, card, { animationDelay: (delay || 0) + "ms", borderColor: done ? "color-mix(in srgb, var(--green) 45%, transparent)" : "var(--border-light)" })}>
      <h2 style={h2}>
        <span style={{ width: 26, height: 26, borderRadius: 26, display: "grid", placeItems: "center", fontSize: 13, background: done ? "var(--green)" : "var(--purple)", color: "#fff", flex: "none" }}>{done ? "✓" : num}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function CashPickup() {
  var auth = useAuth();
  var [store, setStore] = useState(null);
  var [date, setDate] = useState(today());
  var [by, setBy] = useState((auth && auth.userInfo && auth.userInfo.name) || "");
  var [waiting, setWaiting] = useState(null);
  var [err, setErr] = useState(null);
  var [logs, setLogs] = useState([]);
  var [rows, setRows] = useState([]);
  var [extra, setExtra] = useState([]);
  var [witness, setWitness] = useState("");
  var [slipPhoto, setSlipPhoto] = useState(null);
  var [slip, setSlip] = useState({ amount: "", transaction: "", bank: "", branch: "", date: "", time: "", read: false });
  var [reading, setReading] = useState(false);
  var [note, setNote] = useState("");
  var [busy, setBusy] = useState(false);
  var [done, setDone] = useState(null);

  var load = useCallback(async function (s) {
    setErr(null); setWaiting(null);
    try {
      var r = await auth.authFetch("/api/dialpad/cash-pickups?action=waiting&store=" + s);
      var j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setWaiting(j);
      setRows(j.envelopes.map(function (c) { return { closeout_id: c.id, business_date: c.business_date, dropped_by: c.closed_by, closeout_amount: Number(c.envelope_amount), age_days: c.age_days, state: null, counted: "", on_log: "", log_name: "", note: "" }; }));
    } catch (e) { setErr(e.message); }
  }, [auth]);
  useEffect(function () { if (store) load(store); }, [store, load]);
  useEffect(function () { if (!by && auth && auth.userInfo && auth.userInfo.name) setBy(auth.userInfo.name); }, [auth, by]);

  function setRow(i, patch) { setRows(rows.map(function (r, k) { return k === i ? Object.assign({}, r, patch) : r; })); }
  function setX(i, patch) { setExtra(extra.map(function (r, k) { return k === i ? Object.assign({}, r, patch) : r; })); }

  async function addLog(files) {
    var out = logs.slice();
    for (var i = 0; i < files.length && out.length < 4; i++) out.push(await toB64(files[i]));
    setLogs(out);
  }
  async function chooseSlip(file) {
    if (!file) return;
    var b = await toB64(file);
    setSlipPhoto(b); setReading(true); setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/cash-pickups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "read_slip", image: { data: b.data, media_type: b.media_type } }) });
      var j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      var x = j.slip;
      setSlip({ amount: x.amount != null ? String(x.amount) : "", transaction: x.transaction || "", bank: x.bank || "", branch: x.branch || "", date: x.date || "", time: x.time || "", read: true, notes: x.notes, store_written: x.store_written });
    } catch (e) { setErr(e.message); }
    setReading(false);
  }

  var counted = rows.filter(function (r) { return r.state; }).length;
  var all = rows.map(function (r) { return r.state === "match" ? r.closeout_amount : n(r.counted); })
    .concat(extra.map(function (x) { return n(x.counted); }));
  var total = Math.round(all.reduce(function (a, v) { return a + (v || 0); }, 0) * 100) / 100;
  var slipN = n(slip.amount);
  var rowsDone = rows.length > 0 ? counted === rows.length && rows.every(function (r) { return r.state !== "diff" || n(r.counted) != null; }) : extra.length > 0;
  // No witness is flagged, not blocked: a pickup with nobody else in the store
  // still has to be recorded truthfully (Eric reviews the flag).
  var step2Done = rowsDone && extra.every(function (x) { return x.business_date && n(x.counted) != null; });
  var ready = store && logs.length && step2Done && slipPhoto && slipN != null;
  var problems = [];
  if (slipN != null && Math.abs(slipN - total) > 0.005) problems.push("Counted " + money(total) + " but the slip says " + money(slipN) + ".");
  rows.forEach(function (r) {
    if (r.state !== "diff") return;
    var c2 = n(r.counted);
    if (c2 != null && Math.abs(c2 - r.closeout_amount) > 0.005) problems.push(day(r.business_date) + ": counted " + money(c2) + ", close-out says " + money(r.closeout_amount) + ".");
    else if (r.log_name && r.log_name.trim().toLowerCase() !== String(r.dropped_by || "").toLowerCase()) problems.push(day(r.business_date) + ": the log reads " + r.log_name + "; the close-out says " + r.dropped_by + ".");
  });
  extra.forEach(function (x) { if (x.business_date) problems.push(day(x.business_date) + ": not on any close-out."); });
  var ages = rows.map(function (r) { return r.age_days; }).concat(extra.filter(function (x) { return x.business_date; }).map(function (x) { return Math.round((new Date(date + "T12:00:00Z") - new Date(x.business_date + "T12:00:00Z")) / 86400000); }));
  var oldestAge = ages.length ? Math.max.apply(null, ages) : 0;
  if (waiting && oldestAge > waiting.max_age_days) problems.push("Oldest envelope is " + oldestAge + " days old — pick up within " + waiting.max_age_days + ".");
  if (!witness.trim()) problems.push("Nobody initialled the count.");

  async function submit() {
    setBusy(true); setErr(null);
    try {
      var envs = rows.map(function (r) { return { closeout_id: r.closeout_id, counted: r.state === "match" ? r.closeout_amount : n(r.counted), on_log: r.on_log === "" ? null : n(r.on_log), log_name: r.log_name, note: r.note }; })
        .concat(extra.map(function (x) { return { closeout_id: null, business_date: x.business_date, dropped_by: x.dropped_by, counted: n(x.counted), on_log: n(x.counted), note: x.note }; }));
      var r = await auth.authFetch("/api/dialpad/cash-pickups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        action: "submit", store: store, picked_up_on: date, picked_up_by: by, envelopes: envs, witness: witness,
        log_photos: logs.map(function (l) { return { data: l.data, media_type: l.media_type }; }),
        slip_photo: { data: slipPhoto.data, media_type: slipPhoto.media_type }, slip: slip, note: note,
      }) });
      var j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setDone(j);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  function reset() { setStore(null); setDone(null); setLogs([]); setRows([]); setExtra([]); setWitness(""); setSlipPhoto(null); setSlip({ amount: "", transaction: "", bank: "", branch: "", date: "", time: "", read: false }); setNote(""); }

  if (done) {
    var fl = done.flags || [];
    return (
      <div style={{ maxWidth: 560, margin: "0 auto", padding: 16, display: "grid", gap: 14 }}>
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
        <section className="pk-in" style={Object.assign({}, card, { borderColor: fl.length ? "color-mix(in srgb, var(--orange) 50%, transparent)" : "color-mix(in srgb, var(--green) 50%, transparent)" })}>
          <h2 style={h2}>{fl.length ? "Saved — " + fl.length + " thing" + (fl.length > 1 ? "s" : "") + " for Eric to look at" : "Saved — everything matches"}</h2>
          <div style={sub}>{LABEL[done.pickup.store]} · {money(done.pickup.envelopes_counted)} counted · slip {money(done.pickup.bank_deposit_amount)}</div>
          {fl.map(function (f, i) { return <div key={i} style={{ fontSize: 13.5, color: "var(--text-body, var(--text-primary))" }}>• {f}</div>; })}
          <button onClick={reset} style={Object.assign({}, btn, { background: "var(--purple)", color: "#fff", border: "none" })}>Record the next store</button>
        </section>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: 16, display: "grid", gap: 14 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="pk-in">
        <div style={{ fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--text-secondary)", fontWeight: 700 }}>Cash pickup &amp; deposit</div>
        <h1 style={{ margin: "4px 0 2px", fontSize: 24, fontWeight: 800, color: "var(--text-primary)" }}>{store ? LABEL[store] + " pickup" : "Which store?"}</h1>
        <div style={sub}>One store at a time — each store gets its own bank slip.</div>
      </div>

      <div className="pk-in" role="radiogroup" aria-label="Store" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        {STORES.map(function (s) {
          var on = store === s;
          return <button key={s} role="radio" aria-checked={on} onClick={function () { setStore(s); setExtra([]); }} style={Object.assign({}, btn, { borderColor: on ? COLOR[s] : "var(--border)", background: on ? "color-mix(in srgb, " + COLOR[s] + " 16%, transparent)" : "var(--bg-card)", color: on ? COLOR[s] : "var(--text-secondary)" })}>{LABEL[s]}</button>;
        })}
      </div>

      {store && (
        <div className="pk-in" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 700, display: "grid", gap: 4 }}>Picked up on<input type="date" max={today()} value={date} onChange={function (e) { setDate(e.target.value); }} style={inp} /></label>
          <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 700, display: "grid", gap: 4 }}>Picked up by<input value={by} onChange={function (e) { setBy(e.target.value); }} style={inp} /></label>
        </div>
      )}
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 13.5 }}>{err}</div>}

      {store && !waiting && !err && <div style={sub}>Loading the envelopes from {LABEL[store]}'s close-outs…</div>}

      {store && waiting && (
        <>
          <Step num={1} done={logs.length > 0} title="Photo of the cash log" delay={40}>
            <div style={sub}>Before you take anything: tick and initial each envelope you are taking on the log, then photograph the whole page.</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {logs.map(function (l, i) { return <img key={i} src={l.preview} alt={"Cash log photo " + (i + 1)} style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)" }} />; })}
              {logs.length < 4 && <label style={Object.assign({}, btn, { display: "inline-flex", alignItems: "center", color: "var(--cyan)" })}>{logs.length ? "＋ Another page" : "＋ Take photo"}<input type="file" accept="image/*" capture="environment" multiple style={{ display: "none" }} onChange={function (e) { addLog(Array.from(e.target.files || [])); }} /></label>}
            </div>
          </Step>

          <Step num={2} done={step2Done} title="Count each envelope" delay={80}>
            <div style={sub}>{rows.length ? "These are the envelopes the closers dropped, from the nightly close-outs. Count each one. Tap ✓ if it matches." : "No close-out has a drop waiting at " + LABEL[store] + ". Add any envelope you find below."}</div>
            <div style={{ display: "grid", gap: 6 }}>
              {rows.map(function (r, i) {
                var c = r.state === "match" ? "var(--green)" : r.state === "diff" ? "var(--orange)" : "var(--border)";
                return (
                  <div key={r.closeout_id} style={{ border: "1px solid " + c, borderRadius: 10, padding: "8px 10px", display: "grid", gap: 8, background: r.state === "match" ? "color-mix(in srgb, var(--green) 8%, transparent)" : "transparent" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: 14 }}>{day(r.business_date)} · {money(r.closeout_amount)}</div>
                        <div style={{ fontSize: 12, color: r.age_days > waiting.max_age_days ? "var(--orange)" : "var(--text-secondary)" }}>{r.dropped_by}{r.age_days > waiting.max_age_days ? " · " + r.age_days + " days old" : ""}</div>
                      </div>
                      <button aria-label={"Matches " + money(r.closeout_amount)} onClick={function () { setRow(i, { state: r.state === "match" ? null : "match" }); }} style={Object.assign({}, btn, { padding: "0 14px", borderColor: r.state === "match" ? "var(--green)" : "var(--border)", color: r.state === "match" ? "var(--green)" : "var(--text-primary)" })}>✓</button>
                      <button onClick={function () { setRow(i, { state: r.state === "diff" ? null : "diff" }); }} style={Object.assign({}, btn, { padding: "0 12px", fontSize: 12.5, borderColor: r.state === "diff" ? "var(--orange)" : "var(--border)", color: r.state === "diff" ? "var(--orange)" : "var(--text-secondary)" })}>Different</button>
                    </div>
                    {r.state === "diff" && (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        <input aria-label="Counted" inputMode="decimal" placeholder="You counted $" value={r.counted} onChange={function (e) { setRow(i, { counted: e.target.value }); }} style={inp} />
                        <input aria-label="On the log" inputMode="decimal" placeholder="Log says $" value={r.on_log} onChange={function (e) { setRow(i, { on_log: e.target.value }); }} style={inp} />
                        <input aria-label="Name on the log" placeholder="Name/initials on the log" value={r.log_name} onChange={function (e) { setRow(i, { log_name: e.target.value }); }} style={Object.assign({}, inp, { gridColumn: "1 / -1" })} />
                        <input aria-label="Note" placeholder="What happened?" value={r.note} onChange={function (e) { setRow(i, { note: e.target.value }); }} style={Object.assign({}, inp, { gridColumn: "1 / -1" })} />
                      </div>
                    )}
                  </div>
                );
              })}
              {extra.map(function (x, i) {
                return (
                  <div key={"x" + i} style={{ border: "1px dashed var(--orange)", borderRadius: 10, padding: 10, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    <div style={{ gridColumn: "1 / -1", fontSize: 12.5, color: "var(--orange)", fontWeight: 700 }}>Envelope not on any close-out</div>
                    <input aria-label="Date on the envelope" type="date" value={x.business_date} onChange={function (e) { setX(i, { business_date: e.target.value }); }} style={inp} />
                    <input aria-label="Amount counted" inputMode="decimal" placeholder="Counted $" value={x.counted} onChange={function (e) { setX(i, { counted: e.target.value }); }} style={inp} />
                    <input aria-label="Name on the log" placeholder="Name on the log" value={x.dropped_by} onChange={function (e) { setX(i, { dropped_by: e.target.value }); }} style={Object.assign({}, inp, { gridColumn: "1 / -1" })} />
                  </div>
                );
              })}
              <button onClick={function () { setExtra(extra.concat([{ business_date: "", counted: "", dropped_by: "", note: "" }])); }} style={Object.assign({}, btn, { color: "var(--text-secondary)" })}>＋ Envelope not listed</button>
            </div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 700, display: "grid", gap: 4 }}>Initials of the person on shift who watched you count
              <input value={witness} onChange={function (e) { setWitness(e.target.value.toUpperCase().slice(0, 6)); }} placeholder="e.g. ST" style={inp} />
            </label>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, color: "var(--text-primary)", fontWeight: 700 }}><span>{counted} of {rows.length} counted{extra.length ? " + " + extra.length + " extra" : ""}</span><span>{money(total)}</span></div>
          </Step>

          <Step num={3} done={!!slipPhoto && slipN != null} title="Deposit, then photo of the bank slip" delay={120}>
            <div style={sub}>Deposit {LABEL[store]} on its own slip. Write "{LABEL[store]}" on the receipt and photograph it.</div>
            <label style={Object.assign({}, btn, { display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--cyan)" })}>{slipPhoto ? "Slip photo ✓ — retake" : "＋ Photo of the bank slip"}<input type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={function (e) { chooseSlip(e.target.files && e.target.files[0]); }} /></label>
            {reading && <div style={sub}>Reading the slip…</div>}
            {slipPhoto && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 700, display: "grid", gap: 4 }}>Deposit amount<input inputMode="decimal" value={slip.amount} onChange={function (e) { setSlip(Object.assign({}, slip, { amount: e.target.value })); }} style={inp} /></label>
                <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 700, display: "grid", gap: 4 }}>Transaction #<input value={slip.transaction} onChange={function (e) { setSlip(Object.assign({}, slip, { transaction: e.target.value })); }} style={inp} /></label>
                {slip.read && <div style={{ gridColumn: "1 / -1", fontSize: 12, color: "var(--text-secondary)" }}>Read from the photo{slip.branch ? " · " + slip.branch : ""}{slip.time ? " · " + slip.time : ""}{slip.store_written && slip.store_written.toLowerCase().indexOf(LABEL[store].toLowerCase().slice(0, 4)) < 0 ? " · ⚠ slip says “" + slip.store_written + "”" : ""}. Check the amount.</div>}
              </div>
            )}
          </Step>

          <Step num={4} done={false} title="Check and send" delay={160}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, textAlign: "center" }}>
              {[["Close-outs", rows.reduce(function (a, r) { return a + r.closeout_amount; }, 0)], ["You counted", total], ["Bank slip", slipN]].map(function (t) {
                return <div key={t[0]} style={{ background: "var(--bg-card-inner)", borderRadius: 10, padding: "10px 6px" }}><div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>{t[0]}</div><div style={{ fontSize: 17, fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{money(t[1])}</div></div>;
              })}
            </div>
            {problems.length > 0 ? (
              <div style={{ display: "grid", gap: 4, fontSize: 13, color: "var(--orange)" }}>{problems.map(function (p, i) { return <div key={i}>• {p}</div>; })}<div style={{ color: "var(--text-secondary)" }}>You can still send it — Eric sees these and you add a note.</div></div>
            ) : ready ? <div style={{ fontSize: 13.5, color: "var(--green)", fontWeight: 700 }}>Everything matches.</div> : null}
            <input aria-label="Note for Eric" placeholder="Note for Eric (optional)" value={note} onChange={function (e) { setNote(e.target.value); }} style={inp} />
            <button disabled={!ready || busy} onClick={submit} style={Object.assign({}, btn, { minHeight: 48, border: "none", background: ready ? "var(--purple)" : "var(--bg-card-inner)", color: ready ? "#fff" : "var(--text-muted)", cursor: ready ? "pointer" : "not-allowed" })}>
              {busy ? "Saving…" : ready ? "Send " + LABEL[store] + " pickup" : !logs.length ? "Add the log photo first" : !step2Done ? "Count every envelope first" : "Add the bank slip"}
            </button>
          </Step>
        </>
      )}
    </div>
  );
}
