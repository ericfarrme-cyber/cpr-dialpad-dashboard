'use client';
// Knowledge Hub (Matt, 2026-12-22) — internal policies and procedures, on the store
// dashboard for every signed-in role. Admins add, edit and remove; everyone searches.
//
// Search: every word typed must appear somewhere in the policy (title, category,
// typed text, or the text read out of its PDF), so "data transfer" finds "Data
// Transfer Process: Phones Only", "Data Transfers — Computers" and anything that
// mentions data transfers. Title matches rank first. Plurals match ("transfer" ↔
// "transfers"). Rules: app/api/dialpad/knowledge/route.js.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

var CAT = {
  general: { label: "General", icon: "📘", color: "var(--cyan)" },
  phones: { label: "Phones", icon: "📱", color: "var(--purple)" },
  tablets: { label: "Tablets", icon: "📲", color: "var(--pink)" },
  computers: { label: "Computers", icon: "💻", color: "var(--orange)" },
  consoles: { label: "Consoles", icon: "🎮", color: "var(--green)" },
  store: { label: "Store operations", icon: "🏪", color: "var(--yellow, #EAB308)" },
};
function catOf(k) { return CAT[k] || CAT.general; }
function tint(c, p) { return "color-mix(in srgb, " + c + " " + (p || 14) + "%, transparent)"; }
function fmtDay(iso) { return iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"; }
function norm(s) { return String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9$.]+/g, " ").trim(); }
function stem(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; }
function words(s) { return norm(s).split(" ").filter(Boolean).map(stem); }
function toB64(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () { var s = String(fr.result); res({ data: s.slice(s.indexOf(",") + 1), media_type: file.type || "application/pdf", name: file.name }); };
    fr.onerror = function () { rej(new Error("Could not read the file.")); };
    fr.readAsDataURL(file);
  });
}

// Score a doc against the query: null = not a match.
function scoreDoc(doc, q) {
  if (!q.length) return { score: 0, where: null };
  var title = words(doc.title), cat = words(catOf(doc.category).label + " " + doc.category);
  var body = words(doc.body), pdf = words(doc.search_text);
  var score = 0, where = "title";
  for (var i = 0; i < q.length; i++) {
    var t = q[i];
    var has = function (arr) { return arr.some(function (w) { return w === t || (t.length >= 3 && w.indexOf(t) === 0); }); };
    if (has(title)) score += 10;
    else if (has(cat)) score += 4;
    else if (has(body)) { score += 1; if (where === "title") where = "body"; }
    else if (has(pdf)) { score += 1; if (where === "title") where = "pdf"; }
    else return null;
  }
  return { score: score, where: where };
}
// A highlight pattern per search word that matches the same words search does:
// "transfer" lights up "transfers", "battery" lights up "batteries".
function pattern(q) {
  if (!q.length) return null;
  return new RegExp("(" + q.map(function (w) {
    var e = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return (/^\w/.test(w) ? "\\b" : "") + (/y$/.test(w) && w.length > 3 ? e.slice(0, -1) + "(?:y|ies)" : e + "[a-z]*");
  }).join("|") + ")", "ig");
}
function snippet(doc, q) {
  var src = (doc.body || "") + "\n" + (doc.search_text || "");
  if (!src.trim()) return "";
  var flat = src.replace(/\s+/g, " ");
  var re = pattern(q), m = re ? re.exec(flat) : null, at = m ? m.index : -1;
  if (at < 0) return flat.slice(0, 160) + (flat.length > 160 ? "…" : "");
  var s = Math.max(0, at - 60);
  return (s > 0 ? "…" : "") + flat.slice(s, s + 180) + (s + 180 < flat.length ? "…" : "");
}
function Mark({ text, q }) {
  var re = pattern(q);
  if (!re) return text;
  return String(text).split(re).map(function (part, i) {
    return i % 2 ? <mark key={i} style={{ background: tint("var(--yellow, #EAB308)", 35), color: "inherit", borderRadius: 3, padding: "0 1px" }}>{part}</mark> : <span key={i}>{part}</span>;
  });
}

