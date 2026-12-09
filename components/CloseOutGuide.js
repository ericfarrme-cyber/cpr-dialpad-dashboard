"use client";
// /closeout/guide -- the nightly close-out procedure for every staff member,
// with the walkthrough video, readable on the store computer or a phone and
// printable. Matt asked for this (2026-12-02): "a full procedural breakdown
// that any staff can view at any time", not behind a Claude login. Staff sign
// in to the dashboard with their store login; the videos come from the private
// bucket through cash-closeout?action=guide, never from the public repo.
//
// Keep this page in step with components/CloseOut.js and the rules in
// app/api/dialpad/cash-closeout/route.js -- it describes them in words.
import { useState, useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";

var TERMINAL = { fishers: "CPR Fishers Terminal", bloomington: "CPR_Bloomington Terminal", indianapolis: "CPR Indy Terminal" };

function Section(props) {
  return (
    <section id={props.id} style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 14, padding: "20px 22px", display: "grid", gap: 12, breakInside: "avoid" }}>
      {props.kicker ? <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--cyan)" }}>{props.kicker}</div> : null}
      <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: "var(--text-primary)", lineHeight: 1.25 }}>{props.title}</h2>
      {props.children}
    </section>
  );
}

function P(props) { return <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: "var(--text-secondary)", maxWidth: 680 }}>{props.children}</p>; }
function B(props) { return <b style={{ color: "var(--text-primary)" }}>{props.children}</b>; }

function Step(props) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "40px 1fr", gap: 14, alignItems: "start", padding: "14px 0", borderTop: props.first ? "none" : "1px solid var(--border)" }}>
      <div style={{ width: 36, height: 36, borderRadius: 18, background: "var(--cyan)", color: "#0B0F1A", fontWeight: 900, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>{props.n}</div>
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "var(--text-primary)" }}>{props.title}</div>
        {props.where ? <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Where: {props.where}</div> : null}
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.55, color: "var(--text-secondary)" }}>
          {props.items.map(function(it, i) { return <li key={i}>{it}</li>; })}
        </ol>
        {props.see ? <div style={{ fontSize: 13.5, color: "var(--text-secondary)", background: "var(--bg-card-inner)", borderRadius: 8, padding: "8px 12px" }}><B>You'll see:</B> {props.see}</div> : null}
      </div>
    </div>
  );
}

