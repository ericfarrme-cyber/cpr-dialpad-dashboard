'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, AreaChart, Area, Legend, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis
} from "recharts";
import { STORES, TABS, APP_NAME, APP_SUBTITLE } from "@/lib/constants";
import TVLink from "@/components/TVLink";
import { ThemeToggle } from "@/components/ThemeProvider";
import PriceDemandTab from "@/components/PriceDemandTab";
import { useAuth } from "@/components/AuthProvider";
import ScheduleTab from "@/components/ScheduleTab";
import EmployeeTab from "@/components/EmployeeTab";
import EmployeeBreakdown from "@/components/EmployeeBreakdown";
import SalesTab from "@/components/SalesTab";
import ScorecardTab from "@/components/ScorecardTab";
import ComplianceTab from "@/components/ComplianceTab";
import InsightsTab from "@/components/InsightsTab";
import AdminTab from "@/components/AdminTab";
import AIAssistant from "@/components/AIAssistant";
import ProfitabilityTab from "@/components/ProfitabilityTab";
import CallPerformanceTab from "@/components/CallPerformanceTab";
import CoachingTraining from "@/components/CoachingTraining";
import LeaderboardTab from "@/components/LeaderboardTab";
import CallQualityTab from "@/components/CallQualityTab";
import AdvancedRepairsTab from "@/components/AdvancedRepairsTab";
import AdvancedRepairTrafficSummary from "@/components/AdvancedRepairTrafficSummary";
import BonusesTab from "@/components/BonusesTab";
import ReviewsTab from "@/components/ReviewsTab";
import PromotionsTab from "@/components/PromotionsTab";
import CashControlsTab from "@/components/CashControlsTab";
import AttendanceTab from "@/components/AttendanceTab";
import LaborTab from "@/components/LaborTab";
import MorningBrief from "@/components/MorningBrief";
import DailyProfitTab from "@/components/DailyProfitTab";
import ErrorBoundary from "@/components/ErrorBoundary";
import {
  fetchLiveStats,
  transformToDailyCalls, transformToHourlyMissed,
  transformToDOWMissed, transformToCallbackData, transformToProblemCalls,
  SAMPLE_HOURLY_MISSED, SAMPLE_DAILY_CALLS,
  SAMPLE_CALLBACK_DATA, SAMPLE_DOW_DATA
} from "@/lib/data";

const STORE_KEYS = Object.keys(STORES);

function StatCard({ label, value, sub, accent }) {
  return (
    <div style={{ background:"var(--bg-card)",borderRadius:12,padding:"18px 20px",borderLeft:"3px solid "+accent,minWidth:0 }}>
      <div style={{ color:"var(--text-secondary)",fontSize:11,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:"'JetBrains Mono',monospace" }}>{label}</div>
      <div style={{ color:"var(--text-primary)",fontSize:28,fontWeight:700,marginTop:4 }}>{value}</div>
      {sub && <div style={{ color:"var(--text-muted)",fontSize:12,marginTop:2 }}>{sub}</div>}
    </div>
  );
}

function SectionHeader({ title, subtitle, icon }) {
  return (
    <div style={{ marginBottom:16,display:"flex",alignItems:"center",gap:10 }}>
      <span style={{ fontSize:20 }}>{icon}</span>
      <div>
        <h2 style={{ color:"var(--text-primary)",fontSize:17,fontWeight:700,margin:0 }}>{title}</h2>
        {subtitle && <p style={{ color:"var(--text-muted)",fontSize:12,margin:"2px 0 0" }}>{subtitle}</p>}
      </div>
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div style={{ background:"var(--border-light)",border:"1px solid var(--border)",borderRadius:8,padding:"10px 14px" }}>
      <div style={{ color:"var(--text-secondary)",fontSize:11,marginBottom:6 }}>{label}</div>
      {payload.map(function(p, i) {
        return (
          <div key={i} style={{ display:"flex",alignItems:"center",gap:8,marginTop:3 }}>
            <span style={{ width:8,height:8,borderRadius:"50%",background:p.color }} />
            <span style={{ color:"var(--text-body)",fontSize:12 }}>{p.name}: <strong style={{ color:"var(--text-primary)" }}>{p.value}</strong></span>
          </div>
        );
      })}
    </div>
  );
}

function StoreToggle({ selected, onChange }) {
  return (
    <div style={{ display:"flex",gap:6,background:"var(--bg-card-inner)",borderRadius:10,padding:4,flexWrap:"wrap" }}>
      <button onClick={function(){onChange("all");}} style={{ padding:"7px 16px",borderRadius:8,border:"none",cursor:"pointer",background:selected==="all"?"var(--border)":"transparent",color:selected==="all"?"var(--text-primary)":"var(--text-muted)",fontSize:13,fontWeight:600,fontFamily:"'Space Grotesk',sans-serif" }}>All Stores</button>
      {Object.entries(STORES).map(function([key,s]) {
        return (
          <button key={key} onClick={function(){onChange(key);}} style={{ padding:"7px 16px",borderRadius:8,border:"none",cursor:"pointer",background:selected===key?s.color+"22":"transparent",color:selected===key?s.color:"var(--text-muted)",fontSize:13,fontWeight:600,fontFamily:"'Space Grotesk',sans-serif",display:"flex",alignItems:"center",gap:6 }}>
            <span style={{ width:8,height:8,borderRadius:"50%",background:s.color,display:"inline-block" }} />
            {s.name.replace("CPR ","")}
          </button>
        );
      })}
    </div>
  );
}

function DataBanner({ isLive, isLoading, isStored, lastSync, onRefresh, onLiveRefresh }) {
  var bgColor = isStored ? "#7B2FFF12" : isLive ? "#4ADE8012" : "#FBBF2412";
  var borderColor = isStored ? "#7B2FFF33" : isLive ? "#4ADE8033" : "#FBBF2433";
  var dotColor = isStored ? "var(--purple)" : isLive ? "var(--green)" : "var(--yellow)";
  var statusText = isLoading ? "Fetching live data..." : isStored ? ("Stored data - Synced " + (lastSync ? new Date(lastSync).toLocaleString() : "unknown")) : isLive ? "Live data from Dialpad API" : "Sample data";
  return (
    <div style={{ margin:"0 0 20px",padding:"10px 16px",borderRadius:8,background:bgColor,border:"1px solid "+borderColor,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8 }}>
      <div style={{ display:"flex",alignItems:"center",gap:8 }}>
        <span style={{ width:8,height:8,borderRadius:"50%",background:dotColor,animation:isLoading?"pulse 1.5s infinite":"none" }} />
        <span style={{ color:"var(--text-body)",fontSize:12 }}>{statusText}</span>
      </div>
      <div style={{ display:"flex",gap:6 }}>
        {!isLoading && (
          <>
            <button onClick={onRefresh} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:11,cursor:"pointer" }}>Reload</button>
            <button onClick={onLiveRefresh} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid #7B2FFF44",background:"#7B2FFF18",color:"var(--purple)",fontSize:11,cursor:"pointer" }}>Live Refresh</button>
          </>
        )}
      </div>
    </div>
  );
}

function AISummary({ type, dashboardData }) {
  var [summary, setSummary] = useState(null);
  var [loading, setLoading] = useState(false);
  var [error, setError] = useState(null);
  var generate = async function() {
    setLoading(true); setError(null);
    try {
      var res = await fetch("/api/dialpad/summary", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ type:type, dashboardData:dashboardData }) });
      var json = await res.json();
      if (json.success) setSummary(json.summary); else setError(json.error);
    } catch(e) { setError(e.message); }
    setLoading(false);
  };
  return (
    <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20,marginBottom:20,border:"1px solid #00D4FF33" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:summary?16:0 }}>
        <div style={{ display:"flex",alignItems:"center",gap:10 }}>
          <span style={{ fontSize:20 }}>{"🤖"}</span>
          <div>
            <div style={{ color:"var(--text-primary)",fontSize:15,fontWeight:700 }}>{"AI " + (type === "audit" ? "Coaching Report" : "Executive Summary")}</div>
            <div style={{ color:"var(--text-muted)",fontSize:11 }}>Powered by Claude</div>
          </div>
        </div>
        <button onClick={generate} disabled={loading} style={{ padding:"8px 18px",borderRadius:8,border:"none",cursor:loading?"default":"pointer",background:loading?"#00D4FF22":"linear-gradient(135deg,var(--purple),var(--cyan))",color:loading?"var(--cyan)":"#FFF",fontSize:12,fontWeight:700,animation:loading?"pulse 1.5s infinite":"none" }}>{loading?"Generating...":summary?"Refresh":"Generate Insights"}</button>
      </div>
      {error && <div style={{ padding:"8px 12px",borderRadius:6,background:"#F8717122",color:"var(--red)",fontSize:12,marginTop:12 }}>{error}</div>}
      {summary && <div style={{ color:"var(--text-body)",fontSize:13,lineHeight:1.7,whiteSpace:"pre-wrap",marginTop:8 }}>{summary}</div>}
    </div>
  );
}