// Typed policies: "# " heading, "## " subheading, "- " bullet, "| a | b |" table
// rows, **bold**, blank line = new paragraph. Rendered as React nodes (no HTML).
function inline(s, k) {
  return String(s).split(/(\*\*[^*]+\*\*)/g).map(function (p, i) {
    return /^\*\*[^*]+\*\*$/.test(p) ? <b key={k + "-" + i} style={{ color: "var(--text-primary)" }}>{p.slice(2, -2)}</b> : <span key={k + "-" + i}>{p}</span>;
  });
}
function Body({ text }) {
  var lines = String(text || "").split(/\r?\n/), out = [], i = 0;
  while (i < lines.length) {
    var l = lines[i], t = l.trim();
    if (!t) { i++; continue; }
    if (/^#{1,2}\s/.test(t)) {
      var h2 = /^##\s/.test(t);
      out.push(<div key={i} style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: h2 ? 15 : 18, margin: (out.length ? "18px" : "0") + " 0 6px" }}>{inline(t.replace(/^#{1,2}\s+/, ""), i)}</div>);
      i++; continue;
    }
    if (/^[-•*]\s/.test(t)) {
      var items = [];
      while (i < lines.length && /^[-•*]\s/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^[-•*]\s+/, "")); i++; }
      out.push(<ul key={"u" + i} style={{ margin: "4px 0 10px", paddingLeft: 20, display: "grid", gap: 4 }}>{items.map(function (it, j) { return <li key={j}>{inline(it, i + "-" + j)}</li>; })}</ul>);
      continue;
    }
    if (/^\|.*\|$/.test(t)) {
      var rows = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        var cells = lines[i].trim().slice(1, -1).split("|").map(function (c) { return c.trim(); });
        if (!cells.every(function (c) { return /^:?-{2,}:?$/.test(c); })) rows.push(cells);
        i++;
      }
      out.push(<div key={"t" + i} style={{ overflowX: "auto", margin: "6px 0 12px", border: "1px solid var(--border-light)", borderRadius: 10 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <tbody>{rows.map(function (r, ri) {
            return <tr key={ri} style={{ background: ri === 0 ? "var(--bg-card-inner)" : "transparent" }}>{r.map(function (c, ci) {
              var Cell = ri === 0 ? "th" : "td";
              return <Cell key={ci} style={{ textAlign: "left", padding: "8px 10px", borderBottom: "1px solid var(--border-light)", fontWeight: ri === 0 ? 800 : 400, color: ri === 0 ? "var(--text-primary)" : "var(--text-body)", fontVariantNumeric: "tabular-nums" }}>{inline(c, ri + "-" + ci)}</Cell>;
            })}</tr>;
          })}</tbody>
        </table>
      </div>);
      continue;
    }
    var para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,2}\s|[-•*]\s|\|)/.test(lines[i].trim())) { para.push(lines[i].trim()); i++; }
    out.push(<p key={"p" + i} style={{ margin: "0 0 10px" }}>{inline(para.join(" "), i)}</p>);
  }
  return <div style={{ color: "var(--text-body)", fontSize: 14, lineHeight: 1.6, maxWidth: "72ch" }}>{out}</div>;
}

