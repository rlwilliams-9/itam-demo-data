// 123-base-cpu-ram (server side): fills empty CPU and RAM fields on server CIs and on computers that host software installs,
// with values chosen deterministically from the profiles in reference/tables/CMDB_Base_Data_Realism.md (section 2).
// Why: SAM per-core calculators read cpu_count / cpu_core_count / cpu_core_thread with no default (empty = NaN), the Oracle and
// IBM core-factor lookup needs cpu_name, and the CMDB success advisor counts installs on hosts without CPU data. Base data
// (rows without the source:itam-demo-data tag) often has none of this, so a demo on such an instance shows gaps everywhere.
//
// Targets: every cmdb_ci_server (and child class) CI that is not retired (install_status 7) or hosts an install, plus every
// cmdb_ci_computer CI that hosts a cmdb_sam_sw_install. SCOPE picks base rows (no tag), demo rows (tag) or all.
// Fields written (fill-only, each field on its own; a value already there is never changed; 0 or a negative number counts as empty):
//   cpu_count, cpu_core_count, cpu_core_thread, cpu_name, cpu_manufacturer (core_company reference, resolved by name), cpu_speed (MHz), ram (MB).
// Not written: processor_name (the platform's before rule "Populate Processor Name" sets it from cpu_name), cpu_type, virtual,
// os, class, install_status, state, discovery_source, sys_updated_on, the source tag or any other field. No deletes, no inserts,
// no platform-made tables. Plain user-editable CI fields only, as Discovery or an admin would set them.
// Profile choice (doc section 2): class first, then an existing cpu_manufacturer (so a filled cpu_name never contradicts it), then make (ESX, AIX, Solaris, Dell, HP, Lenovo, Apple silicon, Intel Mac, modern or
// legacy PC), virtual-like CIs (virtual = true, VMware serial, hypervisor make or model, cloud host name) get a VM profile sized
// by a hash of the sys_id, so the same CI always gets the same values. CIs that are not a server and not a plain computer
// (storage switches and other computer children) are reported, not filled.
//
// Runs as: an admin on System Definition > Scripts - Background (global scope), or system through the MCP SN-Execute-Background-Script
// tool. Only GlideRecord (no ACL checks either way) and gs.info are used; business rules run as for any CI update. ES5 only.
// Output: syslog, message STARTSWITH BDCPU (also printed on the Scripts - Background page). Live runs log one SET line per CI
// with its sys_id and the build stamp, which is the audit trail for base rows (reference/instance-notes/source_tag_convention.md).
// Bulk update on base data: set DRY_RUN to false only after the user has confirmed this run. Re-running changes nothing.
var DRY_RUN = true;
var SCOPE = 'base';
var DETAIL_LIMIT = 40;
var BUILD_VERSION = 'base-2026.11.17.1';
var TAG = 'source:itam-demo-data';

