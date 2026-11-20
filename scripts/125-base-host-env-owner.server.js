// 125-base-host-env-owner (server side): fills environment and assigned_to on CIs that host software installs, so the CMDB
// success advisor tiles "missing environment" and "missing assigned to" (which count INSTALLS on such hosts) reach zero on base data.
// Hosts: every CI that is installed_on of a cmdb_sam_sw_install (any class: computers, servers, VMware VM instances).
// Fill-only: a field that already has a value is never changed. Rules (reference/tables/CMDB_Base_Data_Realism.md section 4):
//   environment  name hint first: "dev" (not "device") -> Development; test, tst, qa, uat, stg, stage, staging -> Test;
//                otherwise Production. The value must be an active choice of cmdb_ci.environment, or the row fails.
//   assigned_to  first active user found in this order:
//                1. the user on the CI's linked asset (asset.assigned_to), so the CI and asset agree;
//                2. the CI's owned_by;
//                3. servers and virtual-like CIs: SERVER_OWNER (resolved by name), else the first active user with a department;
//                4. end-user computers: the next active user with a department who is not the assigned_to of any computer yet,
//                   by name then sys_id, one device each, hosts taken by name then sys_id (allocation-targets.mjs rule 3,
//                   "active users with a department, by name", with one device per user). With no free user left the CI is skipped.
//                The picks are deterministic for a given instance state; after a live run the fields are filled, so a re-run changes nothing.
// Fields written: environment, assigned_to. Nothing else: no deletes, no inserts, no computed fields (install_status, state and
// similar), no platform-made tables, no install rows. Plain user-editable CI fields, as an admin or a CMDB data-management rule sets them.
// Platform side effect (not written here): the asset-CI synchroniser may copy assigned_to to the linked asset (UNVERIFIED on rlwap4).
//
// Runs as: an admin on System Definition > Scripts - Background (global scope), or system through the MCP SN-Execute-Background-Script
// tool. GlideRecord and gs.info only; business rules run as for any CI update. ES5 only.
// Output: syslog, message STARTSWITH BDHOST (also printed on the Scripts - Background page). Live runs log one SET line per CI with its
// sys_id and the build stamp (audit trail for base rows: reference/instance-notes/source_tag_convention.md).
// Bulk update on base data: set DRY_RUN to false only after the user has confirmed this run.
var DRY_RUN = true;
var SCOPE = 'base';
var DETAIL_LIMIT = 40;
var SERVER_OWNER = 'Beth Anglin';
var BUILD_VERSION = 'base-2026.11.17.1';
var TAG = 'source:itam-demo-data';

var counts = { updated: 0, skipped: 0, reported: 0, failed: 0 };
var plan = {}, detail = 0, serverClasses = null, envChoices = null;
function log(m) { gs.info('BDHOST ' + m); }
function isDemo(g) { return (g.getValue('comments') || '').indexOf(TAG) === 0; }
function inScope(g) { return SCOPE === 'all' || (SCOPE === 'demo' ? isDemo(g) : !isDemo(g)); }
function bump(k) { plan[k] = (plan[k] || 0) + 1; }