var card = { background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 16 };
var lbl = { display: "block", color: "var(--text-secondary)", fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 5 };
var inp = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", fontSize: 14, fontFamily: "inherit" };
var btnP = { padding: "10px 18px", borderRadius: 10, border: "none", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" };
var btnS = { padding: "9px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" };
var CSS = "@keyframes kh-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.kh-in{animation:kh-in .3s cubic-bezier(.2,.8,.2,1) both}" +
  ".kh-row{transition:border-color .15s, background .15s}.kh-row:hover{border-color:var(--purple)!important;background:var(--bg-card-inner)}" +
  ".kh-search:focus{outline:2px solid var(--purple);outline-offset:1px}" +
  "@media (prefers-reduced-motion: reduce){.kh-in{animation:none}}";

export default function KnowledgeHub() {
  var auth = useAuth();
  var [d, setD] = useState(null);
  var [err, setErr] = useState(null);
  var [q, setQ] = useState("");
  var [cat, setCat] = useState("all");
  var [openId, setOpenId] = useState(null);
  var [editing, setEditing] = useState(null); // null | "new" | doc
  var [notice, setNotice] = useState(null);
  var searchRef = useRef(null);
  var load = useCallback(async function () {
    setErr(null);
    try {
      var r = await auth.authFetch("/api/dialpad/knowledge?action=list");
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
      setD(j);
    } catch (e) { setErr(e.message); }
  }, [auth]);
  useEffect(function () { load(); }, [load]);

  var qw = useMemo(function () { return words(q); }, [q]);
  var results = useMemo(function () {
    if (!d) return [];
    return d.docs.map(function (doc) { var s = scoreDoc(doc, qw); return s ? Object.assign({ doc: doc }, s) : null; })
      .filter(function (x) { return x && (cat === "all" || x.doc.category === cat); })
      .sort(function (a, b) { return b.score - a.score || a.doc.title.localeCompare(b.doc.title); });
  }, [d, qw, cat]);
  var counts = useMemo(function () {
    var c = {};
    if (d) d.docs.forEach(function (doc) { if (scoreDoc(doc, qw)) c[doc.category] = (c[doc.category] || 0) + 1; });
    return c;
  }, [d, qw]);

  async function post(body) {
    var r = await auth.authFetch("/api/dialpad/knowledge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.success) throw new Error(j.error || "HTTP " + r.status);
    return j;
  }

  if (err && !d) return <div role="alert" style={Object.assign({}, card, { padding: 18, color: "var(--red)" })}>The Knowledge Hub could not load: {err} <button onClick={load} style={btnS}>Try again</button></div>;
  if (!d) return <div style={Object.assign({}, card, { padding: 30, color: "var(--text-secondary)", textAlign: "center" })}>Loading policies…</div>;

  var open = openId != null ? d.docs.find(function (x) { return x.id === openId; }) : null;
  var total = d.docs.length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="kh-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 14, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, color: "var(--text-primary)", fontSize: 22, fontWeight: 800 }}>Knowledge Hub</h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 3 }}>Our policies and procedures. Search before you quote, refund or promise.</div>
        </div>
        {d.can_edit && !d.not_configured && !editing && <button onClick={function () { setEditing("new"); setOpenId(null); setNotice(null); }} style={btnP}>＋ Add a policy</button>}
      </div>

      {d.not_configured && <div role="status" style={{ padding: "12px 16px", borderRadius: 12, background: tint("var(--orange)", 10), border: "1px solid " + tint("var(--orange)", 35), color: "var(--text-body)", fontSize: 13.5 }}>
        {d.can_edit ? <>The Knowledge Hub switches on when <b>{d.not_configured}</b> is run in Supabase.</> : <>The Knowledge Hub isn't set up yet. Ask your manager.</>}
      </div>}
      {notice && <div role="status" style={{ padding: "10px 14px", borderRadius: 12, background: tint(notice.warn ? "var(--orange)" : "var(--green)", 10), border: "1px solid " + tint(notice.warn ? "var(--orange)" : "var(--green)", 35), color: "var(--text-body)", fontSize: 13 }}>{notice.text}</div>}

      {editing && <Editor doc={editing === "new" ? null : editing} categories={d.categories} post={post}
        onCancel={function () { setEditing(null); }}
        onSaved={function (doc, warning) {
          // Show the saved policy straight away; the reload (signed links) follows.
          setD(function (cur) { return cur ? Object.assign({}, cur, { docs: cur.docs.filter(function (x) { return x.id !== doc.id; }).concat([doc]) }) : cur; });
          setEditing(null); setNotice({ text: warning || "Saved “" + doc.title + "”.", warn: !!warning }); setOpenId(doc.id); load();
        }} />}

      {!d.not_configured && !editing && (
        <>
          <div className="kh-in" style={{ position: "relative" }}>
            <span aria-hidden="true" style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", fontSize: 17, opacity: .7 }}>🔍</span>
            <input ref={searchRef} className="kh-search" type="search" value={q} onChange={function (e) { setQ(e.target.value); setOpenId(null); }}
              placeholder={total ? "Search " + total + " polic" + (total === 1 ? "y" : "ies") + " — e.g. data transfer, deposit, warranty" : "Search policies"}
              aria-label="Search policies" autoComplete="off"
              style={Object.assign({}, inp, { padding: "14px 16px 14px 46px", fontSize: 16, borderRadius: 14 })} />
          </div>
          <div role="radiogroup" aria-label="Category" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[["all", "All", "var(--text-primary)"]].concat(d.categories.map(function (k) { return [k, catOf(k).icon + " " + catOf(k).label, catOf(k).color]; })).map(function (c) {
              var n = c[0] === "all" ? Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0) : (counts[c[0]] || 0);
              if (c[0] !== "all" && !n && cat !== c[0]) return null;
              var on = cat === c[0];
              return <button key={c[0]} role="radio" aria-checked={on} onClick={function () { setCat(c[0]); setOpenId(null); }}
                style={{ padding: "6px 13px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", border: "1px solid " + (on ? c[2] : "var(--border)"), background: on ? tint(c[2], 13) : "transparent", color: on ? c[2] : "var(--text-secondary)" }}>{c[1]} <span style={{ opacity: .7, fontVariantNumeric: "tabular-nums" }}>{n}</span></button>;
            })}
          </div>

          {!total && <div style={Object.assign({}, card, { padding: 34, textAlign: "center", color: "var(--text-secondary)" })}>
            {d.can_edit ? <>No policies yet. <button onClick={function () { setEditing("new"); }} style={Object.assign({}, btnS, { color: "var(--purple)", fontWeight: 700, marginLeft: 6 })}>Add the first one</button></> : "No policies have been added yet."}
          </div>}
          {total > 0 && !results.length && <div style={Object.assign({}, card, { padding: 24, textAlign: "center", color: "var(--text-secondary)" })}>Nothing matches “{q}”{cat !== "all" ? " in " + catOf(cat).label : ""}. Try fewer words{cat !== "all" ? " or All categories" : ""}.</div>}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start" }}>
            {results.length > 0 && <div style={{ display: "grid", gap: 8, flex: open ? "1 1 260px" : "1 1 100%", maxWidth: open ? 380 : "none", minWidth: 0 }}>
              {results.map(function (r, i) {
                var doc = r.doc, c = catOf(doc.category), on = openId === doc.id;
                var snip = q ? snippet(doc, qw) : (doc.body ? snippet(doc, []) : "");
                return <button key={doc.id} className="kh-row kh-in" onClick={function () { setOpenId(on ? null : doc.id); }} aria-expanded={on}
                  style={Object.assign({}, card, { animationDelay: Math.min(i, 12) * 30 + "ms", textAlign: "left", cursor: "pointer", padding: "12px 14px", display: "grid", gap: 5, fontFamily: "inherit", borderColor: on ? "var(--purple)" : "var(--border-light)", background: on ? "var(--bg-card-inner)" : "var(--bg-card)" })}>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 14.5, flex: "1 1 auto" }}><Mark text={doc.title} q={qw} /></span>
                    {doc.path && <span style={{ fontSize: 10.5, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: tint("var(--red)", 12), color: "var(--red)" }}>PDF</span>}
                  </span>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11.5, color: "var(--text-secondary)" }}>
                    <span style={{ color: c.color, fontWeight: 700 }}>{c.icon} {c.label}</span><span>· updated {fmtDay(doc.updated_at)}</span>
                    {q && r.where !== "title" && <span>· found in {r.where === "pdf" ? "the PDF" : "the text"}</span>}
                  </span>
                  {snip && !open && <span style={{ fontSize: 12.5, color: "var(--text-body)", lineHeight: 1.45 }}><Mark text={snip} q={qw} /></span>}
                </button>;
              })}
            </div>}
            {open && <Detail doc={open} canEdit={d.can_edit} post={post}
              onClose={function () { setOpenId(null); }}
              onEdit={function () { setEditing(open); setNotice(null); }}
              onRemoved={function () { setOpenId(null); setNotice({ text: "Removed “" + open.title + "”." }); load(); }} />}
          </div>
        </>
      )}
    </div>
  );
}