// Profiles: [cpu_count, cpu_core_count, cpu_core_thread, cpu_name, manufacturer key, cpu_speed MHz, ram MB]
var PROFILES = {
  'srv-dell': [2, 24, 2, 'Intel(R) Xeon(R) Gold 6442Y', 'intel', 2600, 524288],
  'srv-hpe': [2, 32, 2, 'Intel(R) Xeon(R) Gold 6430', 'intel', 2100, 262144],
  'srv-lenovo': [1, 32, 2, 'AMD EPYC 9354P', 'amd', 3250, 262144],
  'srv-esx': [2, 16, 2, 'Intel(R) Xeon(R) Gold 6426Y', 'intel', 2500, 262144],
  'srv-aix': [1, 12, 8, 'IBM POWER10', 'ibm', 3900, 262144],
  'srv-solaris': [1, 32, 8, 'SPARC M8', 'oracle', 5000, 524288],
  'vm': [1, 4, 1, 'Intel(R) Xeon(R) Gold 6430', 'intel', 2100, 16384], // cores and RAM replaced by the VM size below
  'mac-silicon': [1, 8, 1, 'Apple M2', 'apple', 3490, 16384], // chip, cores and speed replaced from the model name below
  'mac-intel': [1, 4, 2, 'Intel(R) Core(TM) i7-4870HQ', 'intel', 2500, 16384],
  'mac-intel-air': [1, 2, 2, 'Intel(R) Core(TM) i5-5350U', 'intel', 1800, 8192],
  'pc-modern': [1, 12, 1, 'Intel(R) Core(TM) Ultra 7 265U', 'intel', 2100, 32768],
  'pc-legacy': [1, 4, 2, 'Intel(R) Core(TM) i7-8650U', 'intel', 1900, 16384]
};
var VM_CORES = [2, 4, 8, 16]; // hash(sys_id) % 4; RAM = cores x 4096 MB
var APPLE_CHIPS = { '1': [8, 3200], '2': [8, 3490], '3': [8, 4050], '4': [10, 4400], '5': [10, 4600] };
var COMPANY_NAMES = { intel: ['Intel', 'Intel Corporation'], amd: ['AMD', 'Advanced Micro Devices'], ibm: ['IBM'], oracle: ['Oracle'], apple: ['Apple', 'Apple Inc.'] };
var FIELDS = ['cpu_count', 'cpu_core_count', 'cpu_core_thread', 'cpu_name', 'cpu_manufacturer', 'cpu_speed', 'ram'];

var counts = { updated: 0, skipped: 0, reported: 0, failed: 0 };
var byProfile = {}, detail = 0, companies = {};
function log(m) { gs.info('BDCPU ' + m); }
function hash(s) { s = String(s); var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 1000003; return x; }
function isDemo(g) { return (g.getValue('comments') || '').indexOf(TAG) === 0; }
function inScope(g) { return SCOPE === 'all' || (SCOPE === 'demo' ? isDemo(g) : !isDemo(g)); }
function emptyField(g, f) { var v = g.getValue(f); if (!v) return true; if (f === 'cpu_name' || f === 'cpu_manufacturer') return false; return parseFloat(v) <= 0; }

function company(key) {
  if (companies.hasOwnProperty(key)) return companies[key];
  var names = COMPANY_NAMES[key] || [], id = '';
  for (var i = 0; i < names.length && !id; i++) {
    var c = new GlideRecord('core_company'); c.addQuery('name', names[i]); c.orderBy('sys_id'); c.setLimit(1); c.query();
    if (c.next()) id = c.getUniqueValue();
  }
  if (!id) log('REPORT no core_company named ' + names.join(' or ') + ': cpu_manufacturer stays empty for profiles that need it');
  companies[key] = id; return id;
}

function virtualLike(g) {
  var serial = g.getValue('serial_number') || '', make = g.manufacturer.getDisplayValue() || '', model = g.model_id.getDisplayValue() || '', name = g.getValue('name') || '';
  if (g.getValue('virtual') === '1' || g.getValue('virtual') === 'true') return 'virtual=true';
  if (/vmware/i.test(serial)) return 'VMware serial';
  if (/vmware|xen|kvm|qemu|parallels|innotek|virtualbox/i.test(make)) return 'hypervisor make';
  if (/vmware|virtual|kvm|hvm|hyper-v/i.test(model)) return 'virtual model';
  if (/\.compute\.|compute\.internal|cloudapp/i.test(name)) return 'cloud host name';
  return '';
}

