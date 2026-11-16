// 70-sam-advisor-ci-attributes (server side): completes the host CI attributes the CMDB Workspace "SAM CMDB success advisor" counts as missing.
// The advisor tiles count INSTALLS (view sn_cmdb_advisor_sam_sw_install) whose host CI (installed_on) has an empty field, so this script
// fills the empty fields on the CIs that host installs (and only on CIs tagged source:itam-demo-data):
//   environment (Production), assigned_to (ASSIGNEE_NAME), cpu_count / cpu_core_count / cpu_core_thread.
// It never writes the advisor's own data, normalization fields (edition, version) or sys_updated_on.
// To stage a gap on purpose, list the CI and the fields to keep empty in LEAVE_BLANK. Gaps are left as they are, never created.
//
// Real flow: these are plain user-editable CI fields (a discovery run or an admin sets them). Nothing the platform computes is written.
// Side effect (platform behaviour, not written here): every CI this script updates gets a new sys_updated_on, which lowers the
// "CIs not updated in last 30 days" tile. Expected, record it in reference/ after the live run.
// Tiles refresh only after the job "CMDB Advisor - SAM Daily Data Collection" (sysauto_script 9880ba5a839749899f7657c80eb036db) runs;
// that is a separate step (UI, scripts/ui) and not done here.
//
// Background script via the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHSAMADVATTR.
// DRY_RUN defaults to true (reads only; logs what would be updated or skipped). Set it to false only on rlwap4 and only when the user has said so.
// Re-running is safe: only empty fields are filled.
//
// Expected result: manifests/software-asset-management.md (section CMDB advisor)

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.11.02.1';
var SOURCE_PREFIX = 'source:itam-demo-data';
var ASSIGNEE_NAME = 'Beth Anglin'; // resolved by name; the script fails the CI update if no active user matches
var ENVIRONMENT = 'Production';
var LEAVE_BLANK = {
  // 'ITD-WSD-VM04': ['assigned_to']   // example: keep this gap so "missing assigned to" stays above 0
};

// CPU layout per CI. cpu_count = processors, cpu_core_count = cores per processor, cpu_core_thread = threads per core.
// Existing values are kept; only empty fields get a value. Unlisted classes use CPU_DEFAULT.
var CPU_DEFAULT = { cpu_count: 1, cpu_core_count: 8, cpu_core_thread: 2 };
var CPU_BY_CLASS = {
  cmdb_ci_server: { cpu_count: 2, cpu_core_count: 16, cpu_core_thread: 2 },
  cmdb_ci_win_server: { cpu_count: 2, cpu_core_count: 12, cpu_core_thread: 2 }
};

var counts = { updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMADVATTR ' + m); }
function empty(g, f) { return !g.getValue(f); }

function findAssignee() {
  var u = new GlideRecord('sys_user');
  u.addQuery('name', ASSIGNEE_NAME); u.addQuery('active', true); u.setLimit(1); u.query();
  return u.next() ? u.getUniqueValue() : null;
}

function hostIds() {
  var ga = new GlideAggregate('cmdb_sam_sw_install');
  ga.addQuery('installed_on', '!=', ''); ga.groupBy('installed_on'); ga.query();
  var ids = []; while (ga.next()) ids.push(ga.getValue('installed_on'));
  return ids;
}

function blank(name, field) { return (LEAVE_BLANK[name] || []).indexOf(field) >= 0; }

function fillHost(id, assignee) {
  var g = new GlideRecord('cmdb_ci_computer');
  if (!g.get(id)) { counts.skipped++; log('SKIP ' + id + ': host is not a cmdb_ci_computer (no cpu fields)'); return; }
  var name = g.getValue('name'), cls = g.getValue('sys_class_name');
  if ((g.getValue('comments') || '').indexOf(SOURCE_PREFIX) !== 0) { counts.skipped++; log('SKIP ' + name + ': not demo data (no source tag)'); return; }
  var cpu = CPU_BY_CLASS[cls] || CPU_DEFAULT, set = {};
  if (empty(g, 'environment') && !blank(name, 'environment')) set.environment = ENVIRONMENT;
  if (empty(g, 'assigned_to') && !blank(name, 'assigned_to')) set.assigned_to = assignee;
  ['cpu_count', 'cpu_core_count', 'cpu_core_thread'].forEach(function (f) { if (empty(g, f) && !blank(name, f)) set[f] = cpu[f]; });
  var keys = Object.keys(set);
  if (!keys.length) { counts.skipped++; log('SKIP ' + name + ' [' + cls + ']: nothing empty to fill'); return; }
  log((DRY_RUN ? 'WOULD SET ' : 'SET ') + name + ' [' + cls + '] ' + keys.map(function (k) { return k + '=' + (k === 'assigned_to' ? ASSIGNEE_NAME : set[k]); }).join(', '));
  if (DRY_RUN) { counts.updated++; return; }
  try { keys.forEach(function (k) { g.setValue(k, set[k]); }); g.update(); counts.updated++; }
  catch (e) { counts.failed++; log('FAIL ' + name + ': ' + e); }
}

// Read-only: installs whose host still has the field empty, minus the gaps staged on purpose in LEAVE_BLANK.
function countInstalls(q) {
  var ga = new GlideAggregate('cmdb_sam_sw_install'); ga.addEncodedQuery(q); ga.addAggregate('COUNT'); ga.query();
  return ga.next() ? parseInt(ga.getAggregate('COUNT'), 10) : 0;
}
function verify() {
  var checks = {
    'missing environment': 'installed_on.environmentISEMPTY',
    'missing assigned to': 'installed_on.assigned_toISEMPTY',
    // cpu fields live on cmdb_ci_computer, so the dot-walk from installed_on (cmdb_ci) needs the ref_cmdb_ci_computer cast, as the advisor does.
    // Without the cast the clause matches every install (verified 2026-11-02: count stayed at all installs after 19 CIs were filled).
    'missing cpu attributes (any of 3)': 'installed_on.ref_cmdb_ci_computer.cpu_countISEMPTY^ORinstalled_on.ref_cmdb_ci_computer.cpu_core_countISEMPTY^ORinstalled_on.ref_cmdb_ci_computer.cpu_core_threadISEMPTY'
  };
  var staged = Object.keys(LEAVE_BLANK).length;
  for (var label in checks) log('VERIFY installs ' + label + ' = ' + countInstalls(checks[label]) + ' (CIs staged blank on purpose: ' + staged + ')');
  log('VERIFY note: tiles show these numbers only after the SAM daily data collection job runs; non-computer hosts (VMware VMs) have no cpu fields and stay counted');
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var assignee = findAssignee();
  if (!assignee) { log('FAIL no active user named "' + ASSIGNEE_NAME + '"; stopping'); return; }
  hostIds().forEach(function (id) { fillHost(id, assignee); });
  log('summary: updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
  verify();
})();