function Detail({ doc, canEdit, post, onClose, onEdit, onRemoved }) {
  var c = catOf(doc.category);
  var [err, setErr] = useState(null);
  async function remove() {
    if (!window.confirm("Remove “" + doc.title + "” from the Knowledge Hub? This can't be undone.")) return;
    try { await post({ action: "remove", id: doc.id }); onRemoved(); } catch (e) { setErr(e.message); }
  }
  return (
    <article className="kh-in" style={Object.assign({}, card, { padding: 20, display: "grid", gap: 14, flex: "999 1 420px", minWidth: 0 })}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ color: c.color, fontSize: 11.5, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase" }}>{c.icon} {c.label}</div>
          <h3 style={{ margin: "4px 0 2px", color: "var(--text-primary)", fontSize: 20, fontWeight: 800, textWrap: "balance" }}>{doc.title}</h3>
          <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>Updated {fmtDay(doc.updated_at)}{doc.updated_by ? " by " + doc.updated_by : ""}</div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {canEdit && <button onClick={onEdit} style={btnS}>Edit</button>}
          {canEdit && <button onClick={remove} style={Object.assign({}, btnS, { color: "var(--red)" })}>Remove</button>}
          <button onClick={onClose} aria-label="Close" style={btnS}>✕</button>
        </div>
      </div>
      {doc.path && (doc.url
        ? <a href={doc.url} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-card-inner)", textDecoration: "none" }}>
            <span style={{ fontSize: 22 }}>📄</span>
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ color: "var(--text-primary)", display: "block" }}>Open the PDF</b><span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{doc.file_name || "policy.pdf"} · opens in a new tab</span></span>
            <span style={{ color: "var(--cyan)", fontWeight: 800 }}>↗</span>
          </a>
        : <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>The PDF could not be opened. Reload the page and try again.</div>)}
      {doc.body ? <Body text={doc.body} /> : (!doc.path ? null : <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>This policy is the PDF above.</div>)}
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
    </article>
  );
}

