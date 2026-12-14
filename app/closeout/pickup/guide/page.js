'use client';

// /closeout/pickup/guide — how a cash pickup works, with the video. Admins and
// managers. Keep it in step with components/CashPickup.js and the rules in
// app/api/dialpad/cash-pickups/route.js: this page states them in words.
import { useEffect, useState } from "react";
import AuthProvider, { useAuth } from "@/components/AuthProvider";
import ErrorBoundary from "@/components/ErrorBoundary";

var box = { background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 14, padding: "16px 18px", display: "grid", gap: 10 };
var h2 = { margin: 0, fontSize: 17, fontWeight: 800, color: "var(--text-primary)" };
var li = { fontSize: 14, lineHeight: 1.55, color: "var(--text-body, var(--text-primary))" };

function Video({ v, title }) {
  if (!v) return <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{title}: the video isn't uploaded yet.</div>;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <video src={v.play} controls preload="metadata" style={{ width: "100%", borderRadius: 12, background: "#000" }} />
      {v.download && <a href={v.download} style={{ fontSize: 13, color: "var(--cyan)", fontWeight: 700 }}>Download {title.toLowerCase()}</a>}
    </div>
  );
}

function Guide() {
  var auth = useAuth();
  var [v, setV] = useState(null);
  var [err, setErr] = useState(null);
  useEffect(function () {
    auth.authFetch("/api/dialpad/cash-pickups?action=guide").then(function (r) { return r.json(); })
      .then(function (j) { if (!j.success) throw new Error(j.error || "could not load"); setV(j.videos); })
      .catch(function (e) { setErr(e.message); });
  }, [auth]);
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: 16, display: "grid", gap: 14 }}>
      <div>
        <div style={{ fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--text-secondary)", fontWeight: 700 }}>Cash &amp; Controls</div>
        <h1 style={{ margin: "4px 0", fontSize: 26, fontWeight: 800, color: "var(--text-primary)" }}>Cash pickups &amp; bank deposits</h1>
        <div style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.5 }}>Every envelope is checked four ways: the close-out the closer entered that night, the paper cash log, your count, and the bank slip. If all four agree, there is nothing to do.</div>
      </div>
      {err && <div role="alert" style={{ color: "var(--red)" }}>{err}</div>}
      <section style={box}><h2 style={h2}>Video: doing a pickup</h2><Video v={v && v.pickup} title="Pickup video" /></section>

      <section style={box}>
        <h2 style={h2}>At the store</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          <li style={li}>Open <b>/closeout/pickup</b> on your phone and pick the store.</li>
          <li style={li}>On the paper cash log, tick and initial each envelope you are taking. <b>Photograph the whole page</b> (step 1).</li>
          <li style={li}>Count every envelope. The list is already filled in from the nightly close-outs — tap <b>✓</b> when it matches, <b>Different</b> when it doesn't (type what you counted and what happened).</li>
          <li style={li}>An envelope that isn't on the list? <b>＋ Envelope not listed</b>, with its date and amount.</li>
          <li style={li}>The person on shift watches you count and their <b>initials</b> go in the box.</li>
          <li style={li}>Take <b>every</b> envelope in the store. Anything left behind is flagged.</li>
        </ol>
      </section>

      <section style={box}>
        <h2 style={h2}>At the bank</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          <li style={li}><b>One deposit per store</b>, so each store has its own slip.</li>
          <li style={li}>Write the store name on the receipt and <b>photograph it</b> (step 3). The amount and transaction number are read off the photo — check them.</li>
          <li style={li}>Step 4 shows close-outs, your count and the slip side by side. Add a note if anything is off, then <b>Send</b>. Do the next store.</li>
        </ol>
      </section>

      <section style={box}>
        <h2 style={h2}>The rules</h2>
        <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          <li style={li}>Pick up at least <b>every 7 days</b>. An envelope older than that is flagged.</li>
          <li style={li}>Your count, the log and the slip must agree to the cent, store by store.</li>
          <li style={li}>An envelope with no close-out that night is flagged — only the paper says it existed.</li>
          <li style={li}>A different name on the log than on the close-out is flagged.</li>
          <li style={li}>No witness, no log photo or no slip photo is flagged.</li>
        </ul>
      </section>

      <section style={box}>
        <h2 style={h2}>What Eric does</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          <li style={li}>Cash &amp; Controls → <b>Pickups &amp; deposits</b>. Flagged pickups open first; the Morning Brief says when one is waiting.</li>
          <li style={li}>When the deposit shows on the PNC statement, tick <b>It's on the statement</b>.</li>
          <li style={li}><b>Mark reviewed</b> — a flagged pickup needs a note saying what happened.</li>
        </ol>
        <Video v={v && v["pickup-review"]} title="Review video" />
      </section>
    </div>
  );
}

export default function PickupGuidePage() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <div style={{ minHeight: "100vh", background: "var(--bg-page, var(--bg))" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", padding: "14px 16px 0", display: "flex", gap: 14, fontSize: 13 }}>
            <a href="/closeout/pickup" style={{ color: "var(--text-secondary)" }}>← Record a pickup</a>
            <a href="/" style={{ color: "var(--text-secondary)", marginLeft: "auto" }}>Dashboard</a>
          </div>
          <Guide />
        </div>
      </AuthProvider>
    </ErrorBoundary>
  );
}