function pickProfile(g, isServer) {
  var cls = g.getValue('sys_class_name'), make = g.manufacturer.getDisplayValue() || '', model = g.model_id.getDisplayValue() || '', os = g.getValue('os') || '';
  var p, key, vm = virtualLike(g), cpuMake = g.cpu_manufacturer.getDisplayValue() || '';
  if (cls === 'cmdb_ci_esx_server') key = 'srv-esx';
  else if (cls === 'cmdb_ci_aix_server') key = 'srv-aix';
  else if (cls === 'cmdb_ci_solaris_server') key = 'srv-solaris';
  else if (vm) key = 'vm';
  else if (isServer) {
    // an existing CPU maker wins, so the filled cpu_name never contradicts it
    if (/amd|advanced micro/i.test(cpuMake)) key = 'srv-lenovo';
    else if (/ibm/i.test(cpuMake)) key = 'srv-aix';
    else if (/sun|oracle/i.test(cpuMake)) key = 'srv-solaris';
    else if (/intel/i.test(cpuMake)) key = /hp|hewlett/i.test(make) ? 'srv-hpe' : 'srv-dell';
    else if (/dell/i.test(make)) key = 'srv-dell';
    else if (/hp|hewlett/i.test(make)) key = 'srv-hpe';
    else if (/lenovo/i.test(make)) key = 'srv-lenovo';
    else if (/windows/i.test(os) || cls === 'cmdb_ci_win_server') key = 'srv-dell';
    else key = hash(g.getUniqueValue()) % 2 ? 'srv-lenovo' : 'srv-hpe';
  } else if (/apple/i.test(make) && /mac|imac/i.test(model)) {
    key = /\bM[1-5]\b/.test(model) ? 'mac-silicon' : (/air/i.test(model) ? 'mac-intel-air' : 'mac-intel');
  } else key = /pro 1[3-6]|pro max|ultra|copilot|gen 1[0-9]|\bG1[0-9]i?\b/i.test(model) ? 'pc-modern' : 'pc-legacy';
  p = PROFILES[key].slice(0);
  if (key === 'vm') { var c = VM_CORES[hash(g.getUniqueValue()) % VM_CORES.length]; p[1] = c; p[6] = c * 4096; if (/amd|advanced micro/i.test(cpuMake)) { p[3] = 'AMD EPYC 9354P'; p[4] = 'amd'; p[5] = 3250; } }
  if (key === 'mac-silicon') { var m = /\bM([1-5])\b/.exec(model)[1], chip = APPLE_CHIPS[m]; p[3] = 'Apple M' + m; p[1] = chip[0]; p[5] = chip[1]; }
  return { key: key, why: vm ? 'virtual-like: ' + vm : (make || 'no make') + ' / ' + (model || 'no model'), values: p };
}

function fill(g, isServer) {
  var name = g.getValue('name') || g.getUniqueValue(), cls = g.getValue('sys_class_name');
  var prof = pickProfile(g, isServer), v = prof.values;
  var want = { cpu_count: v[0], cpu_core_count: v[1], cpu_core_thread: v[2], cpu_name: v[3], cpu_manufacturer: company(v[4]), cpu_speed: v[5], ram: v[6] };
  var set = {}, keys = [];
  FIELDS.forEach(function (f) { if (emptyField(g, f) && want[f] !== '' && want[f] !== null) { set[f] = want[f]; keys.push(f); } });
  if (!keys.length) { counts.skipped++; return; }
  byProfile[prof.key] = (byProfile[prof.key] || 0) + 1;
  var desc = keys.map(function (k) { return k + '=' + (k === 'cpu_manufacturer' ? v[4] : set[k]) + (g.getValue(k) ? ' (was ' + g.getValue(k) + ')' : ''); }).join(', ');
  if (DRY_RUN) { counts.updated++; if (detail++ < DETAIL_LIMIT) log('WOULD SET ' + name + ' [' + cls + '] ' + g.getUniqueValue() + ' profile ' + prof.key + ' (' + prof.why + '; cpu maker ' + (g.cpu_manufacturer.getDisplayValue() || '-') + '): ' + desc); return; }
  try {
    keys.forEach(function (k) { g.setValue(k, set[k]); });
    if (g.update()) { counts.updated++; log('SET ' + BUILD_VERSION + ' ' + name + ' [' + cls + '] ' + g.getUniqueValue() + ' profile ' + prof.key + ': ' + desc); }
    else { counts.failed++; log('FAIL ' + name + ' ' + g.getUniqueValue() + ': update returned no sys_id'); }
  } catch (e) { counts.failed++; log('FAIL ' + name + ' ' + g.getUniqueValue() + ': ' + e); }
}

