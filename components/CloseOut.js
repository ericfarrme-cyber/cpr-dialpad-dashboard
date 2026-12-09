"use client";
// Nightly close-out -- the closer's screen on the store computer (/closeout).
// Paste two screenshots, check the figures, type the cash dropped in the
// envelope, submit. Off by more than $10 on cash or card flags Matt. See
// app/api/dialpad/cash-closeout/route.js for the rules.
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import RosterSelect from "@/components/RosterSelect";

var STORES = ["fishers", "bloomington", "indianapolis"];
var STORE_LABEL = { fishers: "Fishers", bloomington: "Bloomington", indianapolis: "Indianapolis" };
var STORE_COLOR = { fishers: "#E03E3E", bloomington: "#1A9E8F", indianapolis: "#D4A017" };

function todayISO() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }); }
function money(n) { return n === null || n === undefined || n === "" || !isFinite(Number(n)) ? "—" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function numOrNull(v) { if (v === "" || v === null || v === undefined) return null; var n = parseFloat(String(v).replace(/[$,\s]/g, "")); return isFinite(n) ? n : null; }
function card(extra) { return Object.assign({ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 18px" }, extra || {}); }
var label = { display: "block", fontSize: 11, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: 5 };
var input = { width: "100%", padding: "10px 12px", fontSize: 16, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontFamily: "inherit", fontVariantNumeric: "tabular-nums", boxSizing: "border-box" };

// Shrink a screenshot before it leaves the browser: a full-screen PNG can be
// several MB and the upload limit is 4.5 MB for the whole request.
function shrink(file) {
  return new Promise(function(resolve, reject) {
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function() {
      var max = 1800, w = img.width, h = img.height;
      var k = Math.min(1, max / Math.max(w, h));
      var c = document.createElement("canvas");
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      var dataUrl = c.toDataURL("image/jpeg", 0.86);
      URL.revokeObjectURL(url);
      resolve({ media_type: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl });
    };
    img.onerror = function() { URL.revokeObjectURL(url); reject(new Error("That file isn't an image.")); };
    img.src = url;
  });
}

function Drop(props) {
  // A paste target: click it, press Ctrl+V. Also takes a dropped or chosen file.
  var [focus, setFocus] = useState(false);
  function take(file) { if (file) props.onImage(file); }
  return (
    <div tabIndex={0}
      onFocus={function() { setFocus(true); }} onBlur={function() { setFocus(false); }}
      onPaste={function(e) {
        var items = (e.clipboardData && e.clipboardData.items) || [];
        for (var i = 0; i < items.length; i++) { if (items[i].type.indexOf("image") === 0) { e.preventDefault(); take(items[i].getAsFile()); return; } }
      }}
      onDragOver={function(e) { e.preventDefault(); }}
      onDrop={function(e) { e.preventDefault(); take(e.dataTransfer.files && e.dataTransfer.files[0]); }}
      style={{ border: "2px dashed " + (focus ? "var(--cyan)" : "var(--border-heavy)"), borderRadius: 10, padding: props.image ? 8 : "22px 14px",
        textAlign: "center", cursor: "pointer", background: focus ? "var(--bg-card-inner)" : "transparent", outline: "none" }}>
      {props.image ? (
        <img src={props.image.preview} alt={props.title} style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 6, display: "block", margin: "0 auto" }} />
      ) : (
        <div style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
          <b style={{ color: "var(--text-primary)" }}>Click here, then press Ctrl+V</b> to paste the screenshot
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>Take it with Windows + Shift + S. Or drop an image file here.</div>
        </div>
      )}
      <label style={{ display: "inline-block", marginTop: 8, fontSize: 11.5, color: "var(--text-muted)", cursor: "pointer", textDecoration: "underline" }}>
        {props.image ? "replace" : "or choose a file"}
        <input type="file" accept="image/*" style={{ display: "none" }} onChange={function(e) { take(e.target.files && e.target.files[0]); }} />
      </label>
    </div>
  );
}

function Step(props) {
  return (
    <div style={card({ display: "grid", gap: 12 })}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={{ width: 26, height: 26, flex: "none", borderRadius: 13, background: props.done ? "var(--green)" : "var(--bg-card-inner)",
          color: props.done ? "#fff" : "var(--text-secondary)", border: "1px solid var(--border)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>
          {props.done ? "✓" : props.n}
        </span>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)" }}>{props.title}</div>
          {props.sub ? <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2, lineHeight: 1.45 }}>{props.sub}</div> : null}
        </div>
      </div>
      {props.children}
    </div>
  );
}

function Warnings(props) {
  if (!props.list || !props.list.length) return null;
  // `stop`: the screenshot itself is wrong, not one figure on it.
  if (props.stop) {
    return (
      <div role="alert" style={{ border: "1px solid var(--red)", borderLeft: "4px solid var(--red)", background: "var(--bg-card-inner)", borderRadius: 6, padding: "10px 12px", fontSize: 14, fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.5 }}>
        <div style={{ color: "var(--red)", fontWeight: 800, marginBottom: 4 }}>Wrong screenshot</div>
        {props.list.map(function(w, i) { return <div key={i}>{w}</div>; })}
      </div>
    );
  }
  return (
    <div style={{ borderLeft: "3px solid var(--orange)", background: "var(--bg-card-inner)", borderRadius: 6, padding: "8px 11px", fontSize: 12.5, color: "var(--text-secondary)", display: "grid", gap: 3 }}>
      {props.list.map(function(w, i) { return <div key={i}>⚠ {w}</div>; })}
    </div>
  );
}

function Check(props) {
  // one comparison, said in words
  var a = numOrNull(props.a), b = numOrNull(props.b);
  if (a === null || b === null) return <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{props.label}: waiting for both figures.</div>;
  var diff = Math.round((b - a) * 100) / 100;
  var ok = Math.abs(diff) <= props.tolerance || !!props.explained;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 8,
      background: ok ? "color-mix(in srgb, var(--green) 10%, transparent)" : "color-mix(in srgb, var(--red) 12%, transparent)",
      border: "1px solid " + (ok ? "color-mix(in srgb, var(--green) 40%, transparent)" : "color-mix(in srgb, var(--red) 45%, transparent)") }}>
      <span style={{ fontSize: 18 }}>{ok ? "✓" : "✕"}</span>
      <div style={{ fontSize: 13.5, color: "var(--text-primary)" }}>
        <b>{props.label}</b>{" — "}
        {props.explained ? "Square reads " + money(Math.abs(diff)) + " high — the refund that hasn't reached Square yet" : diff === 0 ? "matches exactly" : (ok ? "within $" + props.tolerance + " (" + (diff > 0 ? "+" : "−") + money(Math.abs(diff)) + ")" : "off by " + money(Math.abs(diff)) + (diff > 0 ? " over" : " short"))}
        <span style={{ color: "var(--text-muted)" }}> · {props.aLabel} {money(a)} vs {props.bLabel} {money(b)}</span>
      </div>
    </div>
  );
}

