// Coaching & Training (Matt, 2026-12-10).
//
//   Coaching   the hub for everything entered by hand about a person: progressive
//              discipline (employee_discipline -- the SAME table the Full Breakdown
//              reads, so a mark added here is on the breakdown the moment it is
//              saved), notes, lateness (live from WhenIWork, the Attendance rule),
//              and PDFs such as signed coaching forms (private employee-docs bucket).
//   Training   technician level 1-5 (lib/training.js), board-level training start,
//              "board-level repair capable", plan and notes, and a sign-off for
//              every level change: who signed it and when.
//
// WHO: Matt -- "Coaching section is only viewable to Tech manager and Area
// manager/Admin"; "ARM will be able to view and assign current training level, as
// well as Area Manager/Admin". So: admin role, or the Advanced Repair Manager duty.
// Removing a disciplinary mark or a document stays admin-only (a record of
// something that happened is not edited away by the person it is about's manager).
//
// Pay is never read here. New tables degrade with `not_configured` naming the
// migration; every other error is loud.
//
// GET  ?action=access                     any signed-in: { allowed }
// GET  ?action=hub                        admin/ARM: everyone's coaching + training
// POST {action:"add_mark", name, mark:{mark_date, level, reason, note}}
// POST {action:"remove_mark", id}                                    admin
// POST {action:"add_note", name, note:{note_date, kind, body}}
// POST {action:"remove_note", id}                                    who wrote it, or admin
// POST {action:"upload_doc", name, doc:{title, doc_type, mark_id}, file:{data, media_type, name}}
// POST {action:"remove_doc", id}                                     admin
// POST {action:"set_training", name, training:{level, signed_by, signed_on, sign_note,
//        board_training_started_on, board_capable, plan, notes}}
// POST {action:"add_announcement", announcement:{posted_on, title, body, channel, audience}}   admin
// POST {action:"remove_announcement", id}                                                    admin
//
// Announcements (Matt, 2026-12-22): "a section where I can record announcements or
// policy changes I communicate to staff via Slack ... just be for a log/paper
// trail." Table staff_announcements (sql/migration_knowledge_hub.sql). Nothing is
// posted anywhere; admins write, the ARM can read.
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { isMissingTable, storeKeyFromName } from "@/lib/constants";
import { buildResolver, resolveNamePersonish } from "@/lib/roster-resolver";
import { callerDuties } from "@/lib/duties-server";
import { wiwToken, wiwGet } from "@/lib/wheniwork";
import { buildAttendance, localDay, LATE_AFTER_MIN } from "@/lib/attendance";
import { LEVELS, levelInfo, levelChangeProblem, traineeEndsOn, TRAINEE_MONTHS } from "@/lib/training";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

var MIGRATION = "sql/migration_coaching_training.sql";
var MARK_LEVELS = ["coaching", "verbal", "written", "final"];
var NOTE_KINDS = ["note", "lateness", "praise"];
var DOC_TYPES = ["coaching_form", "training", "other"];
var DOCS_BUCKET = "employee-docs";
var ANN_MIGRATION = "sql/migration_knowledge_hub.sql";
var AUDIENCES = ["all", "fishers", "bloomington", "indianapolis", "managers"];
var LATE_DAYS = 90;

function json(d, s) { return NextResponse.json(d, { status: s || 200 }); }
function missingCol(e) { return e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the '.*' column/i.test(e.message || "")); }
function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function text(v, max) { var s = v == null ? "" : String(v).trim(); return s ? s.slice(0, max || 200) : null; }

async function gate(request) {
  var g = await requireAuth(request, { requiredRoles: ["admin", "manager", "employee"] });
  if (!g.authorized) return { response: g.response };
  var who = await callerDuties(supabase, g.result);
  var isArm = who.duties.indexOf("advanced_repair_manager") >= 0;
  return { g: g, who: who, allowed: g.result.role === "admin" || isArm, isAdmin: g.result.role === "admin", by: who.name || g.result.name || g.result.email };
}

// Read a table that may not exist yet. Returns { rows, missing }.
async function soft(q, label) {
  var r = await q;
  if (r.error) {
    if (isMissingTable(r.error) || missingCol(r.error)) return { rows: [], missing: true };
    throw new Error(label + ": " + r.error.message);
  }
  return { rows: r.data || [], missing: false };
}