function Editor({ doc, categories, post, onCancel, onSaved }) {
  var [title, setTitle] = useState(doc ? doc.title : "");
  var [category, setCategory] = useState(doc ? doc.category : "general");
  var [body, setBody] = useState(doc ? doc.body || "" : "");
  var [file, setFile] = useState(null);
  var [removeFile, setRemoveFile] = useState(false);
  var [busy, setBusy] = useState(false);
  var [err, setErr] = useState(null);
  var [preview, setPreview] = useState(false);
  var hasPdf = !!(file || (doc && doc.path && !removeFile));
  async function save() {
    setBusy(true); setErr(null);
    try {
      var j = await post({ action: "save", id: doc ? doc.id : null, doc: { title: title, category: category, body: body }, file: file, remove_file: removeFile });
      onSaved(j.doc, j.warning);
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  return (
    <section className="kh-in" style={Object.assign({}, card, { padding: 20, display: "grid", gap: 14 })}>
      <div style={{ color: "var(--text-primary)", fontWeight: 800, fontSize: 16 }}>{doc ? "Edit policy" : "Add a policy"}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <label><span style={lbl}>Title — what people will search for</span><input value={title} onChange={function (e) { setTitle(e.target.value); }} placeholder="e.g. Data Transfer Process: Phones" style={inp} /></label>
        <label><span style={lbl}>Category</span><select value={category} onChange={function (e) { setCategory(e.target.value); }} style={inp}>{categories.map(function (k) { return <option key={k} value={k}>{catOf(k).label}</option>; })}</select></label>
      </div>
      <div>
        <span style={lbl}>PDF (optional)</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label style={Object.assign({}, btnS, { color: "var(--cyan)", fontWeight: 700 })}>{file ? "✓ " + file.name : doc && doc.path && !removeFile ? "Replace the PDF" : "Choose a PDF"}
            <input type="file" accept="application/pdf" style={{ display: "none" }} onChange={async function (e) { var f = e.target.files && e.target.files[0]; if (!f) return; if (f.size > 3 * 1024 * 1024) { setErr("That PDF is over 3 MB. Save it smaller and try again."); return; } setErr(null); var b = await toB64(f); setFile(b); setRemoveFile(false); if (!title) setTitle(f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ")); }} /></label>
          {doc && doc.path && !file && !removeFile && <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Current: {doc.file_name || "policy.pdf"} · <button onClick={function () { setRemoveFile(true); }} style={{ background: "none", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 12.5, padding: 0 }}>remove it</button></span>}
          {removeFile && <span style={{ fontSize: 12.5, color: "var(--orange)" }}>The PDF will be removed. <button onClick={function () { setRemoveFile(false); }} style={{ background: "none", border: "none", color: "var(--cyan)", cursor: "pointer", fontSize: 12.5, padding: 0 }}>Keep it</button></span>}
          {file && <button onClick={function () { setFile(null); }} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 12.5 }}>clear</button>}
        </div>
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 5 }}>Up to 3 MB. Its text is read once so search can find words inside it.</div>
      </div>
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <span style={lbl}>{hasPdf ? "Typed policy (optional, shows under the PDF)" : "Typed policy"}</span>
          <button onClick={function () { setPreview(!preview); }} style={{ background: "none", border: "none", color: "var(--cyan)", cursor: "pointer", fontSize: 12.5, fontWeight: 700 }}>{preview ? "Edit" : "Preview"}</button>
        </div>
        {preview
          ? <div style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border)", minHeight: 140 }}>{body.trim() ? <Body text={body} /> : <span style={{ color: "var(--text-muted)" }}>Nothing typed yet.</span>}</div>
          : <textarea rows={12} value={body} onChange={function (e) { setBody(e.target.value); }} style={Object.assign({}, inp, { resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13, lineHeight: 1.5 })}
              placeholder={"# Payment\n- Full payment is required up front.\n- **At least $49.99 is always non-refundable.**\n\n## Pricing\n| Situation | Standard | With water treatment |\n| No replacement part | $99.99 | $149.99 |"} />}
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 5 }}># heading · ## subheading · - bullet · **bold** · | table | row | — or paste plain text.</div>
      </div>
      {err && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <button disabled={busy || !title.trim() || (!body.trim() && !hasPdf)} onClick={save} style={Object.assign({}, btnP, { opacity: busy || !title.trim() || (!body.trim() && !hasPdf) ? .5 : 1 })}>{busy ? (file ? "Saving and reading the PDF…" : "Saving…") : "Save policy"}</button>
        <button onClick={onCancel} disabled={busy} style={btnS}>Cancel</button>
      </div>
    </section>
  );
}
