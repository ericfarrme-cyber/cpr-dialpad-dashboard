// Knowledge Hub (Matt, 2026-12-22): internal policies and procedures on the store
// dashboard. A policy is typed in, uploaded as a PDF, or both.
//
// WHO: every signed-in role reads and searches; only admins add, edit or remove
// ("a section where I can upload our internal policies/procedures").
//
// Search runs in the browser over the list this returns (title, category, typed
// text and the text read out of each PDF), so the list is complete, never paged.
// PDF text is read once, on upload, by AI_MODEL. These are our own policies, not
// customer data. If the read fails the policy still saves and says search covers
// its title only; nothing is silently dropped.
//
// GET  ?action=list
// POST {action:"save", id?, doc:{title, category, body}, file?:{data, media_type, name}, remove_file?}   admin
// POST {action:"remove", id}                                                                            admin
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { isMissingTable, AI_MODEL } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

var MIGRATION = "sql/migration_knowledge_hub.sql";
var BUCKET = "knowledge";
var CATEGORIES = ["general", "phones", "tablets", "computers", "consoles", "store"];
// Vercel refuses request bodies over 4.5 MB, and base64 adds a third.
var MAX_FILE_BYTES = 3 * 1024 * 1024;

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function text(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max) : null; }
function notCfg() { return json({ success: false, error: "Run " + MIGRATION + " in Supabase first.", not_configured: MIGRATION }, 503); }

async function readPdfText(b64) {
  var key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  var res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: AI_MODEL, max_tokens: 8000,
      messages: [{ role: "user", content: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } },
        { type: "text", text: "Copy out all the text of this document as plain text, in reading order. Keep headings and table rows on their own lines. Output the text only, with no preamble." },
      ] }],
    }),
  });
  if (!res.ok) throw new Error("PDF read failed (" + res.status + ")");
  var j = await res.json();
  var t = (j.content || []).map(function (c) { return c.text || ""; }).join("\n").trim();
  if (!t) throw new Error("PDF read returned no text");
  return t.slice(0, 60000);
}

async function signed(path) {
  if (!path) return null;
  var s = await supabase.storage.from(BUCKET).createSignedUrl(path, 6 * 3600);
  return s.data ? s.data.signedUrl : null;
}

export async function GET(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin", "manager", "employee"] });
  if (!g.authorized) return g.response;
  var action = new URL(request.url).searchParams.get("action") || "list";
  if (action !== "list") return json({ success: false, error: "unknown action: " + action }, 400);
  try {
    var r = await supabase.from("knowledge_docs").select("id, title, category, body, path, file_name, search_text, created_by, created_at, updated_by, updated_at").order("title").order("id");
    if (r.error) {
      if (isMissingTable(r.error)) return json({ success: true, docs: [], categories: CATEGORIES, can_edit: g.result.role === "admin", not_configured: MIGRATION });
      throw new Error("knowledge_docs: " + r.error.message);
    }
    var docs = r.data || [];
    for (var i = 0; i < docs.length; i++) docs[i].url = await signed(docs[i].path);
    return json({ success: true, docs: docs, categories: CATEGORIES, can_edit: g.result.role === "admin", not_configured: null });
  } catch (e) {
    console.error("[knowledge] GET", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin"] });
  if (!g.authorized) return g.response;
  var by = g.result.name || g.result.email;
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
  try {
    if (body.action === "remove") {
      var id = parseInt(body.id, 10);
      var cur = await supabase.from("knowledge_docs").select("id, path").eq("id", id).maybeSingle();
      if (cur.error) { if (isMissingTable(cur.error)) return notCfg(); throw new Error(cur.error.message); }
      if (!cur.data) return json({ success: false, error: "That policy is already gone." }, 404);
      var del = await supabase.from("knowledge_docs").delete().eq("id", id);
      if (del.error) throw new Error(del.error.message);
      if (cur.data.path) await supabase.storage.from(BUCKET).remove([cur.data.path]);
      return json({ success: true });
    }
    if (body.action !== "save") return json({ success: false, error: "unknown action: " + body.action }, 400);

    var d = body.doc || {};
    var title = text(d.title, 160);
    if (!title) return json({ success: false, error: "Give the policy a title — it's what people search for." }, 400);
    var category = CATEGORIES.indexOf(d.category) >= 0 ? d.category : "general";
    var typed = text(d.body, 40000);
    var editId = body.id ? parseInt(body.id, 10) : null;

    var prev = null;
    if (editId) {
      var pr = await supabase.from("knowledge_docs").select("*").eq("id", editId).maybeSingle();
      if (pr.error) { if (isMissingTable(pr.error)) return notCfg(); throw new Error(pr.error.message); }
      if (!pr.data) return json({ success: false, error: "That policy no longer exists." }, 404);
      prev = pr.data;
    }

    var path = prev ? prev.path : null, fileName = prev ? prev.file_name : null, searchText = prev ? prev.search_text : null;
    var oldPath = null, warning = null, newPath = null;
    var f = body.file;
    if (f && f.data) {
      if ((f.media_type || "") !== "application/pdf") return json({ success: false, error: "Upload a PDF." }, 400);
      var buf = Buffer.from(f.data, "base64");
      if (buf.length > MAX_FILE_BYTES) return json({ success: false, error: "That PDF is over 3 MB. Save it smaller (File → Reduce size / Print to PDF) and try again." }, 400);
      newPath = "policies/" + Date.now() + "-" + title.replace(/[^A-Za-z0-9]+/g, "-").slice(0, 60) + ".pdf";
      var up = await supabase.storage.from(BUCKET).upload(newPath, buf, { contentType: "application/pdf", upsert: false });
      if (up.error) {
        if (/bucket not found/i.test(up.error.message || "")) return notCfg();
        throw new Error("Could not store the PDF: " + up.error.message);
      }
      oldPath = path; path = newPath; fileName = text(f.name, 160);
      try { searchText = await readPdfText(f.data); }
      catch (e) { searchText = null; warning = "Saved, but the PDF's text could not be read (" + e.message + "), so search will only find it by its title and category."; console.error("[knowledge] pdf text", e.message); }
    } else if (body.remove_file && path) {
      oldPath = path; path = null; fileName = null; searchText = null;
    }
    if (!typed && !path) {
      if (newPath) await supabase.storage.from(BUCKET).remove([newPath]);
      return json({ success: false, error: "Type the policy or attach a PDF — one of the two." }, 400);
    }

    var row = { title: title, category: category, body: typed, path: path, file_name: fileName, search_text: searchText, updated_by: by, updated_at: new Date().toISOString() };
    var res = editId
      ? await supabase.from("knowledge_docs").update(row).eq("id", editId).select("*").single()
      : await supabase.from("knowledge_docs").insert(Object.assign({ created_by: by }, row)).select("*").single();
    if (res.error) {
      if (newPath) await supabase.storage.from(BUCKET).remove([newPath]);
      if (isMissingTable(res.error)) return notCfg();
      throw new Error(res.error.message);
    }
    if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath]);
    res.data.url = await signed(res.data.path);
    return json({ success: true, doc: res.data, warning: warning });
  } catch (e) {
    console.error("[knowledge] POST", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}