var GAP = 'cpu_countISEMPTY^ORcpu_count<=0^ORcpu_core_countISEMPTY^ORcpu_core_count<=0^ORcpu_core_threadISEMPTY^ORcpu_core_thread<=0^ORcpu_nameISEMPTY^ORcpu_manufacturerISEMPTY^ORcpu_speedISEMPTY^ORcpu_speed<=0^ORramISEMPTY^ORram<=0';

function hostIds() {
  var ga = new GlideAggregate('cmdb_sam_sw_install'); ga.addNotNullQuery('installed_on'); ga.groupBy('installed_on'); ga.query();
  var ids = {}; while (ga.next()) ids[ga.getValue('installed_on')] = true; return ids;
}

// Read-only count of CIs in scope that still have a gap, split into servers and install hosts.
function gaps(hosts) {
  var r = { servers: 0, hosts: 0, unhandled: 0 };
  var s = new GlideRecord('cmdb_ci_server'); s.addEncodedQuery(GAP); s.query();
  while (s.next()) { if (!inScope(s)) continue; if (s.getValue('install_status') === '7' && !hosts[s.getUniqueValue()]) continue; r.servers++; }
  var c = new GlideRecord('cmdb_ci_computer'); c.addEncodedQuery(GAP); c.query();
  while (c.next()) { if (!hosts[c.getUniqueValue()] || !inScope(c)) continue; var cls = c.getValue('sys_class_name'); if (cls === 'cmdb_ci_computer') r.hosts++; else if (!isServerClass(c)) r.unhandled++; }
  return r;
}
var serverClasses = null;
function isServerClass(g) {
  if (!serverClasses) { serverClasses = {}; var t = new TableUtils('cmdb_ci_server').getAllExtensions(); for (var i = 0; i < t.size(); i++) serverClasses[String(t.get(i))] = true; }
  return !!serverClasses[g.getValue('sys_class_name')];
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' SCOPE=' + SCOPE + ' user=' + gs.getUserName());
  if (['base', 'demo', 'all'].indexOf(SCOPE) < 0) { counts.failed++; log('FAIL SCOPE must be base, demo or all'); log('summary: updated 0 / skipped 0 / reported 0 / failed ' + counts.failed); return; }
  var hosts = hostIds(), seen = {}, before = gaps(hosts);
  log('plan: CIs in scope with a CPU/RAM gap: servers ' + before.servers + ', install-host computers ' + before.hosts + ', other computer classes hosting installs ' + before.unhandled);
  var s = new GlideRecord('cmdb_ci_server'); s.addEncodedQuery(GAP); s.orderBy('name'); s.orderBy('sys_id'); s.query();
  while (s.next()) {
    seen[s.getUniqueValue()] = true;
    if (!inScope(s)) continue;
    if (s.getValue('install_status') === '7' && !hosts[s.getUniqueValue()]) { counts.skipped++; continue; }
    fill(s, true);
  }
  var c = new GlideRecord('cmdb_ci_computer'); c.addEncodedQuery(GAP); c.orderBy('name'); c.orderBy('sys_id'); c.query();
  while (c.next()) {
    var id = c.getUniqueValue();
    if (seen[id] || !hosts[id] || !inScope(c)) continue;
    if (c.getValue('sys_class_name') !== 'cmdb_ci_computer' && !isServerClass(c)) { counts.reported++; log('REPORT no profile for class ' + c.getValue('sys_class_name') + ': ' + c.getValue('name') + ' ' + id); continue; }
    fill(c, isServerClass(c));
  }
  var parts = []; for (var k in byProfile) parts.push(k + ' ' + byProfile[k]);
  log('profiles used: ' + (parts.join(', ') || 'none'));
  log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  var after = gaps(hosts);
  log('verify: CIs in scope still with a gap: servers ' + after.servers + ', install-host computers ' + after.hosts + ', other classes ' + after.unhandled +
    (DRY_RUN ? ' (dry run, expected unchanged)' : (after.servers === 0 && after.hosts === 0 ? ' PASS' : ' FAIL (a profile value could not be set; see REPORT and FAIL lines)')));
})();