export default function CloseOut() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var info = (auth && auth.userInfo) || {};

  var [store, setStore] = useState("");
  var [date, setDate] = useState(todayISO());
  var [closedBy, setClosedBy] = useState("");
  var [status, setStatus] = useState(null);
  var [vctImg, setVctImg] = useState(null);
  var [sqImg, setSqImg] = useState(null);
  var [reading, setReading] = useState(null);
  var [vctWarn, setVctWarn] = useState([]);
  var [vctNotReport, setVctNotReport] = useState(false);
  var [sqWarn, setSqWarn] = useState([]);
  var [extracted, setExtracted] = useState({});
  var [f, setF] = useState({ repairq_cash: "", drawer_counted: "", beginning_balance: "", repairq_card: "", card_paid_out: "", square_items: "", envelope_amount: "", written: false, note: "" });
  // Square refund question (Matt, 2026-12-09): "yes" / "no" / null.
  var [refundAnswer, setRefundAnswer] = useState(null);
  var [sqSource, setSqSource] = useState("typed");
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var [done, setDone] = useState(null);

  useEffect(function() {
    if (!store && info.store && STORES.indexOf(String(info.store).toLowerCase()) >= 0) setStore(String(info.store).toLowerCase());
  }, [info.store]); // eslint-disable-line react-hooks/exhaustive-deps

  var tolerance = (status && status.tolerance) || 10;

  var loadStatus = useCallback(async function() {
    if (!store) return;
    try {
      var r = await af("/api/dialpad/cash-closeout?action=status&store=" + store + "&date=" + date);
      var j = await r.json();
      if (!j.success) throw new Error(j.error || "could not check");
      setStatus(j);
    } catch (e) { setErr(e.message); }
  }, [af, store, date]);
  useEffect(function() { loadStatus(); }, [loadStatus]);

  function set(k, v) { setF(function(p) { var n = Object.assign({}, p); n[k] = v; return n; }); }

  async function readShot(kind, file) {
    setErr(null);
    if (!store) { setErr("Pick the store first."); return; }
    var img;
    try { img = await shrink(file); } catch (e) { setErr(e.message); return; }
    if (kind === "vct") setVctImg(img); else setSqImg(img);
    setReading(kind);
    try {
      var r = await af("/api/dialpad/cash-closeout", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", kind: kind, store: store, image: { data: img.data, media_type: img.media_type } }) });
      var j = await r.json();
      if (!j.success) throw new Error(j.error || "could not read it");
      setExtracted(function(p) { var n = Object.assign({}, p); n[kind] = j.raw; return n; });
      if (kind === "vct") {
        setVctWarn(j.warnings || []);
        setVctNotReport(!!j.not_report);
        setF(function(p) {
          var n = Object.assign({}, p);
          if (j.fields.repairq_cash !== null) n.repairq_cash = String(j.fields.repairq_cash);
          if (j.fields.drawer_counted !== null) n.drawer_counted = String(j.fields.drawer_counted);
          if (j.fields.beginning_balance !== null) n.beginning_balance = String(j.fields.beginning_balance);
          if (j.fields.repairq_card !== null) n.repairq_card = String(j.fields.repairq_card);
          n.card_paid_out = j.fields.card_paid_out ? String(j.fields.card_paid_out) : "";
          return n;
        });
      } else {
        setSqWarn(j.warnings || []);
        if (j.fields.square_items !== null) { set("square_items", String(j.fields.square_items)); setSqSource("screenshot"); }
      }
    } catch (e) {
      if (kind === "vct") setVctNotReport(false);
      if (kind === "vct") setVctWarn(["Couldn't read the screenshot (" + e.message + "). Type the figures below."]);
      else setSqWarn(["Couldn't read the screenshot (" + e.message + "). Type the Items figure below."]);
    }
    setReading(null);
  }

  async function submit() {
    setErr(null);
    if (!store) { setErr("Pick the store."); return; }
    if (!closedBy) { setErr("Pick who is closing."); return; }
    var drop = numOrNull(f.envelope_amount);
    if (drop === null) { setErr("Type how much cash went in the envelope (0 if none)."); return; }
    if (drop > 0 && !f.written) { setErr("Write the amount on the envelope, then tick the box."); return; }
    setBusy(true);
    try {
      var r = await af("/api/dialpad/cash-closeout", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit", store: store, business_date: date, closed_by: closedBy,
          repairq_cash: f.repairq_cash, drawer_counted: f.drawer_counted, beginning_balance: f.beginning_balance,
          cash_counted: takings, envelope_amount: f.envelope_amount,
          written_on_envelope: f.written, repairq_card: f.repairq_card, square_items: f.square_items,
          card_paid_out: f.card_paid_out, refund_answer: refundMatch ? refundAnswer : null,
          square_source: sqSource, note: f.note, extracted: extracted,
          vct_image: vctImg ? { data: vctImg.data, media_type: vctImg.media_type } : null,
          square_image: sqImg ? { data: sqImg.data, media_type: sqImg.media_type } : null,
        }) });
      var j = await r.json();
      if (!j.success) throw new Error(j.error || "could not save");
      setDone(j);
      loadStatus();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  if (done) {
    var flagged = done.closeout.status === "flagged";
    return (
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "24px 16px", display: "grid", gap: 14 }}>
        <div style={card({ borderLeft: "4px solid " + (flagged ? "var(--red)" : "var(--green)") })}>
          <div style={{ fontSize: 20, fontWeight: 800, color: flagged ? "var(--red)" : "var(--green)" }}>
            {flagged ? "Saved — but something doesn't match" : "Closed out. Everything matches."}
          </div>
          <div style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 6, lineHeight: 1.5 }}>
            {STORE_LABEL[store]} · {date} · closed by {done.closeout.closed_by}
          </div>
          {done.refund === "pending" ? (
            <div style={{ marginTop: 8, fontSize: 13.5, color: "var(--text-secondary)" }}>The {money(f.card_paid_out)} refund is noted as pending in Square. Matt can see it on the night.</div>
          ) : null}
          {flagged ? (
            <div style={{ marginTop: 10, fontSize: 14, color: "var(--text-primary)", lineHeight: 1.55 }}>
              {done.flag_reasons.map(function(x, i) { return <div key={i}>• {x}</div>; })}
              <div style={{ marginTop: 8 }}><b>Message Matt now</b> and tell him what you found. He'll also see this when he next logs in.</div>
            </div>
          ) : (
            <div style={{ marginTop: 10, fontSize: 14, color: "var(--text-primary)" }}>Seal the envelope and put it in the safe.</div>
          )}
        </div>
        <button onClick={function() { setDone(null); }} style={{ justifySelf: "start", padding: "9px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-secondary)", cursor: "pointer", fontFamily: "inherit" }}>
          Fix something and save again
        </button>
      </div>
    );
  }

  var sqDevice = status && status.square_device;
  // What came in today, and what stays in the drawer for tomorrow.
  var drawerN = numOrNull(f.drawer_counted), beginN = numOrNull(f.beginning_balance), dropN = numOrNull(f.envelope_amount);
  var takings = drawerN !== null && beginN !== null ? Math.round((drawerN - beginN) * 100) / 100 : null;
  var leftN = drawerN !== null && dropN !== null ? Math.round((drawerN - dropN) * 100) / 100 : null;
  // A card refund paid out in RepairQ that Square hasn't caught up with: Square reads
  // high by exactly the refund. Asked only when the gap matches it (within $1).
  var paidOutN = numOrNull(f.card_paid_out), rqCardN = numOrNull(f.repairq_card), sqN = numOrNull(f.square_items);
  var cardGap = rqCardN !== null && sqN !== null ? Math.round((sqN - rqCardN) * 100) / 100 : null;
  var refundMatch = paidOutN !== null && paidOutN > 0 && cardGap !== null && Math.abs(cardGap) > tolerance && Math.abs(cardGap - paidOutN) <= 1;
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "20px 16px 60px", display: "grid", gap: 14 }}>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)" }}>Close out the drawer</div>
        <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4, lineHeight: 1.5 }}>
          Every night, before you leave. Cash and card must each match within ${tolerance}. Anything more and Matt is told.
        </div>
      </div>

      {status && status.not_configured ? (
        <div style={card({ borderLeft: "3px solid var(--orange)", fontSize: 13 })}>Close-outs aren't set up yet (the database migration hasn't been run). Tell Eric.</div>
      ) : null}

      <Step n={1} title="Store, date and who is closing" done={!!(store && closedBy)}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          <div>
            <span style={label}>Store</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {STORES.map(function(s) {
                var on = store === s;
                return <button key={s} onClick={function() { setStore(s); }} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 700,
                  border: "1px solid " + (on ? STORE_COLOR[s] : "var(--border)"), background: on ? STORE_COLOR[s] : "transparent", color: on ? "#fff" : "var(--text-secondary)" }}>{STORE_LABEL[s]}</button>;
              })}
            </div>
          </div>
          <div>
            <span style={label}>Date</span>
            <input type="date" value={date} max={todayISO()} onChange={function(e) { setDate(e.target.value); }} style={input} />
          </div>
          <div>
            <span style={label}>Closing tonight</span>
            <RosterSelect value={closedBy} onChange={setClosedBy} emptyLabel="— pick your name —" style={input} />
          </div>
        </div>
        {status && status.existing ? (
          <div style={{ fontSize: 12.5, color: "var(--orange)" }}>
            Already closed out for {STORE_LABEL[store]} on {date} by {status.existing.closed_by}. Saving again replaces it.
          </div>
        ) : null}
      </Step>

      <Step n={2} title="Close the drawer in RepairQ and screenshot the Reconciliation Report"
        sub="Count the cash (bills and coins) into the VCT and close it. On the Reconciliation Report screen, take a screenshot and paste it here."
        done={!!(f.repairq_cash !== "" && f.drawer_counted !== "" && f.beginning_balance !== "" && f.repairq_card !== "")}>
        <Drop title="RepairQ reconciliation" image={vctImg} onImage={function(file) { readShot("vct", file); }} />
        {reading === "vct" ? <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Reading the screenshot…</div> : null}
        <Warnings list={vctWarn} stop={vctNotReport} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
          <div><span style={label}>Drawer counted</span><input value={f.drawer_counted} inputMode="decimal" onChange={function(e) { set("drawer_counted", e.target.value); }} style={input} placeholder="0.00" /></div>
          <div><span style={label}>Beginning balance</span><input value={f.beginning_balance} inputMode="decimal" onChange={function(e) { set("beginning_balance", e.target.value); }} style={input} placeholder="0.00" /></div>
          <div><span style={label}>RepairQ cash sales</span><input value={f.repairq_cash} inputMode="decimal" onChange={function(e) { set("repairq_cash", e.target.value); }} style={input} placeholder="0.00" /></div>
          <div><span style={label}>RepairQ credit card</span><input value={f.repairq_card} inputMode="decimal" onChange={function(e) { set("repairq_card", e.target.value); }} style={input} placeholder="0.00" /></div>
          <div><span style={label}>Card refunds paid out</span><input value={f.card_paid_out} inputMode="decimal" onChange={function(e) { set("card_paid_out", e.target.value); setRefundAnswer(null); }} style={input} placeholder="0.00" /></div>
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
          From the bottom table's Cash row: Counted Totals, Begin Balance and Net Collected. Credit card is the Credit Card row's Net Collected.
          {takings !== null ? <span style={{ color: "var(--text-secondary)" }}>{" "}Cash taken in today: {money(drawerN)} − {money(beginN)} = <b>{money(takings)}</b>.</span> : null}
        </div>
      </Step>

      <Step n={3} title="Screenshot Square's Sales Summary for your card reader"
        sub={"Sign in to Square with your store's own login (it only shows your store). Reports → Sales Summary for today, then screenshot the summary and paste it here. On the owner login instead? Filter by → Device nickname → " + (sqDevice || "your store's terminal") + " — not the Locations filter, its names are mixed up."}
        done={f.square_items !== ""}>
        <Drop title="Square sales summary" image={sqImg} onImage={function(file) { readShot("square", file); }} />
        {reading === "square" ? <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Reading the screenshot…</div> : null}
        <Warnings list={sqWarn} />
        <div style={{ maxWidth: 260 }}>
          <span style={label}>Square "Items" (not gross sales)</span>
          <input value={f.square_items} inputMode="decimal" onChange={function(e) { set("square_items", e.target.value); setSqSource(sqImg ? "screenshot" : "typed"); }} style={input} placeholder="0.00" />
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>Items leaves out the card surcharge, so it should equal RepairQ's card total.</div>
        </div>
      </Step>

      <Step n={4} title="Check it" done={false}>
        <Check label="Cash" a={f.repairq_cash} b={takings} aLabel="RepairQ cash sales" bLabel="drawer minus beginning balance" tolerance={tolerance} />
        <Check label="Card" a={f.repairq_card} b={f.square_items} aLabel="RepairQ" bLabel="Square" tolerance={tolerance} explained={refundMatch && refundAnswer === "yes"} />
        {refundMatch ? (
          <div role="group" aria-label="Square refund" style={{ border: "1px solid var(--cyan)", borderLeft: "4px solid var(--cyan)", background: "var(--bg-card-inner)", borderRadius: 8, padding: "12px 14px", display: "grid", gap: 10 }}>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.45 }}>
              RepairQ shows a {money(paidOutN)} card refund paid out tonight, and Square is {money(cardGap)} higher. Did you process the refund on Square?
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[["yes", "Yes, I ran it on Square"], ["no", "No"]].map(function(o) {
                var on = refundAnswer === o[0];
                return <button key={o[0]} onClick={function() { setRefundAnswer(o[0]); }} style={{ padding: "9px 14px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 800,
                  border: "1px solid " + (on ? "var(--cyan)" : "var(--border)"), background: on ? "var(--cyan)" : "transparent", color: on ? "#04121a" : "var(--text-primary)" }}>{o[1]}</button>;
              })}
            </div>
            {refundAnswer === "yes" ? (
              <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>Good. Square takes 3–4 hours to take a refund off its numbers, so tonight it reads high by the refund. That's expected — the close goes through, and Matt sees the refund marked pending.</div>
            ) : refundAnswer === "no" ? (
              <div style={{ fontSize: 13.5, color: "var(--text-primary)", lineHeight: 1.5 }}><b>Run the refund on Square now</b> (open the sale in Square → Issue refund). It won't show on tonight's close — Square takes 3–4 hours to post a refund — so once you've run it, come back and choose <b>Yes</b>. If you submit with No, the night is flagged for Matt.</div>
            ) : null}
          </div>
        ) : null}
        <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>If one is off, recount and check for a payment rung under the wrong type before you submit. If it's still off, submit anyway and write what you found below.</div>
      </Step>

      <Step n={5} title="Drop the cash in the envelope"
        sub="Drop what brings the drawer back to the float, and write that amount on the envelope. Whatever is left is what the drawer starts with tomorrow — that gets checked against tomorrow's beginning balance."
        done={dropN !== null && (dropN === 0 || f.written)}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, alignItems: "end" }}>
          <div>
            <span style={label}>Cash dropped in the envelope</span>
            <input value={f.envelope_amount} inputMode="decimal" onChange={function(e) { set("envelope_amount", e.target.value); }} style={input} placeholder="0.00" />
            {leftN !== null ? (
              <div style={{ fontSize: 12.5, marginTop: 5, color: leftN < 0 ? "var(--red)" : "var(--text-secondary)" }}>
                {leftN < 0 ? "That's more than the drawer holds (" + money(drawerN) + ")." : <span>Left in the drawer for tomorrow: <b>{money(leftN)}</b></span>}
              </div>
            ) : null}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "var(--text-primary)", cursor: "pointer", padding: "10px 0" }}>
            <input type="checkbox" checked={f.written} onChange={function(e) { set("written", e.target.checked); }} style={{ width: 20, height: 20 }} />
            I wrote this amount on the envelope
          </label>
        </div>
        <div>
          <span style={label}>Anything Matt should know (optional)</span>
          <textarea value={f.note} onChange={function(e) { set("note", e.target.value); }} rows={2} style={Object.assign({}, input, { fontSize: 14, resize: "vertical" })} />
        </div>
      </Step>

      {err ? <div style={card({ borderLeft: "3px solid var(--red)", color: "var(--red)", fontSize: 13.5 })}>{err}</div> : null}
      <button onClick={submit} disabled={busy || !!reading} style={{ padding: "14px 18px", borderRadius: 10, border: "none", cursor: busy ? "wait" : "pointer",
        background: "var(--green)", color: "#fff", fontSize: 16, fontWeight: 800, fontFamily: "inherit", opacity: (busy || reading) ? .6 : 1 }}>
        {busy ? "Saving…" : "Submit close-out"}
      </button>
    </div>
  );
}
