// Who is asking, and which duties they hold. Server only (reads employee_records
// with the service key). Used by store-ops and extract-shrinkage so the two agree
// on who may upload an inventory report.
//
// The login (dashboard_users.name) is resolved through the roster, never matched as
// typed: shared store logins ("General Access") resolve to nobody and hold no duties.
import { buildResolver, resolveNamePersonish } from "@/lib/roster-resolver";
import { isMissingTable } from "@/lib/constants";
import { DUTY_KEYS } from "@/lib/store-ops";

var STORES = ["fishers", "bloomington", "indianapolis"];

export async function callerDuties(supabase, authResult) {
  var out = { name: null, store: null, duties: [], role: authResult && authResult.role, records_unavailable: false };
  var ro = await supabase.from("employee_roster").select("name, store, aliases, active").eq("active", true);
  if (ro.error) throw new Error("employee_roster: " + ro.error.message);
  var map = buildResolver(ro.data || []).map;
  var name = authResult && authResult.name ? resolveNamePersonish(String(authResult.name).trim(), map) : null;
  if (!name) return out;
  out.name = name;
  var r = (ro.data || []).find(function (x) { return x.name === name; });
  out.store = r && STORES.indexOf(r.store) >= 0 ? r.store : null;
  var rec = await supabase.from("employee_records").select("duties, home_store").eq("employee", name).maybeSingle();
  if (rec.error) {
    // Missing table OR a column the store-ops migration adds: degrade, say so.
    if (isMissingTable(rec.error) || /column/i.test(rec.error.message || "")) { out.records_unavailable = true; return out; }
    throw new Error("employee_records: " + rec.error.message);
  }
  if (rec.data) {
    out.duties = (rec.data.duties || []).filter(function (d) { return DUTY_KEYS.indexOf(d) >= 0; });
    if (rec.data.home_store && STORES.indexOf(rec.data.home_store) >= 0) out.store = rec.data.home_store;
  }
  return out;
}