export async function GET(request) {
  var a = await gate(request);
  if (a.response) return a.response;
  var action = new URL(request.url).searchParams.get("action") || "hub";
  if (action === "access") return json({ success: true, allowed: a.allowed, is_admin: a.isAdmin });
  if (!a.allowed) return json({ success: false, error: "Coaching & Training is for the Area Manager, admins and the Advanced Repair Manager." }, 403);
  if (action !== "hub") return json({ success: false, error: "unknown action: " + action }, 400);

  try {
    var ro = await supabase.from("employee_roster").select("name, store, aliases, active").eq("active", true).order("name");
    if (ro.error) throw new Error("employee_roster: " + ro.error.message);
    var roster = ro.data || [];
    var map = buildResolver(roster).map;

    var rec = await soft(supabase.from("employee_records").select("employee, position, start_date, home_store"), "employee_records");
    var marks = await soft(supabase.from("employee_discipline").select("*").order("mark_date", { ascending: false }).order("id", { ascending: false }), "employee_discipline");
    var training = await soft(supabase.from("employee_training").select("*"), "employee_training");
    var signoffs = await soft(supabase.from("employee_training_signoffs").select("*").order("signed_on", { ascending: false }).order("id", { ascending: false }), "employee_training_signoffs");
    var notes = await soft(supabase.from("employee_notes").select("*").order("note_date", { ascending: false }).order("id", { ascending: false }), "employee_notes");
    var docs = await soft(supabase.from("employee_documents").select("*").order("uploaded_at", { ascending: false }), "employee_documents");
    var ann = await soft(supabase.from("staff_announcements").select("*").order("posted_on", { ascending: false }).order("id", { ascending: false }), "staff_announcements");
    for (var i = 0; i < docs.rows.length; i++) {
      var su = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(docs.rows[i].path, 3600);
      docs.rows[i].url = su.data ? su.data.signedUrl : null;
    }
    function group(rows) { var o = {}; rows.forEach(function (r) { (o[r.employee] = o[r.employee] || []).push(r); }); return o; }
    var recBy = {}; rec.rows.forEach(function (r) { recBy[r.employee] = r; });
    var trBy = {}; training.rows.forEach(function (r) { trBy[r.employee] = r; });
    var mkBy = group(marks.rows), soBy = group(signoffs.rows), ntBy = group(notes.rows), dcBy = group(docs.rows);

    // Lateness, live (the Attendance tab's rule: the raw punch, more than 5 minutes).
    var now = new Date(), today = localDay(now);
    var lateBy = {}, lateError = null;
    try {
      var from = addDays(today, -(LATE_DAYS - 1));
      var token = await wiwToken();
      var res = await Promise.all([
        wiwGet("/shifts?start=" + from + "&end=" + addDays(today, 1) + "&include_objects=true", token),
        wiwGet("/times?start=" + from + "&end=" + addDays(today, 1), token),
      ]);
      var att = buildAttendance({ shifts: res[0].shifts, users: res[0].users, locations: res[0].locations, times: res[1].times, punches: res[1].punches, from: from, to: today, now: now, storeOf: storeKeyFromName });
      var notTracked = {}; (att.not_tracked || []).forEach(function (n) { var nm = resolveNamePersonish(String(n.employee || ""), map); if (nm) notTracked[nm] = true; });
      att.rows.forEach(function (r) {
        var nm = resolveNamePersonish(String(r.employee || "").trim(), map); if (!nm) return;
        var o = lateBy[nm] || (lateBy[nm] = { judged: 0, late: 0, no_punch: 0, incidents: [] });
        if (r.status === "on_time" || r.status === "late" || r.status === "no_punch") o.judged++;
        if (r.status === "late" || r.status === "no_punch") {
          if (r.status === "late") o.late++; else o.no_punch++;
          o.incidents.push({ date: r.date, store: r.store, status: r.status, scheduled: r.scheduled, punched: r.punched, minutes_late: r.minutes_late, seconds_late: r.seconds_late });
        }
      });
      Object.keys(notTracked).forEach(function (n) { lateBy[n] = { not_tracked: true }; });
      Object.keys(lateBy).forEach(function (n) { if (lateBy[n].incidents) lateBy[n].incidents.sort(function (x, y) { return x.date < y.date ? 1 : -1; }); });
    } catch (e) { lateError = e.message; console.error("[coaching] attendance", e.message); }

    var people = roster.map(function (r) {
      var rc = recBy[r.name] || {};
      var t = trBy[r.name] || null;
      return {
        name: r.name, store: rc.home_store || r.store, position: rc.position || null, start_date: rc.start_date || null,
        trainee_ends_on: traineeEndsOn(rc.start_date || null),
        training: t ? Object.assign({}, t, { title: t.level ? levelInfo(t.level).title : null }) : null,
        signoffs: soBy[r.name] || [], marks: mkBy[r.name] || [], notes: ntBy[r.name] || [], docs: dcBy[r.name] || [],
        lateness: lateError ? null : (lateBy[r.name] || { judged: 0, late: 0, no_punch: 0, incidents: [] }),
      };
    });

    var missing = training.missing || signoffs.missing || notes.missing || docs.missing;
    return json({
      success: true, today: today, people: people, levels: LEVELS, trainee_months: TRAINEE_MONTHS,
      mark_levels: MARK_LEVELS, note_kinds: NOTE_KINDS, doc_types: DOC_TYPES,
      announcements: ann.rows, announcements_unavailable: ann.missing ? ANN_MIGRATION : null, audiences: AUDIENCES,
      late_days: LATE_DAYS, late_after_min: LATE_AFTER_MIN, late_error: lateError,
      not_configured: missing ? MIGRATION : null, discipline_unavailable: marks.missing,
      me: { name: a.who.name, is_admin: a.isAdmin },
    });
  } catch (e) {
    console.error("[coaching] GET", e.message);
    return json({ success: false, error: e.message }, 500);
  }
}