function isServerClass(cls) {
  if (!serverClasses) { serverClasses = {}; var t = new TableUtils('cmdb_ci_server').getAllExtensions(); for (var i = 0; i < t.size(); i++) serverClasses[String(t.get(i))] = true; }
  return !!serverClasses[cls];
}
function virtualLike(g) {
  var serial = g.getValue('serial_number') || '', make = g.manufacturer.getDisplayValue() || '', model = g.model_id.getDisplayValue() || '', name = g.getValue('name') || '';
  if (g.isValidField('virtual') && (g.getValue('virtual') === '1' || g.getValue('virtual') === 'true')) return true;
  if (/vm_instance|vmware_instance/.test(g.getValue('sys_class_name'))) return true;
  return /vmware/i.test(serial) || /vmware|xen|kvm|qemu|parallels|innotek|virtualbox/i.test(make) || /vmware|virtual|kvm|hvm|hyper-v/i.test(model) || /\.compute\.|compute\.internal|cloudapp/i.test(name);
}
function envFor(name) {
  var n = name || '';
  if (/dev(?!ice)/i.test(n)) return 'Development';
  if (/test|tst|\bqa|qa\d|uat|stg|stage|staging/i.test(n)) return 'Test';
  return 'Production';
}
function envOk(v) {
  if (!envChoices) { envChoices = {}; var c = new GlideRecord('sys_choice'); c.addQuery('name', 'cmdb_ci'); c.addQuery('element', 'environment'); c.addQuery('inactive', false); c.query(); while (c.next()) envChoices[c.getValue('value')] = true; }
  return !!envChoices[v];
}
function activeUser(id) { if (!id) return null; var u = new GlideRecord('sys_user'); return (u.get(id) && (u.getValue('active') === '1' || u.getValue('active') === 'true')) ? { id: id, name: u.getValue('name') } : null; }

var serverOwner, freeUsers = null, freeIdx = 0;
function resolveServerOwner() {
  var u = new GlideRecord('sys_user'); u.addQuery('name', SERVER_OWNER); u.addQuery('active', true); u.orderBy('sys_id'); u.setLimit(1); u.query();
  if (u.next()) return { id: u.getUniqueValue(), name: u.getValue('name'), why: 'SERVER_OWNER' };
  var f = new GlideRecord('sys_user'); f.addQuery('active', true); f.addNotNullQuery('department'); f.orderBy('name'); f.orderBy('sys_id'); f.setLimit(1); f.query();
  if (f.next()) { log('REPORT no active user named "' + SERVER_OWNER + '"; servers get the first active user with a department: ' + f.getValue('name')); return { id: f.getUniqueValue(), name: f.getValue('name'), why: 'first active user with a department' }; }
  return null;
}
function nextFreeUser() {
  if (!freeUsers) {
    var taken = {}, ga = new GlideAggregate('cmdb_ci_computer'); ga.addNotNullQuery('assigned_to'); ga.groupBy('assigned_to'); ga.query();
    while (ga.next()) taken[ga.getValue('assigned_to')] = true;
    freeUsers = []; var u = new GlideRecord('sys_user'); u.addQuery('active', true); u.addNotNullQuery('department'); u.orderBy('name'); u.orderBy('sys_id'); u.query();
    while (u.next()) if (!taken[u.getUniqueValue()]) freeUsers.push({ id: u.getUniqueValue(), name: u.getValue('name'), why: 'next free user with a department' });
    log('pool: ' + freeUsers.length + ' active users with a department and no computer');
  }
  return freeIdx < freeUsers.length ? freeUsers[freeIdx++] : null;
}

function pickUser(g) {
  var a = g.isValidField('asset') ? activeUser(g.getValue('asset') ? String(g.asset.assigned_to) : '') : null;
  if (a) { a.why = 'linked asset assignee'; return a; }
  var o = activeUser(g.getValue('owned_by'));
  if (o) { o.why = 'CI owned_by'; return o; }
  var cls = g.getValue('sys_class_name');
  if (isServerClass(cls) || virtualLike(g) || cls !== 'cmdb_ci_computer') return serverOwner;
  return nextFreeUser();
}