function Video(props) {
  var v = props.video;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {v ? (
        <video controls preload="metadata" playsInline src={v.play}
          style={{ width: "100%", borderRadius: 10, background: "#0B0F1A", aspectRatio: "16 / 9", display: "block" }} />
      ) : (
        <div style={{ aspectRatio: "16 / 9", borderRadius: 10, background: "var(--bg-card-inner)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 14 }}>
          {props.error ? "Couldn't load the video: " + props.error : "Loading the video…"}
        </div>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {v ? <a href={v.download} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontWeight: 700, fontSize: 13.5, textDecoration: "none" }}>Download the video ({props.size})</a> : null}
        <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{props.length}. Turn the sound on.</span>
      </div>
    </div>
  );
}

function Row(props) {
  return (
    <tr>
      <td style={{ padding: "9px 12px", borderTop: "1px solid var(--border)", fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap", verticalAlign: "top" }}>{props.a}</td>
      <td style={{ padding: "9px 12px", borderTop: "1px solid var(--border)", color: "var(--text-secondary)", verticalAlign: "top" }}>{props.b}</td>
    </tr>
  );
}

export default function CloseOutGuide() {
  var auth = useAuth();
  var af = auth && auth.authFetch ? auth.authFetch : fetch;
  var role = auth && auth.role;
  var store = auth && auth.userInfo && auth.userInfo.store ? String(auth.userInfo.store).toLowerCase() : null;
  var [videos, setVideos] = useState(null);
  var [err, setErr] = useState(null);

  useEffect(function() {
    var alive = true;
    (async function() {
      try {
        var r = await af("/api/dialpad/cash-closeout?action=guide");
        var j = await r.json();
        if (!j.success) throw new Error(j.error || "could not load");
        if (alive) setVideos(j.videos);
      } catch (e) { if (alive) setErr(e.message); }
    })();
    return function() { alive = false; };
  }, [af]);

  var myTerminal = store && TERMINAL[store];
  var isManager = role === "admin" || role === "manager";

  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "18px 16px 64px", display: "grid", gap: 16 }}>
      <style>{"@media print { video, .no-print { display: none !important; } section { border: none !important; padding: 8px 0 !important; } }"}</style>

      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--cyan)" }}>Every store · every night · before you leave</div>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 900, color: "var(--text-primary)", lineHeight: 1.15 }}>How to close out the drawer</h1>
        <P>About three minutes once the drawer is counted. You paste two screenshots, the page reads the numbers, and it tells you straight away whether cash and card each match within $10. Anything more is flagged to Matt.</P>
        <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
          <a href="/closeout" style={{ padding: "10px 16px", borderRadius: 9, background: "var(--green)", color: "#fff", fontWeight: 800, fontSize: 14, textDecoration: "none" }}>Open tonight's close-out →</a>
          <button onClick={function() { window.print(); }} style={{ padding: "10px 16px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>Print this page</button>
        </div>
        <nav className="no-print" style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13, marginTop: 2 }}>
          {[["#video", "Video"], ["#before", "Before you start"], ["#steps", "The five steps"], ["#report", "Reading the report"], ["#envelope", "The envelope"], ["#red", "If it's red"], ["#know", "Good to know"]].concat(isManager ? [["#manager", "For managers"]] : []).map(function(x) {
            return <a key={x[0]} href={x[0]} style={{ color: "var(--text-secondary)" }}>{x[1]}</a>;
          })}
        </nav>
      </div>

      <Section id="video" kicker="Watch once" title="The walkthrough">
        <Video video={videos && videos.team} error={err} size="17 MB" length="3 min 42 s" />
      </Section>

      <Section id="before" kicker="Before you start" title="Have these open">
        <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.55, color: "var(--text-secondary)" }}>
          <li>The <B>dashboard</B>, signed in with your store login.</li>
          <li><B>RepairQ</B>, ready to close the drawer (VCT).</li>
          <li><B>Square</B>, signed in with your <B>store's own Square login</B>. It only shows your store, so there's nothing to filter.</li>
          <li>The <B>deposit envelope</B> and a pen.</li>
        </ul>
      </Section>

      <Section id="steps" kicker="The procedure" title="The five steps">
        <Step first n={1} title="Open the close-out" where="Store dashboard → 🔒 Close out (top of the page)"
          items={[<span key="a">Click your <B>store</B>.</span>, "Check the date is today.", <span key="c">Under <B>Closing tonight</B>, pick your name.</span>]}
          see="A green tick next to step 1." />
        <Step n={2} title="Close the drawer in RepairQ and paste the report" where="RepairQ → close the VCT → Reconciliation Report"
          items={[
            "Count the drawer, bills and coins, into the VCT and close it.",
            <span key="b">On the <B>Reconciliation Report</B> screen press <B>Windows + Shift + S</B>. The screen dims; drag a box around the whole report, from the store name at the top down past the Totals row, and let go. Not the counting screen with a box for each bill and coin — if you paste that, the page says <B>Wrong screenshot</B> and the night is flagged.</span>,
            <span key="c">Back on the close-out page, click once inside the <B>RepairQ box</B> and press <B>Ctrl + V</B>. Wait a few seconds.</span>,
            <span key="d">Four boxes fill in: <B>Drawer counted</B>, <B>Beginning balance</B>, <B>RepairQ cash sales</B>, <B>RepairQ credit card</B>. Check each one against the report (table below) and fix any that were read wrong.</span>,
          ]}
          see="“Cash taken in today: drawer − beginning balance = $…”. Read any orange warning: it tells you what to check." />
        <Step n={3} title="Paste Square's Sales Summary" where="Square (store login) → Reports → Sales Summary"
          items={[
            <span key="a">Set the date to <B>today</B>.</span>,
            <span key="b">Screenshot the summary (Windows + Shift + S) so the <B>Items</B> line is in it.</span>,
            <span key="c">Click inside the <B>Square box</B> on the close-out page and press <B>Ctrl + V</B>.</span>,
          ]}
          see={<span>Square “Items” fills in. It should equal RepairQ's credit card total.</span>} />
        <Step n={4} title="Check it"
          items={[
            <span key="a"><B>Cash</B> compares RepairQ's cash sales with what came in (drawer counted minus beginning balance).</span>,
            <span key="b"><B>Card</B> compares RepairQ's credit card with Square's Items.</span>,
            "Each must be within $10. A green tick means it is.",
          ]}
          see="Two green ticks. A red one? See “If it's red” below before you submit." />
        <Step n={5} title="Drop the cash and submit"
          items={[
            "Take out what brings the drawer back to the float and put it in the envelope.",
            <span key="b">Type that amount in <B>Cash dropped in the envelope</B> (0 if you drop nothing). The page shows what's <B>left in the drawer for tomorrow</B>.</span>,
            <span key="c">Write the amount on the envelope and tick <B>I wrote this amount on the envelope</B>.</span>,
            "Anything unusual tonight? Add a short note for Matt.",
            <span key="e">Press <B>Submit close-out</B>.</span>,
          ]}
          see={<span><B>“Closed out. Everything matches.”</B> Seal the envelope and put it in the safe. You're done.</span>} />
      </Section>

      <Section id="report" kicker="Step 2 in detail" title="Where each number comes from">
        <P>All four come from the <B>bottom table</B> of RepairQ's Reconciliation Report.</P>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14.5 }}>
            <tbody>
              <Row a="Drawer counted" b={<span><B>Cash</B> row, <B>Counted Totals</B> column. Everything in the drawer, float included.</span>} />
              <Row a="Beginning balance" b={<span><B>Cash</B> row, <B>Begin Balance</B> column. What the drawer started the day with.</span>} />
              <Row a="RepairQ cash sales" b={<span><B>Cash</B> row, <B>Net Collected</B> column.</span>} />
              <Row a="RepairQ credit card" b={<span><B>Credit Card</B> row, <B>Net Collected</B> column. If that reads $0 and the card payments are on the <B>Other</B> row instead, the page uses Other and tells you; let Matt know so the payment type gets fixed.</span>} />
            </tbody>
          </table>
        </div>
        <P>Drawer counted minus beginning balance is the cash that came in today. It should match RepairQ's cash sales within $10.</P>
      </Section>

      <Section id="envelope" kicker="Step 5 in detail" title="The envelope is your drop">
        <P>You don't have to drop the day's takings. Drop whatever brings the drawer back to the float, and write that amount on the envelope. Whatever stays in the drawer is what it starts with tomorrow.</P>
        <div style={{ background: "var(--bg-card-inner)", borderRadius: 10, padding: "12px 14px", fontSize: 14.5, lineHeight: 1.7, color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
          <B>Example (Indianapolis, Dec 2).</B> Drawer counted $240, began with $230, no cash sales: $10 came in (a morning miscount). Dropped <B>$100</B> in the envelope, so <B>$140</B> stays in the drawer.<br />
          Next morning the drawer must start with <B>$140</B>. If it starts with something else, the next close-out is flagged.
        </div>
        <P>The page flags a drop only if it's left blank, is negative, or is more than the drawer held.</P>
      </Section>

      <Section id="red" kicker="When it doesn't match" title="If it's red">
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.55, color: "var(--text-secondary)" }}>
          <li>Recount the cash.</li>
          <li>Look for a payment rung up under the wrong type, like cash entered as card.</li>
          <li>Make sure the Square screenshot is your store's and today's.</li>
          <li>Still off? <B>Submit anyway</B> and write what you found in <B>Anything Matt should know</B>.</li>
        </ol>
        <P>If it says <B>“Saved — but something doesn't match”</B>, <B>message Matt right away</B> and tell him what you found. Made a typo? Press <B>Fix something and save again</B>: saving the same store and date again replaces what you entered.</P>
        <P><B>Refunded a card payment today?</B> RepairQ shows the refund straight away, but Square takes 3–4 hours to take it off, so tonight Square reads high by the refund. When the gap matches the refund RepairQ paid out, the page asks <B>“Did you process the refund on Square?”</B> Choose <B>Yes</B> if you did: the close goes through and Matt sees it marked pending. If you didn't, run the refund in Square now (open the sale → Issue refund), then choose Yes. Submitting with <B>No</B> flags the night.</P>
      </Section>

      <Section id="know" kicker="Good to know" title="The rules in one place">
        <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.55, color: "var(--text-secondary)" }}>
          <li><B>$10</B> each way, for cash and for card separately.</li>
          <li>Square's <B>Items</B>, not gross sales: the 2.8% card surcharge is a service charge, so Items is what equals RepairQ's card total.</li>
          <li>A store that doesn't close out shows as a <B>missing night</B> for Matt the next morning. Holidays and closures the dashboard knows about don't count.</li>
          <li>Your screenshots are saved with the close-out so Matt can check the numbers himself.</li>
          <li>On the owner Square login instead of the store login? Use <B>Filter by → Device nickname</B> and tick only {myTerminal ? <B>{myTerminal}</B> : "your store's terminal"}. Not the Locations filter; its names are mixed up.</li>
        </ul>
      </Section>

      {isManager ? (
        <Section id="manager" kicker="Managers" title="Reviewing close-outs">
          <Video video={videos && videos.manager} error={err} size="6 MB" length="1 min 20 s" />
          <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.55, color: "var(--text-secondary)" }}>
            <li>Flagged and missing nights from the last week show on the <B>Morning Brief</B> when you log in.</li>
            <li>Main dashboard → <B>Cash & Controls</B>. Flagged nights sit at the top under <B>Needs a look</B>, with every figure, the closer's note and both screenshots.</li>
            <li>Find out what happened, type it in the box and press <B>Mark reviewed</B>. A note is required; it's the record of why the night was cleared.</li>
            <li>Each night shows drawer counted, began with, dropped and left in drawer. The overnight check compares a night's beginning balance with what was left at the store's previous close.</li>
            <li>If a closer re-saves a night, it replaces the old entry and clears your review, so it comes back to you.</li>
          </ol>
        </Section>
      ) : null}
    </div>
  );
}
