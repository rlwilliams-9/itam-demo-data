// 124-base-os-by-make (server side): gives computer and server CIs an operating system that fits their make and class.
// This is the OS phase of script 50 as its own script, for base data and with no deletes, no rehosting and no install changes.
//   1. Fill: a CI (cmdb_ci_computer or child, not retired) with an empty os gets one by class and make, rules in
//      reference/tables/CMDB_Base_Data_Realism.md section 3. os_version is set only when it is empty too.
//   2. Correct: an Apple CI showing a Windows OS is changed to a Mac OS only when it is a real Mac: the model name is a Mac model
//      (Mac, iMac, MacBook, Mac mini, Mac Pro, Mac Studio) and nothing says it is a VM (virtual = true, a VMware serial, a hypervisor
//      make or model, a cloud host name). Otherwise the manufacturer is the likely error (on rlwap2, Surface, Latitude and ThinkServer
//      cloud VMs carry manufacturer Apple): those rows are REPORTED with model, model maker and serial, and nothing is written.
//      Fixing a wrong manufacturer belongs to the data owner or to a reconciliation of the discovery source, not to this script.
//   3. A target value that is not an active choice of the os field on this instance is not written (the form would show it blank);
//      the row is reported. With ADD_CHOICES = true the script first adds the choices it needs, and only those: a new Brazil instance
//      has no Windows 11 Enterprise, no macOS after 10 and no Windows Server after 2008. A choice someone made inactive is never
//      added again or switched on; its rows are reported.
// Fields written: os, os_version. With ADD_CHOICES also inserts in sys_choice (cmdb_ci_computer.os), which the platform records in the
// current update set like a choice added from the form. Nothing else: no deletes, no computed fields (install_status, state and
// similar), no platform-made tables. Plain user-editable CI fields, as Discovery or an admin would set them. The OS install records
// (cmdb_sam_sw_install) are not touched: a CI's os field and its OS install are separate.
// Choices are deterministic (a hash of the sys_id picks the release within a family), so a re-run plans the same values and,
// after a live run, finds nothing to do.
//
// Runs as: an admin on System Definition > Scripts - Background (global scope), or system through the MCP SN-Execute-Background-Script
// tool. GlideRecord and gs.info only; business rules run as for any CI update. ES5 only.
// Output: syslog, message STARTSWITH BDOS (also printed on the Scripts - Background page). Live runs log one SET line per CI with
// sys_id, old and new value and the build stamp (audit trail for base rows: reference/instance-notes/source_tag_convention.md).
// Bulk update on base data: set DRY_RUN to false only after the user has confirmed this run.
var DRY_RUN = true;
var SCOPE = 'base';
var ADD_CHOICES = false;
var DETAIL_LIMIT = 40;
var BUILD_VERSION = 'base-2026.12.30.1';
var TAG = 'source:itam-demo-data';

var WIN_SERVER = [['Windows Server 2019', '10.0.17763'], ['Windows Server 2022', '10.0.20348'], ['Windows Server 2025', '10.0.26100']];
var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
var plan = {}, detail = 0, choices = null, blocked = {}, planned = {}, serverClasses = null;
function log(m) { gs.info('BDOS ' + m); }
function hash(s) { s = String(s); var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 1000003; return x; }
function isDemo(g) { return (g.getValue('comments') || '').indexOf(TAG) === 0; }
function inScope(g) { return SCOPE === 'all' || (SCOPE === 'demo' ? isDemo(g) : !isDemo(g)); }
function isMacModel(model) { return /\b(i?mac|macbook|mac ?mini|mac ?pro|mac ?studio)\b/i.test(model || ''); }

