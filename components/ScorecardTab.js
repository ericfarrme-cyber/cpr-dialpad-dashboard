'use client';

import { useState, useEffect } from "react";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from "recharts";
import { STORES } from "@/lib/constants";
import EmployeeBreakdown from "@/components/EmployeeBreakdown";
import { useAuditTrend, trendFor, TrendBadge, TrendLine } from "@/components/AuditTrend";

var STORE_KEYS = Object.keys(STORES);

function scoreColor(s) { return s >= 80 ? "var(--green)" : s >= 60 ? "var(--yellow)" : s >= 40 ? "var(--orange)" : "var(--red)"; }
function scoreGrade(s) { return s >= 93 ? "A+" : s >= 90 ? "A" : s >= 87 ? "A-" : s >= 83 ? "B+" : s >= 80 ? "B" : s >= 77 ? "B-" : s >= 73 ? "C+" : s >= 70 ? "C" : s >= 67 ? "C-" : s >= 60 ? "D" : "F"; }
function fmt(n) { return "$" + parseFloat(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }); }

function ScoreRing({ score, size, strokeWidth, color }) {
  var r = (size - strokeWidth) / 2;
  var circ = 2 * Math.PI * r;
  var offset = circ - (score / 100) * circ;
  var sc = color || scoreColor(score);
  return (
    <div style={{ position: "relative", width: size, height: size, display: "inline-block" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#1E2028" strokeWidth={strokeWidth} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={sc} strokeWidth={strokeWidth}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease" }} />
      </svg>
      <div style={{ position: "absolute", top: 0, left: 0, width: size, height: size, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: sc, fontSize: size > 100 ? 32 : size > 60 ? 18 : 14, fontWeight: 800, lineHeight: 1 }}>{score}</div>
      </div>
    </div>
  );
}

function MiniBar({ value, max, color }) {
  var pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div style={{ background: "var(--bg-card-inner)", borderRadius: 3, height: 4, overflow: "hidden", marginTop: 3 }}>
      <div style={{ width: pct + "%", height: "100%", background: color || scoreColor(pct), borderRadius: 3 }} />
    </div>
  );
}

export default function ScorecardTab({ storeFilter, viewAs, viewEmployee }) {
  var isEmployeeView = viewAs === "employee" && viewEmployee;
  var [data, setData] = useState(null);
  var [loading, setLoading] = useState(true);
  var [expandedEmp, setExpandedEmp] = useState(null);
  var [view, setView] = useState("scores");
  var [editingKey, setEditingKey] = useState(null);
  var [editVal, setEditVal] = useState("");
  var [configMsg, setConfigMsg] = useState(null);
  // Full employee breakdown (Matt, 2026-12-07). Admin only, like Attendance:
  // it carries punctuality and per-person profit. The route is the real gate.
  var isAdmin = viewAs === "admin";
  var [breakdownFor, setBreakdownFor] = useState(null);

  // Period selector — generate last 12 months
  var now = new Date();
  var periodOptions = [];
  for (var mi = 0; mi < 12; mi++) {
    var d = new Date(now.getFullYear(), now.getMonth() - mi, 1);
    var pVal = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    var pLabel = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    periodOptions.push({ value: pVal, label: pLabel });
  }
  var currentPeriod = periodOptions[0].value;
  var [selectedPeriod, setSelectedPeriod] = useState(currentPeriod);

  var loadScorecard = async function() {
    setLoading(true);
    try {
      var url = "/api/dialpad/scorecard?period=" + selectedPeriod;
      var res = await fetch(url);
      var json = await res.json();
      if (json.success) setData(json);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(function() { loadScorecard(); }, [selectedPeriod]);
  // 3-month rolling audit trend (Matt, 2026-12-22). Display only.
  var auditTrend = useAuditTrend(selectedPeriod, data && data.period === selectedPeriod ? data.employeeScores : null);

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>Calculating scores...</div>;
  if (!data) return <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>No scorecard data available.</div>;

  var empScores = data.employeeScores || [];
  var ranked = data.ranked || [];
  var storeScores = data.scores || {};
  var configMap = data.configMap || {};

  var updateConfig = async function(key, value) {
    try {
      var res = await fetch("/api/dialpad/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_commission", key: key, value: value })
      });
      var json = await res.json();
      if (json.success) {
        setEditingKey(null);
        setConfigMsg({ type: "success", text: "Updated — reload scores to see changes" });
        setTimeout(function() { setConfigMsg(null); }, 4000);
      }
    } catch(e) { setConfigMsg({ type: "error", text: e.message }); }
  };

  var filteredEmps = storeFilter && storeFilter !== "all"
    ? empScores.filter(function(e) { return e.store === storeFilter; })
    : empScores;

  // Employee view: only show their own data
  if (isEmployeeView) {
    filteredEmps = empScores.filter(function(e) {
      return e.name.toLowerCase() === viewEmployee.toLowerCase();
    });
  }

  var scorecardSubtabs = isEmployeeView || viewAs === "employee"
    ? [{id:"scores",label:isEmployeeView?"My Scores":"Scores",icon:"\uD83C\uDFC6"}]
    : [{id:"scores",label:"Scores",icon:"\uD83C\uDFC6"}]
        .concat(isAdmin ? [{id:"breakdown",label:"Full Breakdown",icon:"\uD83E\uDDED"}] : [])
        .concat([{id:"config",label:"Scoring Config",icon:"\u2699\uFE0F"}]);

  var radarData = [
    { category: "Repairs", fullMark: 100 },
    { category: "Audit", fullMark: 100 },
    { category: "Calls", fullMark: 100 },
    { category: "Experience", fullMark: 100 },
    { category: "Compliance", fullMark: 100 },
  ];
  STORE_KEYS.forEach(function(sk) {
    var s = storeScores[sk];
    if (s) {
      radarData[0][sk] = s.categories.revenue.score;
      radarData[1][sk] = s.categories.audit.score;
      radarData[2][sk] = s.categories.calls.score;
      radarData[3][sk] = s.categories.experience.score;
      radarData[4][sk] = s.categories.compliance ? s.categories.compliance.score : 0;
    }
  });

  return (
    <div>
      {/* Sub-nav */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 4 }}>
          {scorecardSubtabs.map(function(v) {
            return <button key={v.id} onClick={function(){setView(v.id);}} style={{ padding:"8px 14px",borderRadius:8,border:"none",cursor:"pointer",background:view===v.id?"#7B2FFF22":"var(--bg-card)",color:view===v.id?"var(--purple)":"var(--text-secondary)",fontSize:12,fontWeight:600 }}>{v.icon+" "+v.label}</button>;
          })}
        </div>
        {(view === "scores" || view === "breakdown") && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "var(--text-muted)", fontSize: 11 }}>{"\uD83D\uDCC5"}</span>
            <select value={selectedPeriod} onChange={function(e) { setSelectedPeriod(e.target.value); }}
              style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: selectedPeriod === currentPeriod ? "var(--text-secondary)" : "var(--yellow)", fontSize: 12, fontWeight: 600, cursor: "pointer", outline: "none" }}>
              {periodOptions.map(function(p) {
                return <option key={p.value} value={p.value}>{p.label}</option>;
              })}
            </select>
            {selectedPeriod !== currentPeriod && (
              <button onClick={function() { setSelectedPeriod(currentPeriod); }}
                style={{ padding: "4px 10px", borderRadius: 5, border: "1px solid #7B2FFF33", background: "#7B2FFF11", color: "var(--purple)", fontSize: 10, fontWeight: 600, cursor: "pointer" }}>
                Current
              </button>
            )}
          </div>
        )}
      </div>

      {/* ═══ CONFIG VIEW ═══ */}
      {view === "config" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <span style={{ fontSize: 20 }}>{"\u2699\uFE0F"}</span>
            <div>
              <h2 style={{ color: "var(--text-primary)", fontSize: 17, fontWeight: 700, margin: 0 }}>Scoring Configuration</h2>
              <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "2px 0 0" }}>Adjust weights and targets. Weights within each group should sum to 100%.</p>
            </div>
          </div>

          {configMsg && (
            <div style={{ padding:"10px 16px",borderRadius:8,marginBottom:16,background:configMsg.type==="success"?"#4ADE8012":"#F8717112",border:"1px solid "+(configMsg.type==="success"?"#4ADE8033":"#F8717133"),color:configMsg.type==="success"?"var(--green)":"var(--red)",fontSize:13 }}>
              {configMsg.text}
            </div>
          )}

          {[
            { title: "Employee Weights", subtitle: "Main category weights (should sum to 100%)", items: [
              { key: "emp_weight_repairs", label: "Repairs & Production", pct: true },
              { key: "emp_weight_audit", label: "Phone Audit Quality", pct: true },
              { key: "emp_weight_compliance", label: "Ticket Compliance", pct: true },
            ]},
            { title: "Repair Sub-Weights", subtitle: "Within Repairs category (should sum to 100%)", items: [
              { key: "emp_repair_sub_qty", label: "Repair Ticket Qty", pct: true },
              { key: "emp_repair_sub_accy", label: "Accessory GP", pct: true },
              { key: "emp_repair_sub_clean", label: "Cleanings", pct: true },
            ]},
            { title: "Audit Sub-Weights", subtitle: "Within Audit category (should sum to 100%)", items: [
              { key: "emp_audit_sub_score", label: "Avg Audit Score", pct: true },
              { key: "emp_audit_sub_appt", label: "Appt Offered Rate", pct: true },
              { key: "emp_audit_sub_warranty", label: "Warranty Mentioned", pct: true },
            ]},
            { title: "Employee Targets", subtitle: "Monthly targets per employee", items: [
              { key: "emp_target_repairs", label: "Repairs / Month" },
              { key: "emp_target_accy_gp", label: "Accessory GP / Month", dollar: true },
              { key: "emp_target_cleans", label: "Cleanings / Month" },
            ]},
            { title: "Store Weights", subtitle: "Store-level category weights (should sum to 100%)", items: [
              { key: "store_weight_repairs", label: "Repairs & Production", pct: true },
              { key: "store_weight_audit", label: "Phone Audit Quality", pct: true },
              { key: "store_weight_calls", label: "Call Handling", pct: true },
              { key: "store_weight_cx", label: "Customer Experience", pct: true },
              { key: "store_weight_compliance", label: "Ticket Compliance", pct: true },
            ]},
            { title: "Store Targets", subtitle: "Monthly targets per store", items: [
              { key: "store_target_repairs", label: "Repairs / Month" },
              { key: "store_target_accy_gp", label: "Accessory GP / Month", dollar: true },
              { key: "store_target_cleans", label: "Cleanings / Month" },
            ]},
          ].map(function(group) {
            var groupSum = group.items.filter(function(i){return i.pct;}).reduce(function(s, i) {
              return s + (configMap[i.key] !== undefined ? configMap[i.key] : 0);
            }, 0);
            var sumPct = Math.round(groupSum * 100);
            var hasPctItems = group.items.some(function(i){return i.pct;});
            return (
              <div key={group.title} style={{ background: "var(--bg-card)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div>
                    <div style={{ color: "var(--text-primary)", fontSize: 14, fontWeight: 700 }}>{group.title}</div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{group.subtitle}</div>
                  </div>
                  {hasPctItems && (
                    <div style={{ padding: "3px 10px", borderRadius: 6, background: sumPct === 100 ? "#4ADE8022" : "#F8717122", color: sumPct === 100 ? "var(--green)" : "var(--red)", fontSize: 12, fontWeight: 700 }}>
                      {sumPct + "%"}
                    </div>
                  )}
                </div>
                {group.items.map(function(item) {
                  var val = configMap[item.key];
                  var isEditing = editingKey === item.key;
                  var displayVal = item.pct ? Math.round((val || 0) * 100) + "%" : item.dollar ? "$" + parseFloat(val || 0).toFixed(0) : parseFloat(val || 0).toFixed(0);
                  return (
                    <div key={item.key} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ color: "var(--text-body)", fontSize: 13 }}>{item.label}</span>
                      {isEditing ? (
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <input value={editVal} onChange={function(e){setEditVal(e.target.value);}}
                            style={{ width: 70, padding: "5px 8px", borderRadius: 6, border: "1px solid #7B2FFF44", background: "var(--bg-card-inner)", color: "var(--text-primary)", fontSize: 14, fontWeight: 700, textAlign: "right" }}
                            autoFocus />
                          <button onClick={function(){
                            var v = parseFloat(editVal);
                            if (item.pct) v = v / 100;
                            updateConfig(item.key, v);
                            configMap[item.key] = v;
                          }} style={{ padding: "5px 10px", borderRadius: 6, border: "none", background: "var(--green)", color: "#000", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Save</button>
                          <button onClick={function(){setEditingKey(null);}} style={{ padding: "5px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", fontSize: 11, cursor: "pointer" }}>Cancel</button>
                        </div>
                      ) : (
                        <button onClick={function(){
                          setEditingKey(item.key);
                          setEditVal(item.pct ? Math.round((val || 0) * 100).toString() : parseFloat(val || 0).toFixed(0));
                        }} style={{ padding: "5px 14px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-card-inner)", color: "var(--yellow)", fontSize: 15, fontWeight: 800, cursor: "pointer", minWidth: 70, textAlign: "center" }}>
                          {displayVal}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}

          <button onClick={function(){ loadScorecard(); setView("scores"); }}
            style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: "linear-gradient(135deg, var(--cyan), var(--purple))", color: "#FFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            Recalculate Scores
          </button>
        </div>
      )}

      {/* ═══ FULL BREAKDOWN (admin) ═══ */}
      {view === "breakdown" && isAdmin && (
        <EmployeeBreakdown period={selectedPeriod} scorecard={data} storeFilter={storeFilter} onPeriod={setSelectedPeriod} />
      )}
      {breakdownFor && isAdmin && (
        <EmployeeBreakdown drawerOnly period={selectedPeriod} scorecard={data} storeFilter={storeFilter} openName={breakdownFor} onClose={function() { setBreakdownFor(null); }} onPeriod={setSelectedPeriod} />
      )}

      {/* ═══ SCORES VIEW ═══ */}
      {view === "scores" && (<div>

      {selectedPeriod !== currentPeriod && (
        <div style={{ background: "#FBBF2410", border: "1px solid #FBBF2433", borderRadius: 10, padding: "10px 16px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 14 }}>{"\uD83D\uDCC6"}</span>
            <span style={{ color: "var(--yellow)", fontSize: 12, fontWeight: 600 }}>
              {"Viewing: " + periodOptions.find(function(p) { return p.value === selectedPeriod; }).label}
            </span>
          </div>
          <button onClick={function() { setSelectedPeriod(currentPeriod); }}
            style={{ padding: "4px 12px", borderRadius: 5, border: "none", background: "var(--yellow)", color: "#000", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
            Back to Current
          </button>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 20 }}>{"\uD83C\uDFC6"}</span>
        <div>
          <h2 style={{ color: "var(--text-primary)", fontSize: 17, fontWeight: 700, margin: 0 }}>{isEmployeeView ? "My Scorecard" : "Employee Scorecard"}</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "2px 0 0" }}>{"Scored on Repairs (" + Math.round((configMap.emp_weight_repairs || 0.35) * 100) + "%) + Phone Audit (" + Math.round((configMap.emp_weight_audit || 0.35) * 100) + "%) + Ticket Compliance (" + Math.round((configMap.emp_weight_compliance || 0.30) * 100) + "%)"}</p>
        </div>
      </div>

      {filteredEmps.length > 0 ? (
        <div style={{ background: "var(--bg-card)", borderRadius: 12, padding: 20, marginBottom: 28 }}>
          {filteredEmps.map(function(emp, i) {
            var sc = scoreColor(emp.overall);
            var medal = i === 0 ? "\uD83E\uDD47" : i === 1 ? "\uD83E\uDD48" : i === 2 ? "\uD83E\uDD49" : "#" + (i + 1);
            var store = STORES[emp.store];
            var isExpanded = expandedEmp === emp.name;
            return (
              <div key={emp.name} style={{ borderBottom: "1px solid var(--border-light)" }}>
                <div onClick={function() { setExpandedEmp(isExpanded ? null : emp.name); }}
                  style={{ padding: "14px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", background: isExpanded ? "var(--bg-card-inner)" : "transparent" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ fontSize: 18, width: 28, textAlign: "center" }}>{medal}</span>
                    <ScoreRing score={emp.overall} size={48} strokeWidth={4} />
                    <div style={{ minWidth: 120 }}>
                      <div style={{ color: "var(--text-primary)", fontSize: 14, fontWeight: 700 }}>{emp.name}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {store && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, color: store.color }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: store.color }} />
                          {store.name.replace("CPR ", "")}
                        </span>}
                        {emp.role && <span style={{ color: "var(--text-muted)", fontSize: 10 }}>{emp.role}</span>}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--text-secondary)", fontSize: 9, textTransform: "uppercase" }}>Repairs</div>
                      <div style={{ color: scoreColor(emp.repairs.score), fontSize: 14, fontWeight: 700 }}>{emp.repairs.score}</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--text-secondary)", fontSize: 9, textTransform: "uppercase" }}>Audit</div>
                      <div style={{ color: scoreColor(emp.audit.score), fontSize: 14, fontWeight: 700 }}>{emp.audit.score}</div>
                      {auditTrend.months && <TrendBadge trend={trendFor(emp.name, auditTrend.months)} periods={auditTrend.periods} />}
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--text-secondary)", fontSize: 9, textTransform: "uppercase" }}>Compliance</div>
                      <div style={{ color: emp.compliance && emp.compliance.tickets_graded > 0 ? scoreColor(emp.compliance.score) : "var(--text-muted)", fontSize: 14, fontWeight: 700 }}>{emp.compliance && emp.compliance.tickets_graded > 0 ? emp.compliance.score : "—"}</div>
                    </div>
                    <div style={{ padding: "6px 14px", borderRadius: 8, background: sc + "22", color: sc, fontSize: 18, fontWeight: 800 }}>
                      {emp.overall}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ padding: "0 12px 20px 56px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginTop: 8 }}>
                      <div style={{ background: "var(--bg-page)", borderRadius: 10, padding: 16, border: "1px solid #7B2FFF22" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                          <div style={{ color: "var(--purple)", fontSize: 12, fontWeight: 700 }}>{"\uD83D\uDD27 Repairs & Production"}</div>
                          <div style={{ color: scoreColor(emp.repairs.score), fontSize: 16, fontWeight: 800 }}>{emp.repairs.score + "/100"}</div>
                        </div>
                        {[
                          { label: "Phone Repairs", value: emp.repairs.phone_tickets, target: configMap.emp_target_repairs || 20, weight: Math.round((configMap.emp_repair_sub_qty || 0.25) * 100) + "%" },
                          { label: "Other Repairs", value: emp.repairs.other_tickets },
                          { label: "Accessory GP", value: fmt(emp.repairs.accy_gp), raw: emp.repairs.accy_gp, target: configMap.emp_target_accy_gp || 200, weight: Math.round((configMap.emp_repair_sub_accy || 0.50) * 100) + "%", isMoney: true },
                          { label: "Cleanings", value: emp.repairs.clean_count, target: configMap.emp_target_cleans || 4, weight: Math.round((configMap.emp_repair_sub_clean || 0.25) * 100) + "%" },
                        ].map(function(item, j) {
                          var pctOfTarget = item.target ? ((item.isMoney ? item.raw : item.value) / item.target) * 100 : null;
                          return (
                            <div key={j} style={{ marginBottom: 8 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
                                <span style={{ color: "var(--text-body)", fontSize: 11 }}>
                                  {item.label}
                                  {item.weight && <span style={{ color: "var(--text-muted)", fontSize: 9, marginLeft: 4 }}>{item.weight}</span>}
                                </span>
                                <span style={{ fontSize: 13, fontWeight: 700, color: pctOfTarget !== null ? (pctOfTarget >= 100 ? "var(--green)" : pctOfTarget >= 60 ? "var(--yellow)" : "var(--red)") : "var(--text-primary)" }}>
                                  {item.isMoney ? item.value : item.value}
                                  {item.target && <span style={{ color: "var(--text-muted)", fontSize: 10, fontWeight: 400 }}>{" / " + (item.isMoney ? fmt(item.target) : item.target)}</span>}
                                </span>
                              </div>
                              {item.target && <MiniBar value={item.isMoney ? item.raw : item.value} max={item.target} />}
                            </div>
                          );
                        })}
                      </div>

                      <div style={{ background: "var(--bg-page)", borderRadius: 10, padding: 16, border: "1px solid #00D4FF22" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                          <div style={{ color: "var(--cyan)", fontSize: 12, fontWeight: 700 }}>{"\uD83C\uDFAF Phone Audit Quality"}</div>
                          <div style={{ color: scoreColor(emp.audit.score), fontSize: 16, fontWeight: 800 }}>{emp.audit.score + "/100"}</div>
                        </div>
                        {emp.audit.total_audits > 0 ? (
                          <div>
                            {[
                              { label: "Avg Audit Score", value: emp.audit.avg_pct + "%", pct: emp.audit.avg_pct, weight: Math.round((configMap.emp_audit_sub_score || 0.50) * 100) + "%" },
                              { label: "Appt Offered Rate", value: emp.audit.appt_rate + "%", pct: emp.audit.appt_rate, weight: Math.round((configMap.emp_audit_sub_appt || 0.25) * 100) + "%" },
                              { label: "Warranty Mentioned", value: emp.audit.warranty_rate + "%", pct: emp.audit.warranty_rate, weight: Math.round((configMap.emp_audit_sub_warranty || 0.25) * 100) + "%" },
                            ].map(function(item, j) {
                              return (
                                <div key={j} style={{ marginBottom: 8 }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
                                    <span style={{ color: "var(--text-body)", fontSize: 11 }}>
                                      {item.label}
                                      <span style={{ color: "var(--text-muted)", fontSize: 9, marginLeft: 4 }}>{item.weight}</span>
                                    </span>
                                    <span style={{ color: scoreColor(item.pct), fontSize: 13, fontWeight: 700 }}>{item.value}</span>
                                  </div>
                                  <MiniBar value={item.pct} max={100} />
                                </div>
                              );
                            })}
                            <div style={{ marginTop: 10, padding: "6px 10px", borderRadius: 6, background: "var(--bg-card-inner)", display: "flex", justifyContent: "space-between" }}>
                              <span style={{ color: "var(--text-secondary)", fontSize: 10 }}>{emp.audit.total_audits + " audits (" + emp.audit.opp_audits + " opportunity)"}</span>
                            </div>
                            {auditTrend.months ? <TrendLine trend={trendFor(emp.name, auditTrend.months)} periods={auditTrend.periods} /> : auditTrend.error ? <div style={{ marginTop: 8, fontSize: 10.5, color: "var(--red)" }}>3-month trend could not load: {auditTrend.error}</div> : null}
                          </div>
                        ) : (
                          <div style={{ color: "var(--text-muted)", fontSize: 11, padding: 12, textAlign: "center" }}>No audits yet</div>
                        )}
                      </div>

                      {/* Compliance */}
                      <div style={{ background: "var(--bg-page)", borderRadius: 10, padding: 16, border: "1px solid #FF2D9522" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                          <div style={{ color: "var(--pink)", fontSize: 12, fontWeight: 700 }}>{"\uD83D\uDCCB Ticket Compliance"}</div>
                          <div style={{ color: emp.compliance && emp.compliance.tickets_graded > 0 ? scoreColor(emp.compliance.score) : "var(--text-muted)", fontSize: 16, fontWeight: 800 }}>{emp.compliance && emp.compliance.tickets_graded > 0 ? emp.compliance.score + "/100" : "—"}</div>
                        </div>
                        {emp.compliance && emp.compliance.tickets_graded > 0 ? (
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                              <span style={{ color: "var(--text-body)", fontSize: 11 }}>Tickets Graded</span>
                              <span style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 700 }}>{emp.compliance.tickets_graded}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                              <span style={{ color: "var(--text-body)", fontSize: 11 }}>Avg Score</span>
                              <span style={{ color: scoreColor(emp.compliance.score), fontSize: 13, fontWeight: 700 }}>{emp.compliance.score + "%"}</span>
                            </div>
                            <MiniBar value={emp.compliance.score} max={100} />
                          </div>
                        ) : (
                          <div style={{ color: "var(--text-muted)", fontSize: 11, padding: 12, textAlign: "center" }}>No tickets graded yet</div>
                        )}
                      </div>
                    </div>
                    {isAdmin && (
                      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
                        <button onClick={function(e) { e.stopPropagation(); setBreakdownFor(emp.name); }}
                          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 800, color: "#fff", background: "linear-gradient(135deg, var(--purple), var(--pink))", boxShadow: "0 10px 24px -12px var(--purple)" }}>
                          {"🧭 Full employee breakdown →"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ background: "var(--bg-card)", borderRadius: 12, padding: 40, textAlign: "center", marginBottom: 28 }}>
          <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No employee data yet. Import sales data and run audits to see scores.</div>
        </div>
      )}

      {!isEmployeeView && (<div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 20 }}>{"\uD83C\uDFEA"}</span>
        <div>
          <h2 style={{ color: "var(--text-primary)", fontSize: 17, fontWeight: 700, margin: 0 }}>Store Performance</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "2px 0 0" }}>Overall store grades including call handling and customer experience</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(" + Math.min(ranked.length, 3) + ",1fr)", gap: 16, marginBottom: 20 }}>
        {ranked.map(function(s, i) {
          var store = STORES[s.store];
          if (!store) return null;
          var medal = i === 0 ? "\uD83E\uDD47" : i === 1 ? "\uD83E\uDD48" : "\uD83E\uDD49";
          return (
            <div key={s.store} style={{ background: "var(--bg-card)", borderRadius: 14, padding: 20, border: i === 0 ? "2px solid " + store.color + "33" : "1px solid var(--border-light)", textAlign: "center" }}>
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 12, marginBottom: 12 }}>
                <span style={{ fontSize: 22 }}>{medal}</span>
                <ScoreRing score={s.overall} size={80} strokeWidth={5} />
              </div>
              <div style={{ color: store.color, fontSize: 15, fontWeight: 800, marginBottom: 8 }}>{store.name}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 4 }}>
                {[
                  { label: "Repairs", score: s.categories.revenue.score },
                  { label: "Audit", score: s.categories.audit.score },
                  { label: "Calls", score: s.categories.calls.score },
                  { label: "CX", score: s.categories.experience.score },
                  { label: "Comply", score: s.categories.compliance ? s.categories.compliance.score : 0 },
                ].map(function(cat) {
                  return (
                    <div key={cat.label} style={{ background: "var(--bg-card-inner)", borderRadius: 6, padding: "6px 2px" }}>
                      <div style={{ color: scoreColor(cat.score), fontSize: 13, fontWeight: 700 }}>{cat.score}</div>
                      <div style={{ color: "var(--text-muted)", fontSize: 8, textTransform: "uppercase" }}>{cat.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ background: "var(--bg-card)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
        <div style={{ color: "var(--text-primary)", fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Store Comparison</div>
        <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData}>
              <PolarGrid stroke="#2A2D35" />
              <PolarAngleAxis dataKey="category" tick={{ fill: "#8B8F98", fontSize: 12 }} />
              <PolarRadiusAxis tick={{ fill: "#6B6F78", fontSize: 9 }} domain={[0, 100]} axisLine={false} />
              {STORE_KEYS.map(function(sk) {
                var store = STORES[sk];
                return (storeFilter === "all" || storeFilter === sk) ? (
                  <Radar key={sk} name={store.name.replace("CPR ", "")} dataKey={sk}
                    stroke={store.color} fill={store.color} fillOpacity={0.12} strokeWidth={2} />
                ) : null;
              })}
              <Tooltip contentStyle={{ background: "var(--border-light)", border: "1px solid var(--border)", borderRadius: 8 }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 8 }}>
          {STORE_KEYS.map(function(sk) {
            var store = STORES[sk];
            return <div key={sk} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: store.color }} />
              <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{store.name.replace("CPR ", "")}</span>
            </div>;
          })}
        </div>
      </div>
      </div>)}

      {!isEmployeeView && viewAs !== "employee" && (
      <div style={{ background: "var(--bg-card)", borderRadius: 12, padding: 16 }}>
        <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
          <strong style={{ color: "var(--text-secondary)" }}>Employee scoring:</strong> Repairs ({Math.round((configMap.emp_weight_repairs||0.35)*100)}%) + Phone Audit ({Math.round((configMap.emp_weight_audit||0.35)*100)}%) + Ticket Compliance ({Math.round((configMap.emp_weight_compliance||0.30)*100)}%).
          <strong style={{ color: "var(--text-secondary)", marginLeft: 8 }}>Store scoring:</strong> Repairs ({Math.round((configMap.store_weight_repairs||0.25)*100)}%) + Audit ({Math.round((configMap.store_weight_audit||0.20)*100)}%) + Calls ({Math.round((configMap.store_weight_calls||0.15)*100)}%) + CX ({Math.round((configMap.store_weight_cx||0.10)*100)}%) + Compliance ({Math.round((configMap.store_weight_compliance||0.20)*100)}%).
          <button onClick={function(){setView("config");}} style={{ marginLeft:8,color:"var(--purple)",background:"none",border:"none",cursor:"pointer",fontSize:11,textDecoration:"underline" }}>Edit weights</button>
        </div>
      </div>
      )}
      </div>)}
    </div>
  );
}