export async function POST(request) {
  var a = await gate(request);
  if (a.response) return a.response;
  if (!a.allowed) return json({ success: false, error: "Coaching & Training is for the Area Manager, admins and the Advanced Repair Manager." }, 403);
  var body;
  try { body = await request.json(); } catch (e) { return json({ success: false, error: "JSON body required" }, 400); }
  var today = localDay(new Date());
  function day(v, label, required) {
    if (v == null || v === "") { if (required) throw new Error(label + " is required."); return null; }
    var s = String(v);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(new Date(s + "T12:00:00Z"))) throw new Error(label + " must be a date.");
    if (s > today) throw new Error(label + " can't be in the future.");
    return s;
  }
  async function onRoster(name) {
    var r = await supabase.from("employee_roster").select("name").eq("name", name).eq("active", true).limit(1);
    if (r.error) throw new Error("employee_roster: " + r.error.message);
    return !!(r.data && r.data.length);
  }
  function notCfg() { return json({ success: false, error: "Run " + MIGRATION + " in Supabase first." }, 503); }
  var act = body.action;
  try {
    var name = String(body.name || "").trim();
    var needsName = ["add_mark", "add_note", "upload_doc", "set_training"].indexOf(act) >= 0;
    if (needsName && (!name || !(await onRoster(name)))) return json({ success: false, error: "No active roster row named " + name }, 404);

    if (act === "add_mark") {
      var m = body.mark || {};
      if (MARK_LEVELS.indexOf(m.level) < 0) return json({ success: false, error: "Pick a level: coaching, verbal, written or final." }, 400);
      var reason = text(m.reason, 160);
      if (!reason) return json({ success: false, error: "Say what it was for — the reason is the record." }, 400);
      var ins = await supabase.from("employee_discipline").insert({ employee: name, mark_date: day(m.mark_date, "Date", true), level: m.level, reason: reason, note: text(m.note, 2000), recorded_by: a.by }).select("*").single();
      if (ins.error) { if (isMissingTable(ins.error)) return json({ success: false, error: "Run sql/migration_employee_records.sql in Supabase first." }, 503); throw new Error(ins.error.message); }
      return json({ success: true, mark: ins.data });
    }
    if (act === "remove_mark") {
      if (!a.isAdmin) return json({ success: false, error: "Only an admin removes a disciplinary mark." }, 403);
      var del = await supabase.from("employee_discipline").delete().eq("id", parseInt(body.id, 10)).select("id");
      if (del.error) throw new Error(del.error.message);
      if (!del.data || !del.data.length) return json({ success: false, error: "That mark is already gone." }, 404);
      return json({ success: true });
    }
    if (act === "add_note") {
      var n = body.note || {};
      var kind = NOTE_KINDS.indexOf(n.kind) >= 0 ? n.kind : "note";
      var nb = text(n.body, 2000);
      if (!nb) return json({ success: false, error: "Write the note." }, 400);
      var ni = await supabase.from("employee_notes").insert({ employee: name, note_date: day(n.note_date, "Date", true), kind: kind, body: nb, recorded_by: a.by }).select("*").single();
      if (ni.error) { if (isMissingTable(ni.error)) return notCfg(); throw new Error(ni.error.message); }
      return json({ success: true, note: ni.data });
    }
    if (act === "remove_note") {
      var cn = await supabase.from("employee_notes").select("*").eq("id", parseInt(body.id, 10)).maybeSingle();
      if (cn.error) { if (isMissingTable(cn.error)) return notCfg(); throw new Error(cn.error.message); }
      if (!cn.data) return json({ success: false, error: "That note is already gone." }, 404);
      if (!a.isAdmin && cn.data.recorded_by !== a.by) return json({ success: false, error: "Only whoever wrote it, or an admin, can remove a note." }, 403);
      var dn = await supabase.from("employee_notes").delete().eq("id", cn.data.id);
      if (dn.error) throw new Error(dn.error.message);
      return json({ success: true });
    }
    if (act === "upload_doc") {
      var f = body.file || {}, dm = body.doc || {};
      if (!f.data) return json({ success: false, error: "Attach the file (PDF or image)." }, 400);
      var mt = f.media_type || "application/pdf";
      if (!/pdf|png|jpe?g|webp/.test(mt)) return json({ success: false, error: "The file must be a PDF or an image." }, 400);
      var buf = Buffer.from(f.data, "base64");
      if (buf.length > 10 * 1024 * 1024) return json({ success: false, error: "The file is over 10 MB." }, 400);
      var title = text(dm.title, 160) || text(f.name, 160);
      if (!title) return json({ success: false, error: "Give the document a title." }, 400);
      var dt = DOC_TYPES.indexOf(dm.doc_type) >= 0 ? dm.doc_type : "coaching_form";
      var ext = /pdf/.test(mt) ? "pdf" : /jpe?g/.test(mt) ? "jpg" : /webp/.test(mt) ? "webp" : "png";
      var path = name.replace(/[^A-Za-z0-9]+/g, "-") + "/" + dt + "-" + Date.now() + "." + ext;
      var up = await supabase.storage.from(DOCS_BUCKET).upload(path, buf, { contentType: mt, upsert: false });
      if (up.error) {
        if (/bucket not found/i.test(up.error.message || "")) return json({ success: false, error: "Run sql/migration_store_ops.sql in Supabase first -- the employee-docs bucket is not there." }, 503);
        throw new Error("Could not store the file: " + up.error.message);
      }
      var markId = dm.mark_id ? parseInt(dm.mark_id, 10) : null;
      var di = await supabase.from("employee_documents").insert({ employee: name, doc_type: dt, title: title, path: path, file_name: text(f.name, 160), mark_id: markId > 0 ? markId : null, uploaded_by: a.by }).select("*").single();
      if (di.error) { await supabase.storage.from(DOCS_BUCKET).remove([path]); if (isMissingTable(di.error)) return notCfg(); throw new Error(di.error.message); }
      var sg = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, 3600);
      di.data.url = sg.data ? sg.data.signedUrl : null;
      return json({ success: true, doc: di.data });
    }
    if (act === "remove_doc") {
      if (!a.isAdmin) return json({ success: false, error: "Only an admin removes a document." }, 403);
      var cd = await supabase.from("employee_documents").select("*").eq("id", parseInt(body.id, 10)).maybeSingle();
      if (cd.error) { if (isMissingTable(cd.error)) return notCfg(); throw new Error(cd.error.message); }
      if (!cd.data) return json({ success: false, error: "That document is already gone." }, 404);
      var dd = await supabase.from("employee_documents").delete().eq("id", cd.data.id);
      if (dd.error) throw new Error(dd.error.message);
      await supabase.storage.from(DOCS_BUCKET).remove([cd.data.path]);
      return json({ success: true });
    }
    if (act === "add_announcement") {
      if (!a.isAdmin) return json({ success: false, error: "Only an admin records an announcement." }, 403);
      var an = body.announcement || {};
      var ab = an.body == null ? "" : String(an.body).trim().slice(0, 20000);
      if (!ab) return json({ success: false, error: "Paste the announcement — the text is the record." }, 400);
      var ai = await supabase.from("staff_announcements").insert({
        posted_on: day(an.posted_on, "Date sent", true), title: text(an.title, 160), body: ab,
        channel: text(an.channel, 40) || "Slack", audience: AUDIENCES.indexOf(an.audience) >= 0 ? an.audience : "all", recorded_by: a.by,
      }).select("*").single();
      if (ai.error) { if (isMissingTable(ai.error)) return json({ success: false, error: "Run " + ANN_MIGRATION + " in Supabase first." }, 503); throw new Error(ai.error.message); }
      return json({ success: true, announcement: ai.data });
    }
    if (act === "remove_announcement") {
      if (!a.isAdmin) return json({ success: false, error: "Only an admin removes an announcement." }, 403);
      var ad = await supabase.from("staff_announcements").delete().eq("id", parseInt(body.id, 10)).select("id");
      if (ad.error) { if (isMissingTable(ad.error)) return json({ success: false, error: "Run " + ANN_MIGRATION + " in Supabase first." }, 503); throw new Error(ad.error.message); }
      if (!ad.data || !ad.data.length) return json({ success: false, error: "That announcement is already gone." }, 404);
      return json({ success: true });
    }
    if (act === "set_training") {
      var t = body.training || {};
      var cur = await supabase.from("employee_training").select("*").eq("employee", name).maybeSingle();
      if (cur.error) { if (isMissingTable(cur.error)) return notCfg(); throw new Error(cur.error.message); }
      var prev = cur.data || null;
      var row = { employee: name, updated_by: a.by, updated_at: new Date().toISOString() };
      function has(k) { return Object.prototype.hasOwnProperty.call(t, k); }
      if (has("board_training_started_on")) row.board_training_started_on = day(t.board_training_started_on, "Board-level training start");
      if (has("board_capable")) row.board_capable = !!t.board_capable;
      if (has("plan")) row.plan = text(t.plan, 4000);
      if (has("notes")) row.notes = text(t.notes, 4000);
      var boardStart = has("board_training_started_on") ? row.board_training_started_on : (prev ? prev.board_training_started_on : null);

      var signoff = null;
      var newLevel = t.level == null || t.level === "" ? null : parseInt(t.level, 10);
      var oldLevel = prev ? prev.level : null;
      if (newLevel != null && newLevel !== oldLevel) {
        var signedOn = day(t.signed_on, "Sign-off date", true);
        var signedBy = text(t.signed_by, 80);
        // First time a level is set it is a setup, not a promotion: it still needs
        // a name on it, which defaults to whoever is entering it.
        if (!signedBy && oldLevel != null) return json({ success: false, error: "Who signed off the move? (store lead, ARM or Area Manager)" }, 400);
        var rs = await supabase.from("employee_records").select("start_date").eq("employee", name).maybeSingle();
        var startDate = rs.data ? rs.data.start_date : null;
        var problem = levelChangeProblem(oldLevel, newLevel, signedOn, startDate, boardStart);
        if (problem) return json({ success: false, error: problem }, 400);
        row.level = newLevel; row.level_since = signedOn;
        signoff = { employee: name, from_level: oldLevel, to_level: newLevel, signed_on: signedOn, signed_by: signedBy || a.by, note: text(t.sign_note, 1000) || (oldLevel == null ? "Level first recorded" : null), recorded_by: a.by };
      }
      var up2 = await supabase.from("employee_training").upsert(row, { onConflict: "employee" }).select("*").single();
      if (up2.error) { if (isMissingTable(up2.error)) return notCfg(); throw new Error(up2.error.message); }
      if (signoff) {
        var si = await supabase.from("employee_training_signoffs").insert(signoff).select("*").single();
        if (si.error) throw new Error("The level was saved but the sign-off was not: " + si.error.message);
        signoff = si.data;
      }
      return json({ success: true, training: up2.data, signoff: signoff });
    }
    return json({ success: false, error: "unknown action: " + act }, 400);
  } catch (e) {
    var bad = /required|must be|can't be/.test(e.message);
    if (!bad) console.error("[coaching] POST", act, e.message);
    return json({ success: false, error: e.message }, bad ? 400 : 500);
  }
}