function isServerClass(cls) {
  if (!serverClasses) { serverClasses = {}; var t = new TableUtils('cmdb_ci_server').getAllExtensions(); for (var i = 0; i < t.size(); i++) serverClasses[String(t.get(i))] = true; }
  return !!serverClasses[cls];
}
// blocked: the reason a value that is not an active choice cannot be added either (made inactive by someone, or the insert failed).
function isChoice(os) {
  if (!choices) {
    choices = {};
    var c = new GlideRecord('sys_choice'); c.addQuery('name', 'cmdb_ci_computer'); c.addQuery('element', 'os'); c.query();
    while (c.next()) { var off = c.getValue('inactive'); if (off === '1' || off === 'true') blocked[c.getValue('value')] = 'was made inactive on this instance'; else choices[c.getValue('value')] = true; }
  }
  return !!choices[os];
}
function canUse(os) { return isChoice(os) || (ADD_CHOICES && !blocked[os]); }
function ensureChoice(os) {
  if (isChoice(os) || planned[os]) return true;
  if (!canUse(os)) return false;
  if (DRY_RUN) { planned[os] = true; counts.created++; log('WOULD ADD "' + os + '" to the operating system list'); return true; }
  var n = new GlideRecord('sys_choice'); n.initialize();
  n.setValue('name', 'cmdb_ci_computer'); n.setValue('element', 'os'); n.setValue('value', os); n.setValue('label', os);
  n.setValue('language', 'en'); n.setValue('inactive', false);
  var id = n.insert();
  if (!id) { blocked[os] = 'could not be added'; counts.failed++; log('FAIL could not add "' + os + '" to the operating system list'); return false; }
  choices[os] = true; counts.created++; log('ADDED ' + BUILD_VERSION + ' "' + os + '" to the operating system list, sys_choice ' + id);
  return true;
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

// Returns [os, os_version, rule] or [null, null, reason] when no rule applies.
function target(g) {
  var cls = g.getValue('sys_class_name'), make = g.manufacturer.getDisplayValue() || '', model = g.model_id.getDisplayValue() || '', n = hash(g.getUniqueValue()) % 10;
  if (cls === 'cmdb_ci_esx_server') return ['ESX', '8.0.3', 'ESX host'];
  if (cls === 'cmdb_ci_aix_server') return ['AIX', '7.3', 'AIX server'];
  if (cls === 'cmdb_ci_solaris_server') return ['Solaris', '11.4', 'Solaris server'];
  if (cls === 'cmdb_ci_linux_server') return ['Linux Red Hat', '9.4', 'Linux server'];
  if (cls === 'cmdb_ci_win_server' || cls === 'cmdb_ci_server') { var w = WIN_SERVER[n < 3 ? 0 : (n < 8 ? 1 : 2)]; return [w[0], w[1], cls === 'cmdb_ci_server' ? 'generic server (Windows by default)' : 'Windows server']; }
  if (isServerClass(cls)) return [null, null, 'no OS rule for server class ' + cls];
  if (cls !== 'cmdb_ci_computer') return [null, null, 'no OS rule for class ' + cls];
  if (/apple/i.test(make)) {
    if (!isMacModel(model) || virtualLike(g)) return [null, null, 'manufacturer Apple but ' + (virtualLike(g) || 'model is not a Mac') + ' (wrong manufacturer?)'];
    if (/\bM[1-5]\b/.test(model)) return n >= 7 ? ['macOS Tahoe 26', '26.7', 'Apple silicon Mac'] : ['macOS Golden Gate 27', '27.0', 'Apple silicon Mac'];
    return ['Mac OS 10 (OS/X)', '10.15.7', 'Intel Mac'];
  }
  if (isMacModel(model)) return [null, null, 'Mac model but manufacturer ' + (make || 'empty') + ' (wrong manufacturer?)'];
  return ['Windows 11 Enterprise', n >= 7 ? '10.0.26100' : '10.0.26200', (make || 'unknown make') + ' PC'];
}

function report(g, why) {
  counts.reported++;
  log('REPORT ' + (g.getValue('name') || '') + ' [' + g.getValue('sys_class_name') + '] ' + g.getUniqueValue() + ' os "' + (g.getValue('os') || '') + '" make "' + (g.manufacturer.getDisplayValue() || '') +
    '" model "' + (g.model_id.getDisplayValue() || '') + '" model maker "' + (g.model_id.manufacturer.getDisplayValue() || '') + '" serial "' + (g.getValue('serial_number') || '') + '" source "' + (g.getValue('discovery_source') || '') + '": ' + why);
}

function noChoice(os) { return '"' + os + '" is not in the operating system list' + (blocked[os] ? ' and ' + blocked[os] : ' of this instance (set ADD_CHOICES, or run script 53 first)'); }

function apply(g, kind) {
  var t = target(g), cur = g.getValue('os') || '', curVer = g.getValue('os_version') || '';
  if (!t[0]) { report(g, t[2]); return; }
  if (!canUse(t[0])) { report(g, noChoice(t[0])); return; }
  var newVer = (kind === 'correct' || !curVer) ? t[1] : curVer;
  if (cur === t[0] && curVer === newVer) { counts.skipped++; return; }
  var key = kind + ' ' + t[2] + ' -> ' + t[0];
  if (!ensureChoice(t[0])) { report(g, noChoice(t[0])); return; }
  plan[key] = (plan[key] || 0) + 1;
  var line = (g.getValue('name') || '') + ' [' + g.getValue('sys_class_name') + '] ' + g.getUniqueValue() + ' ' + (cur || '-') + ' ' + curVer + ' -> ' + t[0] + ' ' + newVer + ' [' + kind + ': ' + t[2] + ']';
  if (DRY_RUN) { counts.updated++; if (detail++ < DETAIL_LIMIT) log('WOULD SET ' + line); return; }
  try {
    g.setValue('os', t[0]); g.setValue('os_version', newVer);
    if (g.update()) { counts.updated++; log('SET ' + BUILD_VERSION + ' ' + line); } else { counts.failed++; log('FAIL ' + g.getUniqueValue() + ': update returned no sys_id'); }
  } catch (e) { counts.failed++; log('FAIL ' + g.getUniqueValue() + ': ' + e); }
}

function each(q, fn) { var g = new GlideRecord('cmdb_ci_computer'); g.addEncodedQuery(q); g.orderBy('name'); g.orderBy('sys_id'); g.query(); while (g.next()) { if (inScope(g)) fn(g); } }
var Q_BLANK = 'osISEMPTY^install_status!=7';
var Q_APPLE_WIN = 'manufacturer.nameLIKEApple^osLIKEWindows';

function verify() {
  var r = { blank: 0, blankNoRule: 0, macWin: 0, wrongMake: 0 };
  each(Q_BLANK, function (g) { if (target(g)[0] && canUse(target(g)[0])) r.blank++; else r.blankNoRule++; });
  each(Q_APPLE_WIN, function (g) { if (target(g)[0]) r.macWin++; else r.wrongMake++; });
  return r;
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' SCOPE=' + SCOPE + ' ADD_CHOICES=' + ADD_CHOICES + ' user=' + gs.getUserName());
  if (['base', 'demo', 'all'].indexOf(SCOPE) < 0) { counts.failed++; log('FAIL SCOPE must be base, demo or all'); log('summary: created 0 / updated 0 / skipped 0 / reported 0 / failed ' + counts.failed); return; }
  var b = verify();
  log('plan: in scope, blank OS with a rule ' + b.blank + ', blank OS without a rule or choice ' + b.blankNoRule + ', real Macs showing Windows ' + b.macWin + ', Apple-make rows showing Windows that are not Macs ' + b.wrongMake);
  each(Q_BLANK, function (g) { apply(g, 'fill'); });
  each(Q_APPLE_WIN, function (g) { apply(g, 'correct'); });
  var parts = []; for (var k in plan) parts.push(k + ': ' + plan[k]);
  log('changes by rule: ' + (parts.join('; ') || 'none'));
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + (DRY_RUN ? ' / would update ' : ' / updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  var a = verify();
  log('verify: in scope, blank OS with a rule ' + a.blank + ', real Macs showing Windows ' + a.macWin + ' (reported, not changed: blank without a rule ' + a.blankNoRule + ', wrong-manufacturer rows ' + a.wrongMake + ')' +
    (DRY_RUN ? ' (dry run, expected unchanged)' : (a.blank === 0 && a.macWin === 0 ? ' PASS' : ' FAIL')));
})();