function AuditTab({ rawCallData, storeFilter }) {
  var [audits, setAudits] = useState([]);
  var [employees, setEmployees] = useState([]);
  var [storePerf, setStorePerf] = useState([]);
  var [auditingId, setAuditingId] = useState(null);
  var [batchRunning, setBatchRunning] = useState(false);
  var [batchProgress, setBatchProgress] = useState({ done:0, total:0 });
  var batchAbort = useRef(false);
  var autoAuditPending = useRef(false);
  var [error, setError] = useState(null);
  var [loading, setLoading] = useState(true);
  var [auditView, setAuditView] = useState("overview");
  var [callTypeFilter, setCallTypeFilter] = useState("all");
  var [expandedEmp, setExpandedEmp] = useState(null);
  var [repeatCallers, setRepeatCallers] = useState(null);
  var [repeatLoading, setRepeatLoading] = useState(false);
  var [roster, setRoster] = useState([]);
  var [unmatched, setUnmatched] = useState([]);
  var [rosterForm, setRosterForm] = useState({ name:"", store:"fishers", aliases:"", role:"Technician" });
  var [linkingName, setLinkingName] = useState(null);
  var [actionMsg, setActionMsg] = useState(null);
  var [reviewAudits, setReviewAudits] = useState([]);
  var [reviewLoading, setReviewLoading] = useState(false);
  var [reauditRunning, setReauditRunning] = useState(false);
  var [expandedTranscript, setExpandedTranscript] = useState(null);

  useEffect(function() {
    async function load() {
      setLoading(true);
      try {
        var sp = storeFilter !== "all" ? "&store="+storeFilter : "";
        var aR = await fetch("/api/dialpad/audit?limit=1000&days=30"+sp).then(function(r){return r.json();});
        var sR = await fetch("/api/dialpad/audit?action=stores").then(function(r){return r.json();});
        if (aR.success) setAudits(aR.audits || []);
        if (sR.success) setStorePerf(sR.stores || []);
        
        try {
          var rR = await fetch("/api/dialpad/roster?action=list").then(function(r){return r.json();});
          if (rR.success) setRoster(rR.employees || []);
        } catch(e) { /* roster API may not exist yet */ }

        try {
          var cR = await fetch("/api/dialpad/roster?action=consolidated"+sp).then(function(r){return r.json();});
          if (cR.success && cR.employees && cR.employees.length > 0) { setEmployees(cR.employees); }
          else {
            var eR = await fetch("/api/dialpad/audit?action=employees"+sp).then(function(r){return r.json();});
            if (eR.success) setEmployees(eR.employees || []);
          }
        } catch(e) {
          var eR2 = await fetch("/api/dialpad/audit?action=employees"+sp).then(function(r){return r.json();});
          if (eR2.success) setEmployees(eR2.employees || []);
        }

        try {
          var uR = await fetch("/api/dialpad/roster?action=unmatched").then(function(r){return r.json();});
          if (uR.success) setUnmatched(uR.unmatched || []);
        } catch(e) { /* ok */ }
      } catch(e) { console.error("Load error:", e); }
      setLoading(false);
    }
    load();
  }, [storeFilter]);

  var filteredAudits = useMemo(function(){ return callTypeFilter==="all" ? audits : audits.filter(function(a){return a.call_type===callTypeFilter;}); }, [audits, callTypeFilter]);

  var recordedCalls = useMemo(function() {
    var ids = new Set(audits.map(function(a){return a.call_id;}));
    return rawCallData.filter(function(r){return r.target_type==="department"&&r.was_recorded==="true"&&r.direction==="inbound";})
      .filter(function(r){return storeFilter==="all"||r._storeKey===storeFilter;})
      .filter(function(r){return !ids.has(r.call_id);})
      .sort(function(a,b){return new Date(b.date_started)-new Date(a.date_started);}).slice(0,50);
  }, [rawCallData, storeFilter, audits]);

  // Consolidate store perf - merge duplicates
  var consolidatedStores = useMemo(function() {
    var map = {};
    storePerf.forEach(function(sp) {
      if (!STORES[sp.store]) return;
      if (!map[sp.store]) { map[sp.store] = Object.assign({}, sp); }
      else {
        var c = map[sp.store];
        var tw = (c.total_audits||0) + (sp.total_audits||0);
        if (tw > 0) c.avg_score = ((c.avg_score||0)*(c.total_audits||0) + (sp.avg_score||0)*(sp.total_audits||0)) / tw;
        c.total_audits = tw;
        c.opportunity_calls = (c.opportunity_calls||0) + (sp.opportunity_calls||0);
        c.current_calls = (c.current_calls||0) + (sp.current_calls||0);
      }
    });
    return Object.values(map);
  }, [storePerf]);

  // Headline audit totals — derived from the same server-aggregated store
  // performance as the per-store cards below, so the top "Calls Audited" / "Avg
  // Score" numbers are accurate and never clipped by the 1000-row list fetch.
  var auditHeadline = useMemo(function() {
    var rows = consolidatedStores.filter(function(s){ return storeFilter === "all" || s.store === storeFilter; });
    var t = 0, o = 0, c = 0, weighted = 0;
    rows.forEach(function(s){
      var n = s.total_audits || 0;
      t += n;
      o += (s.opportunity_calls || 0);
      c += (s.current_calls || 0);
      weighted += (s.avg_score || 0) * n;
    });
    return { total: t, opp: o, curr: c, avg: t > 0 ? (weighted / t) : 0 };
  }, [consolidatedStores, storeFilter]);

  var runAudit = async function(call) {
    setAuditingId(call.call_id); setError(null);
    try {
      var res = await fetch("/api/dialpad/audit", { method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ callId:call.call_id, callInfo:{direction:call.direction,external_number:call.external_number,date_started:call.date_started,name:call.name,_storeKey:call._storeKey,talk_duration:call.talk_duration} }) });
      var json = await res.json();
      if (json.success && json.audit) {
        var a = json.audit;
        var cr = a.criteria || {};
        var flat = Object.assign({}, a, {
          call_id: call.call_id, date_started: call.date_started, store: a.store, phone: call.external_number,
          appt_offered: (cr.appointment_offered && cr.appointment_offered.pass) || false,
          appt_notes: (cr.appointment_offered && cr.appointment_offered.notes) || "",
          discount_mentioned: (cr.discount_mentioned && cr.discount_mentioned.pass) || false,
          discount_notes: (cr.discount_mentioned && cr.discount_mentioned.notes) || "",
          warranty_mentioned: (cr.warranty_mentioned && cr.warranty_mentioned.pass) || false,
          warranty_notes: (cr.warranty_mentioned && cr.warranty_mentioned.notes) || "",
          faster_turnaround: (cr.faster_turnaround && cr.faster_turnaround.pass) || false,
          turnaround_notes: (cr.faster_turnaround && cr.faster_turnaround.notes) || "",
          status_update_given: (cr.status_update_given && cr.status_update_given.pass) || false,
          status_notes: (cr.status_update_given && cr.status_update_given.notes) || "",
          eta_communicated: (cr.eta_communicated && cr.eta_communicated.pass) || false,
          eta_notes: (cr.eta_communicated && cr.eta_communicated.notes) || "",
          professional_tone: (cr.professional_tone && cr.professional_tone.pass) || false,
          tone_notes: (cr.professional_tone && cr.professional_tone.notes) || "",
          next_steps_explained: (cr.next_steps_explained && cr.next_steps_explained.pass) || false,
          next_steps_notes: (cr.next_steps_explained && cr.next_steps_explained.notes) || "",
        });
        setAudits(function(prev){return [flat].concat(prev);});
        return true;
      } else { if(!json.alreadyAudited) setError(json.error||"Audit failed"); return false; }
    } catch(e) { setError(e.message); return false; }
    finally { setAuditingId(null); }
  };

  var runBatch = async function() {
    setBatchRunning(true); batchAbort.current=false; var list=recordedCalls.slice(); setBatchProgress({done:0,total:list.length});
    for(var i=0;i<list.length;i++) { if(batchAbort.current)break; setAuditingId(list[i].call_id); await runAudit(list[i]); setBatchProgress({done:i+1,total:list.length}); if(i<list.length-1) await new Promise(function(r){setTimeout(r,1500);}); }
    setAuditingId(null); setBatchRunning(false);
  };

  // Auto-audit: after Live Refresh loads new calls, start batch automatically
  useEffect(function() {
    if (autoAuditPending.current && recordedCalls.length > 0 && !batchRunning) {
      autoAuditPending.current = false;
      var timer = setTimeout(function() { runBatch(); }, 2000);
      return function() { clearTimeout(timer); };
    }
    if (autoAuditPending.current && recordedCalls.length === 0) {
      autoAuditPending.current = false;
    }
  }, [recordedCalls.length, batchRunning]);

  var loadRepeatCallers = async function() {
    setRepeatLoading(true);
    try {
      var sp = storeFilter !== "all" ? "&store="+storeFilter : "";
      var res = await fetch("/api/dialpad/repeat-callers?days=7"+sp);
      var json = await res.json();
      if (json.success) setRepeatCallers(json);
    } catch(e) { console.error(e); }
    setRepeatLoading(false);
  };

  var getEmpAudits = function(name) {
    // Find all aliases for this employee from the roster
    var aliases = [name.toLowerCase()];
    roster.forEach(function(r) {
      if (r.name.toLowerCase() === name.toLowerCase()) {
        (r.aliases || []).forEach(function(a) { aliases.push(a.toLowerCase()); });
      }
    });
    return audits.filter(function(a) {
      if (!a.employee) return false;
      var empLower = a.employee.toLowerCase();
      // Direct match on name or any alias
      if (aliases.indexOf(empLower) >= 0) return true;
      // Prefix match: transcript "Ma" matches roster "Mahmoud"
      for (var i = 0; i < aliases.length; i++) {
        if (aliases[i].startsWith(empLower) && empLower.length >= 2) return true;
        if (empLower.startsWith(aliases[i]) && aliases[i].length >= 2) return true;
      }
      return false;
    });
  };

  var isOnRoster = function(empName) {
    var lower = empName.toLowerCase();
    return roster.some(function(r) {
      if (r.name.toLowerCase() === lower) return true;
      if ((r.aliases || []).some(function(a){ return a.toLowerCase() === lower; })) return true;
      return false;
    });
  };

  var linkToEmployee = async function(strayName, rosterEmpId, rosterEmp) {
    try {
      var newAliases = (rosterEmp.aliases || []).concat([strayName]);
      var res = await fetch("/api/dialpad/roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", id: rosterEmpId, aliases: newAliases })
      });
      var json = await res.json();
      if (json.success) {
        setActionMsg({ type: "success", text: '"' + strayName + '" linked to ' + rosterEmp.name + ' — reload to see merged data' });
        setLinkingName(null);
        // Refresh roster
        try {
          var rR = await fetch("/api/dialpad/roster?action=list").then(function(r){return r.json();});
          if (rR.success) setRoster(rR.employees || []);
        } catch(e) {}
        setTimeout(function(){ setActionMsg(null); }, 5000);
      }
    } catch(e) { setActionMsg({ type: "error", text: "Failed: " + e.message }); }
  };

  var deleteAudits = async function(empName, empStore) {
    if (!confirm('Delete all audits for "' + empName + '"? This cannot be undone.')) return;
    try {
      var res = await fetch("/api/dialpad/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_by_employee", employee: empName, store: empStore })
      });
      var json = await res.json();
      if (json.success) {
        setActionMsg({ type: "success", text: 'Deleted audits for "' + empName + '"' });
        setAudits(function(prev){ return prev.filter(function(a){ return a.employee !== empName; }); });
        setEmployees(function(prev){ return prev.filter(function(e){ return e.employee !== empName; }); });
        setTimeout(function(){ setActionMsg(null); }, 5000);
      } else {
        setActionMsg({ type: "error", text: json.error || "Delete failed" });
      }
    } catch(e) { setActionMsg({ type: "error", text: "Failed: " + e.message }); }
  };

  var total = filteredAudits.length;

  var loadReviewAudits = async function() {
    setReviewLoading(true);
    try {
      var res = await fetch("/api/dialpad/audit?action=low_confidence&threshold=70&limit=50");
      var json = await res.json();
      if (json.success) setReviewAudits(json.audits || []);
    } catch(e) { console.error(e); }
    setReviewLoading(false);
  };

  var excludeCall = async function(callId, reason) {
    try {
      var res = await fetch("/api/dialpad/audit", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "exclude", callId: callId, reason: reason || "Manually excluded by manager" }) });
      var json = await res.json();
      if (json.success) {
        setActionMsg({ type: "success", text: "Call excluded from scoring" });
        setAudits(function(prev) { return prev.map(function(a) { return a.call_id === callId ? Object.assign({}, a, { excluded: true, exclude_reason: reason }) : a; }); });
        setReviewAudits(function(prev) { return prev.filter(function(a) { return a.call_id !== callId; }); });
        setTimeout(function() { setActionMsg(null); }, 4000);
      }
    } catch(e) { setActionMsg({ type: "error", text: e.message }); }
  };

  var overrideCall = async function(callId, callType, notes) {
    try {
      var res = await fetch("/api/dialpad/audit", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "override", callId: callId, callType: callType, notes: notes || "" }) });
      var json = await res.json();
      if (json.success) {
        setActionMsg({ type: "success", text: "Audit overridden — reclassified as " + callType });
        if (callType === "non_scorable") {
          setAudits(function(prev) { return prev.map(function(a) { return a.call_id === callId ? Object.assign({}, a, { call_type: "non_scorable", score: 0, excluded: true }) : a; }); });
        }
        setReviewAudits(function(prev) { return prev.filter(function(a) { return a.call_id !== callId; }); });
        setTimeout(function() { setActionMsg(null); }, 4000);
      }
    } catch(e) { setActionMsg({ type: "error", text: e.message }); }
  };

  var reauditCall = async function(callId, callInfo) {
    setAuditingId(callId);
    try {
      var res = await fetch("/api/dialpad/audit", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callId: callId, callInfo: callInfo, forceReaudit: true }) });
      var json = await res.json();
      if (json.success && json.audit) {
        setActionMsg({ type: "success", text: "Re-audited: " + (json.audit.call_type) + " — " + (json.audit.score || 0) + " pts (confidence: " + (json.audit.confidence || "?") + ")" });
        setAudits(function(prev) { return prev.map(function(a) { return a.call_id === callId ? Object.assign({}, a, json.audit) : a; }); });
        setTimeout(function() { setActionMsg(null); }, 5000);
      } else {
        setActionMsg({ type: "error", text: json.error || "Re-audit failed" });
      }
    } catch(e) { setActionMsg({ type: "error", text: e.message }); }
    setAuditingId(null);
  };

  var triggerFullReaudit = async function() {
    // Triple confirmation
    if (!confirm("⚠️ RE-AUDIT ALL CALLS\n\nThis will DELETE all existing audit scores and re-score every call with the updated prompt.\n\nAre you sure?")) return;
    if (!confirm("SECOND CONFIRMATION\n\nAll current employee scores will be wiped. New scores will appear over the next 5-10 minutes as the system re-processes each call.\n\nProceed?")) return;
    var typed = prompt("FINAL CONFIRMATION\n\nType REAUDIT to confirm:");
    if (typed !== "REAUDIT") {
      setActionMsg({ type: "error", text: "Re-audit cancelled — you must type REAUDIT exactly" });
      setTimeout(function(){ setActionMsg(null); }, 4000);
      return;
    }

    setReauditRunning(true);
    setActionMsg({ type: "success", text: "Clearing all audits..." });
    try {
      var res = await fetch("/api/dialpad/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "trigger_reaudit", confirm: "REAUDIT_ALL" })
      });
      var json = await res.json();
      if (json.success) {
        setAudits([]);
        setEmployees([]);
        setActionMsg({ type: "success", text: "✅ All audits cleared. Re-audit cron triggered — new scores will appear over the next 5-10 minutes. Refresh the page periodically." });
      } else {
        setActionMsg({ type: "error", text: json.error || "Re-audit failed" });
        setReauditRunning(false);
      }
    } catch(e) {
      setActionMsg({ type: "error", text: "Error: " + e.message });
      setReauditRunning(false);
    }
    // Don't clear reauditRunning — keep the indicator until user refreshes
  };

  var avgScore = total>0?(filteredAudits.reduce(function(s,a){return s+parseFloat(a.score||0);},0)/total).toFixed(2):"--";
  var oppCount = audits.filter(function(a){return a.call_type==="opportunity";}).length;
  var currCount = audits.filter(function(a){return a.call_type==="current_customer";}).length;
  var nsCount = audits.filter(function(a){return a.call_type==="non_scorable";}).length;

  function CriteriaGrid({ audit }) {
    if (audit.call_type === "non_scorable") {
      return <div style={{ padding:"8px 12px",borderRadius:6,background:"#6B6F7812",color:"var(--text-muted)",fontSize:12 }}>Non-scorable call (wrong number, disconnected, or insufficient transcript)</div>;
    }
    var isOpp = audit.call_type !== "current_customer";
    var items = isOpp
      ? [{k:"appt_offered",l:"Appt",n:"appt_notes"},{k:"discount_mentioned",l:"Discount",n:"discount_notes"},{k:"warranty_mentioned",l:"Warranty",n:"warranty_notes"},{k:"faster_turnaround",l:"Fast Turn.",n:"turnaround_notes"}]
      : [{k:"status_update_given",l:"Status",n:"status_notes"},{k:"eta_communicated",l:"ETA",n:"eta_notes"},{k:"professional_tone",l:"Tone",n:"tone_notes"},{k:"next_steps_explained",l:"Next Steps",n:"next_steps_notes"}];
    return (
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:6 }}>
        {items.map(function(item) {
          var pass = audit[item.k];
          return (
            <div key={item.k} style={{ padding:"6px 8px",borderRadius:6,background:pass?"#4ADE8012":"#F8717112",border:"1px solid "+(pass?"#4ADE8033":"#F8717133") }}>
              <div style={{ display:"flex",justifyContent:"space-between" }}><span style={{ color:"var(--text-secondary)",fontSize:10 }}>{item.l}</span><span style={{ color:pass?"var(--green)":"var(--red)",fontSize:10,fontWeight:700 }}>{pass?"PASS":"FAIL"}</span></div>
              <div style={{ color:"var(--text-muted)",fontSize:9,marginTop:2 }}>{audit[item.n]||""}</div>
            </div>
          );
        })}
      </div>
    );
  }

  var SUBTABS = [
    {id:"overview",label:"Overview",icon:"📊"},
    {id:"employees",label:"Employee Scores",icon:"👤"},
    {id:"dropped",label:"Dropped Balls",icon:"🚨"},
    {id:"review",label:"Needs Review",icon:"⚠️"},
    {id:"calls",label:"Audit Calls",icon:"🎙️"},
    {id:"history",label:"Audit History",icon:"📋"},
  ];

  if (loading) return <div style={{ padding:40,textAlign:"center",color:"var(--text-muted)" }}>Loading audit data...</div>;

  return (
    <div>
      {/* Sub-nav */}
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20,flexWrap:"wrap",gap:8 }}>
        <div style={{ display:"flex",gap:4,flexWrap:"wrap" }}>
          {SUBTABS.map(function(v) {
            return <button key={v.id} onClick={function(){setAuditView(v.id);}} style={{ padding:"8px 14px",borderRadius:8,border:"none",cursor:"pointer",background:auditView===v.id?"#7B2FFF22":"var(--bg-card)",color:auditView===v.id?"var(--purple)":"var(--text-secondary)",fontSize:12,fontWeight:600 }}>{v.icon+" "+v.label}</button>;
          })}
        </div>
        {(auditView==="overview"||auditView==="history") && (
          <div style={{ display:"flex",gap:4 }}>
            {["all","opportunity","current_customer"].map(function(f){ var label=f==="all"?"All":f==="opportunity"?"Opportunity":"Current"; return <button key={f} onClick={function(){setCallTypeFilter(f);}} style={{ padding:"5px 12px",borderRadius:6,border:"none",cursor:"pointer",background:callTypeFilter===f?"var(--border)":"transparent",color:callTypeFilter===f?"var(--text-primary)":"var(--text-muted)",fontSize:11,fontWeight:600 }}>{label}</button>; })}
          </div>
        )}
      </div>

      {/* Global action message */}
      {actionMsg && auditView !== "review" && auditView !== "history" && (
        <div style={{ padding:"10px 16px",borderRadius:8,marginBottom:16,background:actionMsg.type==="success"?"#4ADE8012":"#F8717112",border:"1px solid "+(actionMsg.type==="success"?"#4ADE8033":"#F8717133"),color:actionMsg.type==="success"?"var(--green)":"var(--red)",fontSize:13 }}>
          {actionMsg.text}
        </div>
      )}

      {/* OVERVIEW */}
      {auditView==="overview" && (
        <div>
          <AISummary type="audit" />
          <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:28 }}>
            <StatCard label="Calls Audited" value={auditHeadline.total} accent="var(--purple)" sub={auditHeadline.opp+" opportunity, "+auditHeadline.curr+" current"} />
            <StatCard label="Avg Score" value={(auditHeadline.total>0?auditHeadline.avg.toFixed(2):"--")+" / 4"} accent={auditHeadline.avg>=3?"var(--green)":auditHeadline.avg>=2?"var(--yellow)":"var(--red)"} />
            <StatCard label="Unaudited" value={recordedCalls.length} accent="var(--cyan)" sub="recorded calls available" />
            <StatCard label="Employees" value={employees.length} accent="var(--orange)" />
          </div>
          {consolidatedStores.length > 0 && (
            <div style={{ display:"grid",gridTemplateColumns:"repeat("+Math.min(consolidatedStores.length,3)+",1fr)",gap:14,marginBottom:20 }}>
              {consolidatedStores.map(function(sp) {
                var store = STORES[sp.store]; if(!store) return null;
                var sc = (sp.avg_score||0)>=3?"var(--green)":(sp.avg_score||0)>=2?"var(--yellow)":"var(--red)";
                return (
                  <div key={sp.store} style={{ background:"var(--bg-card)",borderRadius:12,padding:20,border:"1px solid "+store.color+"33" }}>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                        <div style={{ width:32,height:32,borderRadius:8,background:store.color+"22",display:"flex",alignItems:"center",justifyContent:"center",color:store.color,fontWeight:800 }}>{store.icon}</div>
                        <div>
                          <div style={{ color:"var(--text-primary)",fontSize:14,fontWeight:700 }}>{store.name}</div>
                          <div style={{ color:"var(--text-muted)",fontSize:11 }}>{sp.total_audits||0} audited, {sp.opportunity_calls||0} opp, {sp.current_calls||0} curr</div>
                        </div>
                      </div>
                      <div style={{ padding:"6px 12px",borderRadius:8,background:sc+"22",color:sc,fontSize:18,fontWeight:800 }}>{parseFloat(sp.avg_score||0).toFixed(2)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Re-Audit Panel */}
          <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20,marginTop:20,border:"1px solid #F8717122" }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
              <div>
                <div style={{ color:"var(--text-primary)",fontSize:14,fontWeight:700 }}>Re-Audit All Calls</div>
                <div style={{ color:"var(--text-muted)",fontSize:12,marginTop:2 }}>Clear all existing scores and re-audit every call with the latest prompt. Takes 5-10 minutes.</div>
              </div>
              {reauditRunning ? (
                <div style={{ padding:"8px 20px",borderRadius:6,background:"#FBBF2422",color:"var(--yellow)",fontSize:12,fontWeight:700 }}>
                  Re-audit in progress... refresh to see results
                </div>
              ) : (
                <button onClick={triggerFullReaudit}
                  style={{ padding:"8px 20px",borderRadius:6,border:"1px solid var(--red)",background:"#F8717122",color:"var(--red)",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                  Re-Audit All
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EMPLOYEES */}
      {auditView==="employees" && (
        <div>
          <SectionHeader title="Employee Leaderboard" subtitle="Click to expand" icon="🏆" />
          {actionMsg && (
            <div style={{ padding:"10px 16px",borderRadius:8,marginBottom:16,background:actionMsg.type==="success"?"#4ADE8012":"#F8717112",border:"1px solid "+(actionMsg.type==="success"?"#4ADE8033":"#F8717133"),color:actionMsg.type==="success"?"var(--green)":"var(--red)",fontSize:13 }}>
              {actionMsg.text}
            </div>
          )}
          {employees.length > 0 ? (
            <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20 }}>
              {employees.map(function(emp, i) {
                var store = STORES[emp.store];
                var sc = (emp.avg_score||0)>=3?"var(--green)":(emp.avg_score||0)>=2?"var(--yellow)":"var(--red)";
                var medal = i===0?"\uD83E\uDD47":i===1?"\uD83E\uDD48":i===2?"\uD83E\uDD49":"#"+(i+1);
                var empKey = emp.employee+"__"+emp.store;
                var isExpanded = expandedEmp === empKey;
                var empAudits = isExpanded ? getEmpAudits(emp.employee) : [];
                var empOpp = empAudits.filter(function(a){return a.call_type==="opportunity";});
                var empCurr = empAudits.filter(function(a){return a.call_type==="current_customer";});
                var isStray = !isOnRoster(emp.employee);
                var isLinkingThis = linkingName === empKey;
                return (
                  <div key={empKey} style={{ borderBottom:"1px solid var(--border-light)" }}>
                    <div onClick={function(){if(!isLinkingThis)setExpandedEmp(isExpanded?null:empKey);}} style={{ padding:"14px 12px",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",background:isExpanded?"var(--bg-card-inner)":"transparent" }}>
                      <div style={{ display:"flex",alignItems:"center",gap:16 }}>
                        <span style={{ fontSize:18,width:28,textAlign:"center" }}>{medal}</span>
                        <div style={{ minWidth:120 }}>
                          <div style={{ display:"flex",alignItems:"center",gap:6 }}>
                            <span style={{ color:"var(--text-primary)",fontSize:14,fontWeight:700 }}>{emp.employee}</span>
                            {isStray && <span style={{ padding:"1px 6px",borderRadius:4,background:"#FBBF2418",color:"var(--yellow)",fontSize:9,fontWeight:600 }}>unmatched</span>}
                          </div>
                          <div style={{ display:"flex",gap:4,flexWrap:"wrap" }}>{(emp.stores||[emp.store]).map(function(s){var st=STORES[s];return st?<span key={s} style={{ display:"inline-flex",alignItems:"center",gap:4,fontSize:10,color:st.color }}><span style={{width:6,height:6,borderRadius:"50%",background:st.color}} />{st.name.replace("CPR ","")}</span>:null;})}</div>
                        </div>
                        <div style={{ textAlign:"center",minWidth:40 }}><div style={{ color:"var(--text-secondary)",fontSize:9 }}>CALLS</div><div style={{ color:"var(--text-primary)",fontSize:16,fontWeight:700 }}>{emp.total_calls}</div></div>
                        <div style={{ textAlign:"center",minWidth:80 }}><div style={{ color:"var(--text-secondary)",fontSize:9 }}>SPLIT</div><div style={{ fontSize:11 }}><span style={{ color:"var(--purple)" }}>{emp.opportunity_calls||0} opp</span>{" "}<span style={{ color:"var(--yellow)" }}>{emp.current_calls||0} curr</span></div></div>
                      </div>
                      <div style={{ display:"flex",alignItems:"center",gap:12 }}>
                        {isStray && (
                          <div style={{ display:"flex",gap:4 }}>
                            <button onClick={function(e){e.stopPropagation(); setLinkingName(isLinkingThis?null:empKey);}}
                              style={{ padding:"4px 10px",borderRadius:6,border:"1px solid #7B2FFF33",background:isLinkingThis?"#7B2FFF22":"transparent",color:"var(--purple)",fontSize:10,cursor:"pointer",fontWeight:600,whiteSpace:"nowrap" }}>
                              {isLinkingThis ? "Cancel" : "Link"}
                            </button>
                            <button onClick={function(e){e.stopPropagation(); deleteAudits(emp.employee, emp.store);}}
                              style={{ padding:"4px 10px",borderRadius:6,border:"1px solid #F8717133",background:"transparent",color:"var(--red)",fontSize:10,cursor:"pointer",fontWeight:600,whiteSpace:"nowrap" }}>
                              Delete
                            </button>
                          </div>
                        )}
                        <div style={{ textAlign:"center" }}><div style={{ color:"var(--text-secondary)",fontSize:9 }}>APPT</div><div style={{ color:parseFloat(emp.appt_rate||0)>=70?"var(--green)":"var(--red)",fontSize:13,fontWeight:700 }}>{parseFloat(emp.appt_rate||0).toFixed(0)}%</div></div>
                        <div style={{ textAlign:"center" }}><div style={{ color:"var(--text-secondary)",fontSize:9 }}>WARR</div><div style={{ color:parseFloat(emp.warranty_rate||0)>=70?"var(--green)":"var(--red)",fontSize:13,fontWeight:700 }}>{parseFloat(emp.warranty_rate||0).toFixed(0)}%</div></div>
                        <div style={{ padding:"5px 14px",borderRadius:8,background:sc+"22",color:sc,fontSize:16,fontWeight:800 }}>{parseFloat(emp.avg_score||0).toFixed(2)}</div>
                      </div>
                    </div>
                    {/* Link dropdown */}
                    {isLinkingThis && (
                      <div style={{ padding:"12px 12px 12px 56px" }}>
                        <div style={{ padding:12,background:"var(--bg-card-inner)",borderRadius:8,border:"1px solid #7B2FFF22" }}>
                          <div style={{ color:"var(--text-secondary)",fontSize:11,marginBottom:8 }}>Link "{emp.employee}" as an alias of:</div>
                          <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                            {roster.map(function(r) {
                              var st = STORES[r.store];
                              return (
                                <button key={r.id} onClick={function(e){e.stopPropagation(); linkToEmployee(emp.employee, r.id, r);}}
                                  style={{ padding:"6px 14px",borderRadius:6,border:"1px solid var(--border)",background:"var(--bg-card)",color:"var(--text-primary)",fontSize:12,cursor:"pointer",display:"flex",alignItems:"center",gap:6 }}>
                                  <span style={{ width:6,height:6,borderRadius:"50%",background:st?st.color:"var(--text-secondary)" }}></span>
                                  <span style={{ fontWeight:700 }}>{r.name}</span>
                                  <span style={{ color:st?st.color:"var(--text-muted)",fontSize:10 }}>{st?st.name.replace("CPR ",""):r.store}</span>
                                </button>
                              );
                            })}
                          </div>
                          {roster.length === 0 && <div style={{ color:"var(--text-muted)",fontSize:12 }}>No roster employees yet. Add them in the Employees tab first.</div>}
                        </div>
                      </div>
                    )}
                    {isExpanded && (
                      <div style={{ padding:"0 12px 20px 56px" }}>
                        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginTop:8 }}>
                          <div style={{ background:"var(--bg-page)",borderRadius:10,padding:16,border:"1px solid #7B2FFF22" }}>
                            <div style={{ color:"var(--purple)",fontSize:12,fontWeight:700,marginBottom:10 }}>{"Opportunity Calls ("+empOpp.length+")"}</div>
                            {empOpp.length>0 ? (
                              <div>
                                {[{l:"Appt Offered",r:emp.appt_rate,pts:1.25},{l:"Discount",r:emp.discount_rate,pts:0.92},{l:"Warranty",r:emp.warranty_rate,pts:0.92},{l:"Fast Turn.",r:emp.turnaround_rate,pts:0.92}].map(function(item,j){
                                  var earned = (parseFloat(item.r||0)/100*item.pts).toFixed(2);
                                  return <div key={j} style={{ marginBottom:8 }}><div style={{ display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:3 }}><span style={{ color:"var(--text-body)",fontSize:11 }}>{item.l}<span style={{ color:"var(--text-muted)",fontSize:9,marginLeft:4 }}>{item.pts} pts</span></span><span style={{ display:"flex",alignItems:"baseline",gap:6 }}><span style={{ color:"var(--text-secondary)",fontSize:10 }}>{earned+" / "+item.pts}</span><span style={{ color:parseFloat(item.r||0)>=70?"var(--green)":"var(--red)",fontSize:12,fontWeight:700 }}>{parseFloat(item.r||0).toFixed(0)}%</span></span></div><div style={{ background:"var(--bg-card)",borderRadius:3,height:5,overflow:"hidden" }}><div style={{ width:(item.r||0)+"%",height:"100%",background:parseFloat(item.r||0)>=70?"var(--green)":"var(--red)",borderRadius:3 }} /></div></div>;
                                })}
                                <div style={{ marginTop:10,padding:"8px 10px",borderRadius:6,background:"#7B2FFF0A",border:"1px solid #7B2FFF18",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                                  <span style={{ color:"var(--text-secondary)",fontSize:11 }}>Weighted Avg</span>
                                  <span style={{ color:((parseFloat(emp.appt_rate||0)/100*1.25)+(parseFloat(emp.discount_rate||0)/100*0.92)+(parseFloat(emp.warranty_rate||0)/100*0.92)+(parseFloat(emp.turnaround_rate||0)/100*0.92))>=3?"var(--green)":((parseFloat(emp.appt_rate||0)/100*1.25)+(parseFloat(emp.discount_rate||0)/100*0.92)+(parseFloat(emp.warranty_rate||0)/100*0.92)+(parseFloat(emp.turnaround_rate||0)/100*0.92))>=2?"var(--yellow)":"var(--red)",fontSize:14,fontWeight:800 }}>
                                    {((parseFloat(emp.appt_rate||0)/100*1.25)+(parseFloat(emp.discount_rate||0)/100*0.92)+(parseFloat(emp.warranty_rate||0)/100*0.92)+(parseFloat(emp.turnaround_rate||0)/100*0.92)).toFixed(2)+" / 4.01"}
                                  </span>
                                </div>
                                <div style={{ marginTop:12,borderTop:"1px solid var(--border-light)",paddingTop:10,color:"var(--text-secondary)",fontSize:10 }}>Recent:</div>
                                {empOpp.slice(0,3).map(function(a,j){ return <div key={j} style={{ fontSize:11,color:"var(--text-body)",marginBottom:4 }}><span style={{ color:parseFloat(a.score)>=3?"var(--green)":"var(--red)",fontWeight:700 }}>{parseFloat(a.score).toFixed(2)}</span>{" - "+(a.inquiry||"N/A")}</div>; })}
                              </div>
                            ) : <div style={{ color:"var(--text-muted)",fontSize:11 }}>No opportunity calls yet</div>}
                          </div>
                          <div style={{ background:"var(--bg-page)",borderRadius:10,padding:16,border:"1px solid #FBBF2422" }}>
                            <div style={{ color:"var(--yellow)",fontSize:12,fontWeight:700,marginBottom:10 }}>{"Current Customer ("+empCurr.length+")"}</div>
                            {empCurr.length>0 ? (
                              <div>
                                {[{l:"Status Update",r:emp.status_rate,pts:1.00},{l:"ETA Given",r:emp.eta_rate,pts:1.00},{l:"Prof. Tone",r:emp.tone_rate,pts:1.00},{l:"Next Steps",r:emp.next_steps_rate,pts:1.00}].map(function(item,j){
                                  var earned = (parseFloat(item.r||0)/100*item.pts).toFixed(2);
                                  return <div key={j} style={{ marginBottom:8 }}><div style={{ display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:3 }}><span style={{ color:"var(--text-body)",fontSize:11 }}>{item.l}<span style={{ color:"var(--text-muted)",fontSize:9,marginLeft:4 }}>{item.pts.toFixed(2)} pts</span></span><span style={{ display:"flex",alignItems:"baseline",gap:6 }}><span style={{ color:"var(--text-secondary)",fontSize:10 }}>{earned+" / "+item.pts.toFixed(2)}</span><span style={{ color:parseFloat(item.r||0)>=70?"var(--green)":"var(--red)",fontSize:12,fontWeight:700 }}>{parseFloat(item.r||0).toFixed(0)}%</span></span></div><div style={{ background:"var(--bg-card)",borderRadius:3,height:5,overflow:"hidden" }}><div style={{ width:(item.r||0)+"%",height:"100%",background:parseFloat(item.r||0)>=70?"var(--green)":"var(--red)",borderRadius:3 }} /></div></div>;
                                })}
                                <div style={{ marginTop:10,padding:"8px 10px",borderRadius:6,background:"#FBBF240A",border:"1px solid #FBBF2418",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                                  <span style={{ color:"var(--text-secondary)",fontSize:11 }}>Weighted Avg</span>
                                  <span style={{ color:((parseFloat(emp.status_rate||0)/100)+(parseFloat(emp.eta_rate||0)/100)+(parseFloat(emp.tone_rate||0)/100)+(parseFloat(emp.next_steps_rate||0)/100))>=3?"var(--green)":((parseFloat(emp.status_rate||0)/100)+(parseFloat(emp.eta_rate||0)/100)+(parseFloat(emp.tone_rate||0)/100)+(parseFloat(emp.next_steps_rate||0)/100))>=2?"var(--yellow)":"var(--red)",fontSize:14,fontWeight:800 }}>
                                    {((parseFloat(emp.status_rate||0)/100*1)+(parseFloat(emp.eta_rate||0)/100*1)+(parseFloat(emp.tone_rate||0)/100*1)+(parseFloat(emp.next_steps_rate||0)/100*1)).toFixed(2)+" / 4.00"}
                                  </span>
                                </div>
                                <div style={{ marginTop:12,borderTop:"1px solid var(--border-light)",paddingTop:10,color:"var(--text-secondary)",fontSize:10 }}>Recent:</div>
                                {empCurr.slice(0,3).map(function(a,j){ return <div key={j} style={{ fontSize:11,color:"var(--text-body)",marginBottom:4 }}><span style={{ color:parseFloat(a.score)>=3?"var(--green)":"var(--red)",fontWeight:700 }}>{parseFloat(a.score).toFixed(2)}</span>{" - "+(a.inquiry||"N/A")}{a.device_type&&a.device_type!=="Not mentioned"?" ("+a.device_type+")":""}</div>; })}
                              </div>
                            ) : <div style={{ color:"var(--text-muted)",fontSize:11 }}>No current customer calls yet</div>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : <div style={{ background:"var(--bg-card)",borderRadius:12,padding:40,textAlign:"center",color:"var(--text-muted)" }}>No employee data yet. Run Audit All first.</div>}
        </div>
      )}

      {/* DROPPED BALLS */}
      {auditView==="dropped" && (
        <div>
          <SectionHeader title="Dropped Ball Tracker" subtitle="Customers who called multiple times" icon="🚨" />
          {!repeatCallers ? (
            <div style={{ background:"var(--bg-card)",borderRadius:12,padding:40,textAlign:"center" }}>
              <div style={{ fontSize:32,marginBottom:12 }}>{"🚨"}</div>
              <div style={{ color:"var(--text-primary)",fontSize:15,fontWeight:700,marginBottom:8 }}>Detect repeat callers</div>
              <div style={{ color:"var(--text-muted)",fontSize:13,marginBottom:16 }}>Scans the last 7 days for customers who called the same store multiple times.</div>
              <button onClick={loadRepeatCallers} disabled={repeatLoading} style={{ padding:"10px 24px",borderRadius:8,border:"none",cursor:repeatLoading?"default":"pointer",background:repeatLoading?"#F8717122":"linear-gradient(135deg,var(--red),var(--orange))",color:repeatLoading?"var(--red)":"#FFF",fontSize:13,fontWeight:700,animation:repeatLoading?"pulse 1.5s infinite":"none" }}>{repeatLoading?"Scanning...":"Scan for Dropped Balls"}</button>
            </div>
          ) : (
            <div>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:20 }}>
                <StatCard label="Repeat Callers" value={repeatCallers.summary?repeatCallers.summary.total_repeat_callers:0} accent="var(--red)" />
                <StatCard label="High Severity" value={repeatCallers.summary?repeatCallers.summary.high_severity:0} accent="var(--red)" sub="3+ calls, no callback" />
                <StatCard label="Never Called Back" value={repeatCallers.summary?repeatCallers.summary.never_called_back:0} accent="var(--orange)" />
              </div>
              <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20 }}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
                  <div style={{ color:"var(--text-primary)",fontSize:14,fontWeight:700 }}>Flagged Customers</div>
                  <button onClick={loadRepeatCallers} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:11,cursor:"pointer" }}>Rescan</button>
                </div>
                <div style={{ maxHeight:500,overflowY:"auto" }}>
                  {(repeatCallers.repeatCallers||[]).map(function(rc, i) {
                    var store = STORES[rc.store];
                    var sevColor = rc.severity==="high"?"var(--red)":rc.severity==="medium"?"var(--yellow)":"var(--text-muted)";
                    return (
                      <div key={i} style={{ padding:"14px 0",borderBottom:"1px solid var(--border)" }}>
                        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
                          <div>
                            <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:4 }}>
                              <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:700,background:sevColor+"22",color:sevColor,textTransform:"uppercase" }}>{rc.severity}</span>
                              <span style={{ color:"var(--text-primary)",fontSize:14,fontWeight:700 }}>{rc.customer_name!=="Unknown"?rc.customer_name:rc.phone}</span>
                            </div>
                            <div style={{ fontSize:11,color:"var(--text-secondary)" }}>
                              <span style={{ color:store?store.color:"var(--text-secondary)" }}>{store?store.name:rc.store}</span>
                              {rc.device_type!=="Unknown" && (" | "+rc.device_type)}
                              {" | "+rc.time_span_hours+"h span"}
                            </div>
                          </div>
                          <div style={{ textAlign:"right" }}>
                            <div style={{ color:"var(--text-primary)",fontSize:20,fontWeight:800 }}>{rc.total_calls}x</div>
                            <div style={{ fontSize:10,color:rc.we_called_back?"var(--green)":"var(--red)" }}>{rc.we_called_back?"Called back":"Never called back"}</div>
                          </div>
                        </div>
                        <div style={{ marginTop:10,paddingLeft:8,borderLeft:"2px solid var(--border)" }}>
                          {rc.calls.slice(0,5).map(function(c, j) {
                            return (
                              <div key={j} style={{ display:"flex",alignItems:"center",gap:8,padding:"4px 0",fontSize:11 }}>
                                <span style={{ width:6,height:6,borderRadius:"50%",background:c.answered?"var(--green)":"var(--red)",flexShrink:0 }} />
                                <span style={{ color:"var(--text-muted)",minWidth:120 }}>{new Date(c.date).toLocaleString([],{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}</span>
                                <span style={{ color:c.answered?"var(--text-body)":"var(--red)" }}>{c.answered?"Answered":"Missed"}</span>
                                {c.employee && <span style={{ color:"var(--text-secondary)" }}>{"- "+c.employee}</span>}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {(repeatCallers.repeatCallers||[]).length===0 && <div style={{ color:"var(--text-muted)",fontSize:13,padding:20,textAlign:"center" }}>No repeat callers detected!</div>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUDIT CALLS */}
      {auditView==="calls" && (
        <div>
          {error && <div style={{ padding:"8px 12px",borderRadius:6,background:"#F8717122",color:"var(--red)",fontSize:12,marginBottom:12 }}>{error}</div>}
          {batchRunning && (
            <div style={{ background:"var(--bg-card)",borderRadius:8,padding:"12px 16px",marginBottom:16,border:"1px solid #7B2FFF33" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8 }}>
                <span style={{ color:"var(--text-body)",fontSize:13,fontWeight:600 }}>{"Batch: "+batchProgress.done+" / "+batchProgress.total}</span>
                <button onClick={function(){batchAbort.current=true;}} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid #F8717144",background:"#F8717118",color:"var(--red)",fontSize:11,cursor:"pointer" }}>Stop</button>
              </div>
              <div style={{ background:"var(--bg-card-inner)",borderRadius:4,height:8,overflow:"hidden" }}><div style={{ width:(batchProgress.total>0?(batchProgress.done/batchProgress.total*100):0)+"%",height:"100%",background:"var(--purple)",borderRadius:4 }} /></div>
            </div>
          )}
          <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20 }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
              <SectionHeader title="Recorded Calls" subtitle={recordedCalls.length+" unaudited"} icon="🎙️" />
              {recordedCalls.length>0 && !batchRunning && (
                <button onClick={runBatch} style={{ padding:"8px 20px",borderRadius:8,border:"none",cursor:"pointer",background:"linear-gradient(135deg,var(--purple),var(--cyan))",color:"#FFF",fontSize:13,fontWeight:700 }}>{"Audit All ("+recordedCalls.length+")"}</button>
              )}
            </div>
            <div style={{ maxHeight:600,overflowY:"auto" }}>
              {recordedCalls.map(function(call, i) {
                var isA = auditingId===call.call_id;
                var d = new Date(call.date_started);
                var store = STORES[call._storeKey];
                return (
                  <div key={i} style={{ padding:"12px 0",borderBottom:"1px solid var(--border)",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                    <div>
                      <div style={{ display:"flex",alignItems:"center",gap:8 }}><span style={{ width:8,height:8,borderRadius:"50%",background:store?store.color:"var(--text-secondary)" }} /><span style={{ color:"#E8E9EC",fontSize:13,fontWeight:600 }}>{call.external_number}</span><span style={{ color:"var(--text-muted)",fontSize:11 }}>{"-> "+call.name}</span></div>
                      <div style={{ color:"var(--text-muted)",fontSize:11,marginTop:2 }}>{d.toLocaleDateString()+" "+d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}{call.talk_duration?" | "+parseFloat(call.talk_duration).toFixed(1)+" min":""}</div>
                    </div>
                    <button onClick={function(){if(!isA&&!batchRunning) runAudit(call);}} disabled={isA||batchRunning} style={{ padding:"6px 14px",borderRadius:6,border:"none",cursor:isA||batchRunning?"default":"pointer",background:isA?"#7B2FFF22":"var(--purple)",color:isA?"var(--purple)":"#FFF",fontSize:12,fontWeight:600,animation:isA?"pulse 1.5s infinite":"none" }}>{isA?"Scoring...":"Audit"}</button>
                  </div>
                );
              })}
              {recordedCalls.length===0 && <div style={{ color:"var(--text-muted)",fontSize:13,padding:20,textAlign:"center" }}>All calls audited!</div>}
            </div>
          </div>
        </div>
      )}

      {/* NEEDS REVIEW */}
      {auditView==="review" && (
        <div>
          <SectionHeader title="Needs Review" subtitle="Low-confidence audits that may be misclassified" icon="⚠️" />
          {actionMsg && (
            <div style={{ padding:"10px 16px",borderRadius:8,marginBottom:16,background:actionMsg.type==="success"?"#4ADE8012":"#F8717112",border:"1px solid "+(actionMsg.type==="success"?"#4ADE8033":"#F8717133"),color:actionMsg.type==="success"?"var(--green)":"var(--red)",fontSize:13 }}>
              {actionMsg.text}
            </div>
          )}
          {!reviewLoading && reviewAudits.length===0 && (
            <div style={{ background:"var(--bg-card)",borderRadius:12,padding:30,textAlign:"center" }}>
              <div style={{ color:"var(--text-muted)",fontSize:13,marginBottom:12 }}>No low-confidence audits loaded yet.</div>
              <button onClick={loadReviewAudits} style={{ padding:"8px 20px",borderRadius:6,border:"none",background:"var(--purple)",color:"#FFF",fontSize:12,fontWeight:700,cursor:"pointer" }}>Load Audits Needing Review</button>
            </div>
          )}
          {reviewLoading && <div style={{ padding:40,textAlign:"center",color:"var(--text-muted)" }}>Loading...</div>}
          {reviewAudits.length > 0 && (
            <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20,maxHeight:700,overflowY:"auto" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
                <div style={{ color:"var(--text-secondary)",fontSize:12 }}>{reviewAudits.length} audits with confidence &lt; 70</div>
                <button onClick={loadReviewAudits} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:11,cursor:"pointer" }}>Refresh</button>
              </div>
              {reviewAudits.map(function(audit, i) {
                var score = parseFloat(audit.score||0);
                var sc = score>=3?"var(--green)":score>=2?"var(--yellow)":"var(--red)";
                var store = STORES[audit.store];
                var d = new Date(audit.date_started||audit.date);
                var conf = audit.confidence || 0;
                var confColor = conf >= 70 ? "var(--green)" : conf >= 50 ? "var(--yellow)" : "var(--red)";
                var typeBg = audit.call_type==="opportunity"?"var(--purple)":audit.call_type==="current_customer"?"var(--yellow)":"var(--text-muted)";
                return (
                  <div key={audit.call_id||i} style={{ padding:16,borderBottom:"1px solid var(--border)" }}>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8 }}>
                      <div>
                        <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:2 }}>
                          <span style={{ color:"#E8E9EC",fontSize:13,fontWeight:700 }}>{audit.employee||"Unknown"}</span>
                          <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:600,background:typeBg+"18",color:typeBg }}>{audit.call_type==="current_customer"?"Current":audit.call_type==="non_scorable"?"Non-Scorable":"Opportunity"}</span>
                          <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:700,background:confColor+"18",color:confColor }}>{"Conf: "+conf+"%"}</span>
                        </div>
                        <div style={{ color:"var(--text-muted)",fontSize:11 }}>
                          {d.toLocaleDateString()+" "+d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+" | "}
                          <span style={{ color:store?store.color:"var(--text-secondary)" }}>{store?store.name:audit.store}</span>
                          {" | "+audit.phone}
                        </div>
                        {audit.confidence_reason && <div style={{ color:"var(--yellow)",fontSize:11,marginTop:4,fontStyle:"italic" }}>{audit.confidence_reason}</div>}
                      </div>
                      <div style={{ padding:"6px 12px",borderRadius:8,background:sc+"22",color:sc,fontSize:16,fontWeight:800 }}>{score.toFixed(2)}</div>
                    </div>
                    <div style={{ color:"var(--text-body)",fontSize:12,marginBottom:8 }}><strong>Inquiry:</strong> {audit.inquiry||"-"}</div>
                    {audit.transcript_preview && (
                      <div style={{ marginBottom:10 }}>
                        <button onClick={function(){setExpandedTranscript(expandedTranscript===audit.call_id?null:audit.call_id);}}
                          style={{ padding:"4px 10px",borderRadius:4,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                          <span style={{ transform:expandedTranscript===audit.call_id?"rotate(90deg)":"rotate(0deg)",transition:"transform 0.2s",display:"inline-block" }}>▶</span>
                          {expandedTranscript===audit.call_id?"Hide Transcript":"View Transcript"}
                        </button>
                        {expandedTranscript===audit.call_id && (
                          <div style={{ marginTop:6,padding:12,background:"var(--bg-card-inner)",borderRadius:8,border:"1px solid var(--border)",maxHeight:300,overflowY:"auto",fontFamily:"monospace",fontSize:11,color:"var(--text-body)",whiteSpace:"pre-wrap",lineHeight:1.5 }}>
                            {audit.transcript_preview}
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                      <button onClick={function(){excludeCall(audit.call_id,"Low confidence — excluded by manager");}}
                        style={{ padding:"5px 12px",borderRadius:6,border:"1px solid #F8717133",background:"transparent",color:"var(--red)",fontSize:11,cursor:"pointer",fontWeight:600 }}>
                        Exclude from Scoring
                      </button>
                      <button onClick={function(){overrideCall(audit.call_id,"non_scorable","Manager review: not a real customer call");}}
                        style={{ padding:"5px 12px",borderRadius:6,border:"1px solid #6B6F7833",background:"transparent",color:"var(--text-muted)",fontSize:11,cursor:"pointer",fontWeight:600 }}>
                        Mark Non-Scorable
                      </button>
                      <button onClick={function(){overrideCall(audit.call_id,"opportunity","Manager review: reclassified as opportunity");}}
                        style={{ padding:"5px 12px",borderRadius:6,border:"1px solid #7B2FFF33",background:"transparent",color:"var(--purple)",fontSize:11,cursor:"pointer",fontWeight:600 }}>
                        → Opportunity
                      </button>
                      <button onClick={function(){overrideCall(audit.call_id,"current_customer","Manager review: reclassified as current customer");}}
                        style={{ padding:"5px 12px",borderRadius:6,border:"1px solid #FBBF2433",background:"transparent",color:"var(--yellow)",fontSize:11,cursor:"pointer",fontWeight:600 }}>
                        → Current Customer
                      </button>
                      <button onClick={function(){reauditCall(audit.call_id, { direction:audit.direction, external_number:audit.phone, date_started:audit.date_started, name:audit.store_name, _storeKey:audit.store, talk_duration:audit.talk_duration });}}
                        disabled={auditingId===audit.call_id}
                        style={{ padding:"5px 12px",borderRadius:6,border:"1px solid #00D4FF33",background:"transparent",color:auditingId===audit.call_id?"var(--text-muted)":"var(--cyan)",fontSize:11,cursor:auditingId===audit.call_id?"wait":"pointer",fontWeight:600 }}>
                        {auditingId===audit.call_id?"Re-auditing...":"Re-Audit"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* HISTORY */}
      {auditView==="history" && (
        <div>
          <SectionHeader title="Audit History" subtitle={filteredAudits.length+" calls"} icon="📋" />
          {actionMsg && (
            <div style={{ padding:"10px 16px",borderRadius:8,marginBottom:16,background:actionMsg.type==="success"?"#4ADE8012":"#F8717112",border:"1px solid "+(actionMsg.type==="success"?"#4ADE8033":"#F8717133"),color:actionMsg.type==="success"?"var(--green)":"var(--red)",fontSize:13 }}>
              {actionMsg.text}
            </div>
          )}
          <div style={{ background:"var(--bg-card)",borderRadius:12,padding:20,maxHeight:600,overflowY:"auto" }}>
            {filteredAudits.map(function(audit, i) {
              var score = parseFloat(audit.score||0);
              var sc = score>=3?"var(--green)":score>=2?"var(--yellow)":"var(--red)";
              var store = STORES[audit.store];
              var d = new Date(audit.date_started||audit.date);
              var typeBg = audit.call_type==="opportunity"?"var(--purple)":audit.call_type==="current_customer"?"var(--yellow)":"var(--text-muted)";
              var conf = audit.confidence || 0;
              var confColor = conf >= 70 ? "var(--green)" : conf >= 50 ? "var(--yellow)" : "var(--red)";
              var isExcluded = audit.excluded;
              return (
                <div key={audit.call_id||i} style={{ padding:16,borderBottom:"1px solid var(--border)",opacity:isExcluded?0.5:1 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10 }}>
                    <div>
                      <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:2 }}>
                        <span style={{ color:"#E8E9EC",fontSize:13,fontWeight:700 }}>{audit.employee||"Unknown"}{" - "+audit.phone}</span>
                        <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:600,background:typeBg+"18",color:typeBg }}>{audit.call_type==="current_customer"?"Current Customer":audit.call_type==="non_scorable"?"Non-Scorable":"Opportunity"}</span>
                        {conf > 0 && <span style={{ padding:"2px 6px",borderRadius:4,fontSize:9,fontWeight:700,background:confColor+"18",color:confColor }}>{conf+"%"}</span>}
                        {isExcluded && <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:600,background:"#F8717118",color:"var(--red)" }}>EXCLUDED</span>}
                        {audit.manager_override && <span style={{ padding:"2px 8px",borderRadius:4,fontSize:10,fontWeight:600,background:"#00D4FF18",color:"var(--cyan)" }}>OVERRIDE</span>}
                      </div>
                      <div style={{ color:"var(--text-muted)",fontSize:11 }}>
                        {d.toLocaleDateString()+" "+d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+" | "}
                        <span style={{ color:store?store.color:"var(--text-secondary)" }}>{store?store.name:audit.store}</span>
                        {audit.customer_name&&audit.customer_name!=="Unknown"?" | Customer: "+audit.customer_name:""}
                        {audit.device_type&&audit.device_type!=="Not mentioned"?" | "+audit.device_type:""}
                      </div>
                    </div>
                    <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                      {!isExcluded && audit.call_type !== "non_scorable" && (
                        <button onClick={function(e){e.stopPropagation(); excludeCall(audit.call_id, "Manually excluded");}}
                          style={{ padding:"3px 8px",borderRadius:4,border:"1px solid #F8717122",background:"transparent",color:"var(--red)",fontSize:9,cursor:"pointer" }}>Exclude</button>
                      )}
                      <div style={{ padding:"6px 12px",borderRadius:8,background:sc+"22",color:sc,fontSize:16,fontWeight:800 }}>{score.toFixed(2)+" / 4"}</div>
                    </div>
                  </div>
                  <div style={{ color:"var(--text-body)",fontSize:12,marginBottom:8 }}><strong>Inquiry:</strong> {audit.inquiry||"-"}<br /><strong>Outcome:</strong> {audit.outcome||"-"}</div>
                  <CriteriaGrid audit={audit} />
                  {audit.transcript_preview && (
                    <div style={{ marginTop:8 }}>
                      <button onClick={function(){setExpandedTranscript(expandedTranscript===audit.call_id?null:audit.call_id);}}
                        style={{ padding:"4px 10px",borderRadius:4,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                        <span style={{ transform:expandedTranscript===audit.call_id?"rotate(90deg)":"rotate(0deg)",transition:"transform 0.2s",display:"inline-block" }}>▶</span>
                        {expandedTranscript===audit.call_id?"Hide Transcript":"View Transcript"}
                      </button>
                      {expandedTranscript===audit.call_id && (
                        <div style={{ marginTop:6,padding:12,background:"var(--bg-card-inner)",borderRadius:8,border:"1px solid var(--border)",maxHeight:300,overflowY:"auto",fontFamily:"monospace",fontSize:11,color:"var(--text-body)",whiteSpace:"pre-wrap",lineHeight:1.5 }}>
                          {audit.transcript_preview}
                        </div>
                      )}
                    </div>
                  )}
                  {audit.exclude_reason && <div style={{ color:"var(--red)",fontSize:10,marginTop:6,fontStyle:"italic" }}>Excluded: {audit.exclude_reason}</div>}
                </div>
              );
            })}
            {filteredAudits.length===0 && <div style={{ color:"var(--text-muted)",fontSize:13,padding:20,textAlign:"center" }}>No history yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════
export default function DialpadDashboard() {
  var auth = useAuth();
  var [activeTab, setActiveTab] = useState("scorecard");
  var [didDefaultRoute, setDidDefaultRoute] = useState(false);
  var [storeFilter, setStoreFilter] = useState("all");
  var [isLive, setIsLive] = useState(false);
  var [isStored, setIsStored] = useState(false);
  var [isLoading, setIsLoading] = useState(false);
  var [lastSync, setLastSync] = useState(null);
  var [rawCallData, setRawCallData] = useState([]);
  var [dailyCalls, setDailyCalls] = useState(SAMPLE_DAILY_CALLS);
  var [hourlyMissed, setHourlyMissed] = useState(SAMPLE_HOURLY_MISSED);
  var [dowData, setDowData] = useState(SAMPLE_DOW_DATA);
  var [callbackData, setCallbackData] = useState(SAMPLE_CALLBACK_DATA);

  // Preview mode — admin can simulate other roles
  var [previewRole, setPreviewRole] = useState(null); // null = no preview, "manager", "employee"
  var [previewEmployee, setPreviewEmployee] = useState(""); // employee name for employee preview
  var [previewStore, setPreviewStore] = useState(""); // store for employee preview
  var [rosterList, setRosterList] = useState([]);
  var [aiOpen, setAiOpen] = useState(false);

  // Effective role = preview role if set, otherwise actual role
  var effectiveRole = previewRole || (auth ? auth.role : "employee");
  var isAdmin = auth && auth.role === "admin";
  var isPreviewing = previewRole !== null;
  // Coaching & Training (Matt, 2026-12-10): admins and the Advanced Repair
  // Manager. The duty lives on the employee record, so the route answers.
  var [coachAccess, setCoachAccess] = useState(false);
  useEffect(function() {
    if (!auth || !auth.authFetch) return;
    if (auth.role === "admin") { setCoachAccess(true); return; }
    auth.authFetch("/api/dialpad/coaching?action=access").then(function(r){return r.json();})
      .then(function(j){ setCoachAccess(!!(j && j.allowed)); }).catch(function(){ setCoachAccess(false); });
  }, [auth && auth.role]);

  // Load roster for employee preview picker.
  // The route returns `employees`, not `roster` — this read the wrong key, so
  // setRosterList([]) ran every time and the "View as employee" dropdown has
  // never had a single name in it. Found 2026-09-28 while trying to open a
  // technician's own page, which is exactly what Matt does when he sits down
  // with someone to show them their numbers.
  useEffect(function() {
    if (isAdmin) {
      fetch("/api/dialpad/roster").then(function(r){return r.json();}).then(function(json) {
        if (json.success) setRosterList(json.employees || json.roster || []);
      }).catch(function(){});
    }
  }, [isAdmin]);

  // Tab visibility by role
  var ADMIN_TABS = TABS.map(function(t){return t.id;});
  // MANAGER VIEW (Eric, 2026-12-10): Inventory Managers see Call Performance,
  // Phone Audit, Ticket Compliance and Price & Demand, plus Cash & Controls for
  // their own store. The Advanced Repair Manager also gets Schedule, Non-Phone
  // Repair Traffic and Coaching & Training. Everything with pay or profit in it
  // (Sales & Repairs, Daily Profit, Employees, Reviews, the Morning Brief) is
  // admin only. The routes enforce the same lines; this only keeps the buttons
  // honest.
  var isArmView = !isPreviewing && coachAccess && !(auth && auth.role === "admin");
  var MANAGER_TABS = ["overview", "audit", "compliance", "price_demand"].concat(isArmView ? ["schedule"] : []);
  var EMPLOYEE_TABS = ["scorecard", "schedule", "compliance", "sales"];

  var visibleTabIds = effectiveRole === "employee" ? EMPLOYEE_TABS : effectiveRole === "manager" ? MANAGER_TABS : ADMIN_TABS;
  var visibleTabs = TABS.filter(function(t) { return visibleTabIds.indexOf(t.id) >= 0; });
  function allowed(id) {
    if (effectiveRole === "admin") return true;
    if (id === "coaching") return coachAccess && !isPreviewing;
    if (visibleTabIds.indexOf(id) >= 0) return true;
    if (effectiveRole === "manager") return id === "cash" || (id === "advanced_repair_traffic" && isArmView);
    return false;
  }

  // On role change (e.g. previewing as employee), if the current tab isn't valid for this role, fall back.
  // Coaching is admin-only so non-admins should never land on it.
  useEffect(function() {
    if (effectiveRole === "admin") {
      // Admin can use any tab — nothing to do
      return;
    }
    // Non-admin: if current tab isn't visible to this role, fall back to first visible.
    // "reviews" and "bonuses" are standalone buttons, not TABS entries, so they
    // are not in visibleTabIds — without the exemption the role effect would
    // bounce a manager straight back out of them.
    if (!allowed(activeTab)) {
      if (visibleTabs.length > 0) setActiveTab(visibleTabs[0].id);
    }
  }, [effectiveRole, coachAccess]);

  var loadStoredData = useCallback(async function() {
    try {
      var res = await fetch("/api/dialpad/stored?days=30");
      var json = await res.json();
      if (json.success && json.hasData) {
        var d = json.data;
        if(d.dailyCalls&&d.dailyCalls.length>0) {
          // Ensure _missed is computed if not present
          d.dailyCalls.forEach(function(day) {
            STORE_KEYS.forEach(function(sk) {
              var total = day[sk+"_total"] || 0;
              var answered = day[sk+"_answered"] || 0;
              if (day[sk+"_missed"] === undefined || day[sk+"_missed"] === 0) {
                day[sk+"_missed"] = Math.max(0, total - answered);
              }
            });
          });
          setDailyCalls(d.dailyCalls);
        }
        if(d.hourlyMissed&&d.hourlyMissed.length>0) setHourlyMissed(d.hourlyMissed);
        if(d.dowData&&d.dowData.length>0) setDowData(d.dowData);
        if(d.callbackData&&d.callbackData.length>0) setCallbackData(d.callbackData);
        setIsStored(true); setLastSync(json.lastSync);
        return true;
      }
    } catch(e) { console.error(e); }
    return false;
  }, []);

  var loadLiveData = useCallback(async function() {
    setIsLoading(true);
    try {
      var data = await fetchLiveStats();
      if (data && data.length > 0) {
        setRawCallData(data);
        var daily = transformToDailyCalls(data); if(daily.length>0) setDailyCalls(daily);
        var hourly = transformToHourlyMissed(data); if(hourly.some(function(h){return STORE_KEYS.some(function(k){return h[k]>0;});})) setHourlyMissed(hourly);
        var dow = transformToDOWMissed(data); if(dow.some(function(d){return STORE_KEYS.some(function(k){return d[k]>0;});})) setDowData(dow);
        var cbs = transformToCallbackData(data); if(cbs.some(function(c){return c.missed>0;})) setCallbackData(cbs);
        var probs = transformToProblemCalls(data);        setIsLive(true); setIsStored(false);
        autoAuditPending.current = true;
      }
    } catch(e) { console.error(e); }
    setIsLoading(false);
  }, []);

  useEffect(function() {
    async function init() { var has = await loadStoredData(); if(!has) await loadLiveData(); }
    init();
  }, [loadStoredData, loadLiveData]);

  var overviewStats = useMemo(function() {
    var totals = {total:0,answered:0,missed:0,afterHoursMissed:0};
    var storeStats = {};
    STORE_KEYS.forEach(function(s){storeStats[s]={total:0,answered:0,missed:0,afterHoursMissed:0};});
    dailyCalls.forEach(function(d) {
      STORE_KEYS.forEach(function(s) {
        var t = d[s+"_total"]||0;
        var a = d[s+"_answered"]||0;
        var m = d[s+"_missed"]!==undefined ? d[s+"_missed"] : (t-a);
        var ah = d[s+"_after_hours_missed"]||0;
        storeStats[s].total += t; storeStats[s].answered += a; storeStats[s].missed += m; storeStats[s].afterHoursMissed += ah;
        totals.total += t; totals.answered += a; totals.missed += m; totals.afterHoursMissed += ah;
      });
    });
    return {totals:totals, storeStats:storeStats};
  }, [dailyCalls]);

  return (
    <ErrorBoundary>
    <div style={{ background:"var(--bg-page)",minHeight:"100vh",color:"var(--text-primary)",fontFamily:"'Space Grotesk',-apple-system,sans-serif" }}>
      <style>{"@keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.3 } }"}</style>
      <div style={{ background:"var(--bg-card-inner)",borderBottom:"1px solid var(--border-light)",padding:"16px 28px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12 }}>
        <div style={{ display:"flex",alignItems:"center",gap:14 }}>
          <svg width="38" height="38" viewBox="46 56 148 148" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="hg1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#00D4FF"/><stop offset="100%" stopColor="#7B2FFF"/></linearGradient>
              <linearGradient id="hg2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#7B2FFF"/><stop offset="100%" stopColor="#FF2D95"/></linearGradient>
              <linearGradient id="hg3" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#00D4FF"/><stop offset="50%" stopColor="#7B2FFF"/><stop offset="100%" stopColor="#FF2D95"/></linearGradient>
            </defs>
            <circle cx="120" cy="130" r="62" fill="none" stroke="url(#hg1)" strokeWidth="2.5" opacity="0.7"/>
            <circle cx="120" cy="130" r="44" fill="none" stroke="url(#hg3)" strokeWidth="2" opacity="0.85"/>
            <circle cx="120" cy="130" r="26" fill="none" stroke="url(#hg2)" strokeWidth="2" opacity="0.95"/>
            <circle cx="120" cy="130" r="7" fill="url(#hg3)"/><circle cx="120" cy="130" r="3.5" fill="#FFF" opacity="0.95"/>
            <line x1="120" y1="56" x2="120" y2="90" stroke="url(#hg1)" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
            <line x1="120" y1="170" x2="120" y2="204" stroke="url(#hg2)" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
            <line x1="46" y1="130" x2="80" y2="130" stroke="url(#hg1)" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
            <line x1="160" y1="130" x2="194" y2="130" stroke="url(#hg2)" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
          </svg>
          <div><h1 style={{ margin:0,fontSize:19,fontWeight:800 }}>{APP_NAME || "Focused Technologies"}</h1><p style={{ margin:0,color:"var(--text-muted)",fontSize:12 }}>{APP_SUBTITLE || "CPR Store Operations Dashboard"}</p></div>
        </div>
        <StoreToggle selected={storeFilter} onChange={setStoreFilter} />
        <a href="/appointments" style={{ padding:"8px 18px",borderRadius:8,border:"none",background:"linear-gradient(135deg,var(--green),var(--cyan))",color:"#000",fontSize:12,fontWeight:700,textDecoration:"none",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap" }}><span style={{ fontSize:14 }}>{"\uD83D\uDCC5"}</span>Appointments & Reviews</a>
        {/* Follows the store toggle, so whoever is looking at one store is one
            click from that store's board; "All Stores" gets the picker. */}
        <TVLink store={storeFilter} />
        <ThemeToggle style={{ marginLeft: 4 }} />
        {auth && (
          <div style={{ display:"flex",alignItems:"center",gap:10,marginLeft:12 }}>
            <div style={{ textAlign:"right" }}>
              <div style={{ color:"var(--text-primary)",fontSize:11,fontWeight:600 }}>{auth.userInfo ? auth.userInfo.name || auth.user.email : ""}</div>
              <div style={{ color:"var(--text-muted)",fontSize:9,textTransform:"capitalize" }}>{auth.role || ""}</div>
            </div>
            <button onClick={auth.signOut}
              style={{ padding:"6px 12px",borderRadius:6,border:"1px solid var(--border)",background:"transparent",color:"var(--text-secondary)",fontSize:10,cursor:"pointer",whiteSpace:"nowrap" }}>
              Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Preview banner — admin only */}
      {isAdmin && (
        <div style={{ background:isPreviewing?"#FF2D9515":"var(--bg-card-inner)",borderBottom:"1px solid "+(isPreviewing?"#FF2D9533":"var(--border-light)"),padding:"8px 28px",display:"flex",alignItems:"center",gap:12,flexWrap:"wrap" }}>
          <span style={{ color:"var(--text-secondary)",fontSize:11,fontWeight:600 }}>View as:</span>
          {[
            { id: null, label: "Admin (You)" },
            { id: "manager", label: "Manager" },
            { id: "employee", label: "Employee" },
          ].map(function(p) {
            var isActive = previewRole === p.id;
            return <button key={p.id || "admin"} onClick={function(){
              setPreviewRole(p.id);
              if (!p.id) { setPreviewEmployee(""); setPreviewStore(""); }
            }} style={{ padding:"4px 12px",borderRadius:6,border:"1px solid "+(isActive?"#FF2D9555":"var(--border)"),background:isActive?"#FF2D9518":"transparent",color:isActive?"var(--pink)":"var(--text-secondary)",fontSize:10,fontWeight:600,cursor:"pointer" }}>{p.label}</button>;
          })}
          {previewRole === "employee" && (
            <select value={previewEmployee} onChange={function(e){
              setPreviewEmployee(e.target.value);
              var emp = rosterList.find(function(r){return r.name === e.target.value;});
              if (emp) setPreviewStore(emp.store);
            }} style={{ padding:"4px 8px",borderRadius:6,border:"1px solid var(--border)",background:"var(--bg-card)",color:"var(--text-primary)",fontSize:10 }}>
              <option value="">Select employee...</option>
              {rosterList.filter(function(r){return r.active;}).map(function(r) {
                return <option key={r.name} value={r.name}>{r.name + " (" + (r.store || "all") + ")"}</option>;
              })}
            </select>
          )}
          {isPreviewing && (
            <span style={{ color:"var(--pink)",fontSize:10,fontStyle:"italic" }}>
              {previewRole === "employee" && previewEmployee ? "Viewing as: " + previewEmployee : "Previewing " + previewRole + " view"}
            </span>
          )}
        </div>
      )}

      <div style={{ background:"var(--bg-card-inner)",borderBottom:"1px solid var(--border-light)",padding:"0 28px",display:"flex",gap:0,overflowX:"auto" }}>
        {/* Render the first visible tab (scorecard) on its own so we can slot Coaching as the SECOND tab for admins */}
        {visibleTabs.slice(0, 1).map(function(tab) {
          return <button key={tab.id} onClick={function(){setActiveTab(tab.id);}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab===tab.id?"var(--text-primary)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab===tab.id?"2px solid var(--purple)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{tab.icon}</span>{tab.label}</button>;
        })}
        {coachAccess && !isPreviewing && (
          <button onClick={function(){setActiveTab("coaching");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="coaching"?"var(--pink)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="coaching"?"2px solid var(--pink)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83C\uDFAF"}</span>Coaching &amp; Training</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("leaderboard");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="leaderboard"?"var(--green)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="leaderboard"?"2px solid var(--green)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83D\uDCB0"}</span>Leaderboard</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("callquality");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="callquality"?"var(--pink)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="callquality"?"2px solid var(--pink)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83C\uDFA7"}</span>Call Quality</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("advanced_repairs");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="advanced_repairs"?"var(--yellow)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="advanced_repairs"?"2px solid var(--yellow)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83D\uDCCB"}</span>Advanced Repair Log</button>
        )}
        {(isAdmin || isArmView) && !isPreviewing && (
          <button onClick={function(){setActiveTab("advanced_repair_traffic");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="advanced_repair_traffic"?"var(--cyan)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="advanced_repair_traffic"?"2px solid var(--cyan)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83D\uDCC8"}</span>Non-Phone Repair Traffic</button>
        )}
        {visibleTabs.slice(1).map(function(tab) {
          return <button key={tab.id} onClick={function(){setActiveTab(tab.id);}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab===tab.id?"var(--text-primary)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab===tab.id?"2px solid var(--purple)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{tab.icon}</span>{tab.label}</button>;
        })}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("reviews");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="reviews"?"var(--cyan)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="reviews"?"2px solid var(--cyan)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"⭐"}</span>Reviews</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("promotions");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="promotions"?"var(--green)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="promotions"?"2px solid var(--green)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"🏷"}</span>Promotions</button>
        )}
        {(isAdmin || (auth && auth.role === "manager")) && !isPreviewing && (
          <button onClick={function(){setActiveTab("cash");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="cash"?"var(--green)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="cash"?"2px solid var(--green)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"🔒"}</span>Cash & Controls</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("attendance");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="attendance"?"var(--cyan)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="attendance"?"2px solid var(--cyan)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"⏰"}</span>Attendance</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("labor");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="labor"?"var(--cyan)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="labor"?"2px solid var(--cyan)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"💵"}</span>Labor</button>
        )}
        {isAdmin && !isPreviewing && (
          <button onClick={function(){setActiveTab("bonuses");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="bonuses"?"var(--yellow)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="bonuses"?"2px solid var(--yellow)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"🏅"}</span>Bonus Ledger</button>
        )}
        {isAdmin && !isPreviewing && (<>
          <button onClick={function(){setActiveTab("profitability");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="profitability"?"var(--green)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="profitability"?"2px solid var(--green)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\uD83D\uDCB0"}</span>Profitability</button>
          <button onClick={function(){setActiveTab("admin");}} style={{ padding:"14px 20px",border:"none",cursor:"pointer",background:"transparent",color:activeTab==="admin"?"var(--pink)":"var(--text-muted)",fontSize:13,fontWeight:600,borderBottom:activeTab==="admin"?"2px solid var(--pink)":"2px solid transparent",display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",fontFamily:"'Space Grotesk',sans-serif" }}><span style={{ fontSize:14 }}>{"\u2699\uFE0F"}</span>Admin</button>
        </>)}
      </div>
      {/* Content is capped and centred. Edge-to-edge on a wide monitor stretched
          tables so far apart that a row's name and its numbers were at opposite
          ends of the screen, and left every card looking marooned. */}
      <div style={{ padding:28,maxWidth:1600,margin:"0 auto",width:"100%" }}>
        <DataBanner isLive={isLive} isLoading={isLoading} isStored={isStored} lastSync={lastSync} onRefresh={loadStoredData} onLiveRefresh={loadLiveData} />
        {/* Yesterday at a glance, above whatever tab is open. Admins only (2026-12-10). */}
        {!isPreviewing && isAdmin && <MorningBrief onGoProfitability={function(){setActiveTab("profitability");}} onGoBonuses={function(){setActiveTab("bonuses");}} />}
        {activeTab==="scorecard" && allowed("scorecard") && <ScorecardTab storeFilter={storeFilter} viewAs={effectiveRole} viewEmployee={previewEmployee} />}
        {activeTab==="overview" && allowed("overview") && <CallPerformanceTab storeFilter={storeFilter} overviewStats={overviewStats} dailyCalls={dailyCalls} hourlyMissed={hourlyMissed} dowData={dowData} callbackData={callbackData} />}
        {activeTab==="audit" && allowed("audit") && <AuditTab rawCallData={rawCallData} storeFilter={storeFilter} />}
        {activeTab==="sales" && allowed("sales") && <SalesTab viewAs={effectiveRole} viewEmployee={previewEmployee} />}
        {activeTab==="daily_profit" && allowed("daily_profit") && <DailyProfitTab />}
        {activeTab==="compliance" && allowed("compliance") && <ComplianceTab storeFilter={storeFilter} viewAs={effectiveRole} viewEmployee={previewEmployee} />}
        {activeTab==="price_demand" && allowed("price_demand") && <PriceDemandTab storeFilter={storeFilter} />}
        {activeTab==="insights" && allowed("insights") && <InsightsTab storeFilter={storeFilter} />}
        {activeTab==="employees" && allowed("employees") && isAdmin && !previewRole && (
          <div style={{ marginBottom: 28 }}>
            <EmployeeBreakdown recordsOnly storeFilter={storeFilter} period={new Date().toLocaleDateString("en-CA", { timeZone: "America/Indiana/Indianapolis" }).slice(0, 7)} />
          </div>
        )}
        {activeTab==="employees" && allowed("employees") && <EmployeeTab storeFilter={storeFilter} />}
        {activeTab==="schedule" && allowed("schedule") && <ScheduleTab storeFilter={storeFilter} />}
        {activeTab==="profitability" && allowed("profitability") && <ProfitabilityTab />}
        {activeTab==="coaching" && allowed("coaching") && coachAccess && !isPreviewing && <CoachingTraining />}
        {activeTab==="leaderboard" && allowed("leaderboard") && <LeaderboardTab />}
        {activeTab==="callquality" && allowed("callquality") && <CallQualityTab />}
        {activeTab==="advanced_repairs" && allowed("advanced_repairs") && <AdvancedRepairsTab />}
        {activeTab==="advanced_repair_traffic" && allowed("advanced_repair_traffic") && <AdvancedRepairTrafficSummary />}
        {activeTab==="bonuses" && allowed("bonuses") && isAdmin && !isPreviewing && <BonusesTab />}
        {activeTab==="reviews" && allowed("reviews") && <ReviewsTab />}
        {activeTab==="promotions" && allowed("promotions") && <PromotionsTab />}
        {activeTab==="cash" && allowed("cash") && <CashControlsTab />}
        {activeTab==="attendance" && allowed("attendance") && isAdmin && <AttendanceTab />}
        {activeTab==="labor" && allowed("labor") && isAdmin && <LaborTab />}
        {activeTab==="admin" && allowed("admin") && <AdminTab onPreview={function(role, name, store){
          setPreviewRole(role === "admin" ? null : role);
          setPreviewEmployee(role === "employee" ? name : "");
          setPreviewStore(store || "");
          setActiveTab("scorecard");
        }} />}
      </div>
      <div style={{ padding:"16px 28px",borderTop:"1px solid var(--border-light)",color:"#4A4D55",fontSize:11,textAlign:"center" }}>
        {isStored ? "Stored data" : isLive ? "Live data" : "Sample data"} | {APP_NAME || "Focused Technologies"}
      </div>

      {/* AI Assistant floating button. Admins only (2026-12-10): it reads every
          person's sales, commission and the P&L to answer questions. */}
      {!aiOpen && isAdmin && !isPreviewing && (
        <button onClick={function(){setAiOpen(true);}}
          style={{ position:"fixed",bottom:24,right:24,width:56,height:56,borderRadius:16,border:"none",background:"linear-gradient(135deg,var(--purple),var(--cyan))",color:"#FFF",fontSize:24,cursor:"pointer",boxShadow:"0 4px 20px rgba(123,47,255,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:9999,transition:"transform 0.2s" }}
          onMouseEnter={function(e){e.target.style.transform="scale(1.1)";}}
          onMouseLeave={function(e){e.target.style.transform="scale(1)";}}>
          {"\u2728"}
        </button>
      )}

      {/* AI Assistant panel */}
      {isAdmin && <AIAssistant isOpen={aiOpen} onClose={function(){setAiOpen(false);}} />}
    </div>
    </ErrorBoundary>
  );
}