function fill(g) {
  var name = g.getValue('name') || '', set = {}, desc = [];
  if (!g.getValue('environment')) {
    var e = envFor(name);
    if (!envOk(e)) { counts.failed++; log('FAIL ' + name + ' ' + g.getUniqueValue() + ': environment "' + e + '" is not a choice on this instance'); return; }
    set.environment = e; desc.push('environment=' + e); bump('environment ' + e);
  }
  if (!g.getValue('assigned_to')) {
    var u = pickUser(g);
    if (u) { set.assigned_to = u.id; desc.push('assigned_to=' + u.name + ' (' + u.why + ')'); bump('assigned_to by ' + u.why); }
    else { counts.reported++; log('REPORT ' + name + ' ' + g.getUniqueValue() + ': no user left to assign (assigned_to stays empty)'); }
  }
  if (!desc.length) { counts.skipped++; return; }
  var line = name + ' [' + g.getValue('sys_class_name') + '] ' + g.getUniqueValue() + ' ' + desc.join(', ');
  if (DRY_RUN) { counts.updated++; if (detail++ < DETAIL_LIMIT) log('WOULD SET ' + line); return; }
  try {
    for (var k in set) g.setValue(k, set[k]);
    if (g.update()) { counts.updated++; log('SET ' + BUILD_VERSION + ' ' + line); } else { counts.failed++; log('FAIL ' + g.getUniqueValue() + ': update returned no sys_id'); }
  } catch (ex) { counts.failed++; log('FAIL ' + g.getUniqueValue() + ': ' + ex); }
}

function hosts() {
  var ga = new GlideAggregate('cmdb_sam_sw_install'); ga.addNotNullQuery('installed_on'); ga.groupBy('installed_on'); ga.query();
  var ids = []; while (ga.next()) ids.push(ga.getValue('installed_on')); return ids;
}
// Read-only: installs whose host is in scope and still lacks the field (what the advisor tiles count, before its daily job).
function gapInstalls() {
  var r = { environment: 0, assigned_to: 0 }, ga = new GlideAggregate('cmdb_sam_sw_install');
  ga.addNotNullQuery('installed_on'); ga.addEncodedQuery('installed_on.environmentISEMPTY^ORinstalled_on.assigned_toISEMPTY'); ga.groupBy('installed_on'); ga.addAggregate('COUNT'); ga.query();
  while (ga.next()) {
    var c = new GlideRecord('cmdb_ci'); if (!c.get(ga.getValue('installed_on')) || !inScope(c)) continue;
    var n = parseInt(ga.getAggregate('COUNT'), 10);
    if (!c.getValue('environment')) r.environment += n; if (!c.getValue('assigned_to')) r.assigned_to += n;
  }
  return r;
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' SCOPE=' + SCOPE + ' user=' + gs.getUserName());
  if (['base', 'demo', 'all'].indexOf(SCOPE) < 0) { counts.failed++; log('FAIL SCOPE must be base, demo or all'); log('summary: updated 0 / skipped 0 / reported 0 / failed ' + counts.failed); return; }
  serverOwner = resolveServerOwner();
  var b = gapInstalls();
  log('plan: installs on in-scope hosts missing environment ' + b.environment + ', missing assigned_to ' + b.assigned_to);
  var rows = [];
  hosts().forEach(function (id) { var c = new GlideRecord('cmdb_ci'); if (c.get(id)) rows.push({ id: id, name: c.getValue('name') || '', cls: c.getValue('sys_class_name') }); });
  rows.sort(function (x, y) { return x.name < y.name ? -1 : x.name > y.name ? 1 : (x.id < y.id ? -1 : 1); });
  rows.forEach(function (r) {
    var g = new GlideRecord(r.cls); if (!g.get(r.id)) { g = new GlideRecord('cmdb_ci'); g.get(r.id); }
    if (!inScope(g)) return;
    if (g.getValue('environment') && g.getValue('assigned_to')) { counts.skipped++; return; }
    fill(g);
  });
  var parts = []; for (var k in plan) parts.push(k + ': ' + plan[k]);
  log('changes by rule: ' + (parts.join('; ') || 'none'));
  log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  var a = gapInstalls();
  log('verify: installs on in-scope hosts missing environment ' + a.environment + ', missing assigned_to ' + a.assigned_to +
    (DRY_RUN ? ' (dry run, expected unchanged; advisor tiles change only after its daily job)' : (a.environment === 0 && a.assigned_to === 0 ? ' PASS' : ' FAIL (see REPORT and FAIL lines)')));
})();
