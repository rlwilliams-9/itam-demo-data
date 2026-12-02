// 114-sam-oracle-glas-weblogic-dedupe (server side): cleans up the duplicate stand-in WebLogic CI created by the live IRE run of script 113.
//   Context: the IRE matched nothing (the original CI had empty identifier attributes) and inserted a second CI with the attributes set,
//   plus a new Runs on relation. The user confirmed the delete on 2026-11-12. The records are named by sys_id, not by name search.
//   Steps (live only):
//     1) Delete the new Runs on relation (cmdb_rel_ci DUP_REL) and the duplicate CI DUP (only if no config file points to DUP).
//     2) Set server_name, weblogic_domain and domain_directory on the original stand-in CI ORIG (a GlideRecord update of our simulated record).
//   Not done here: the IRE retest (script 115). Not written: anything else.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMGLASWLSDEDUPE114.
// DRY_RUN defaults to true (reads only). Aborts if a record is not as expected.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-glas-weblogic-dedupe-2026.11.12.1';
var ORIG = 'a3756a4d3ba81750608ef0ae53e45a12';   // original stand-in CI, empty identifier attributes
var DUP = '289ac7c5aa2057507f4eb4ed408f55d5';    // duplicate created by the IRE run (script 113 live)
var DUP_REL = 'a09ac7c53b205750608ef0ae53e45ad8'; // Runs on relation created by the IRE run
var WLS_NAME = 'ITD-WLS-01 WebLogic';
var WLS_CLS = 'cmdb_ci_app_server_weblogic';
var ATTRS = { server_name: 'AdminServer', weblogic_domain: 'itd-wls-01', domain_directory: '/u01/app/oracle/config/domains/itd-wls-01' };

function log(m) { gs.info('SAMGLASWLSDEDUPE114 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var o = new GlideRecord(WLS_CLS); if (!o.get(ORIG)) { log('ABORT original CI not found'); return; }
  var d = new GlideRecord(WLS_CLS); if (!d.get(DUP)) { log('ABORT duplicate CI not found (already deleted?)'); return; }
  var r = new GlideRecord('cmdb_rel_ci'); var relFound = r.get(DUP_REL);
  log('original ' + ORIG + ' name="' + o.getValue('name') + '" attrs: server_name="' + o.getValue('server_name') + '" weblogic_domain="' +
    o.getValue('weblogic_domain') + '" domain_directory="' + o.getValue('domain_directory') + '"');
  log('duplicate ' + DUP + ' name="' + d.getValue('name') + '" created ' + d.getValue('sys_created_on') + ' (attrs set)');
  log('duplicate relation ' + DUP_REL + ': ' + (relFound ? 'found' : 'not found'));
  var refs = new GlideRecord('cmdb_ci_config_file_tracked'); refs.addQuery('related_ci', DUP); refs.query();
  log('config files pointing at duplicate: ' + refs.getRowCount() + (refs.getRowCount() ? ' -> ABORT, move them first' : ''));
  if (refs.getRowCount() > 0) return;
  var others = new GlideRecord('cmdb_rel_ci'); others.addQuery('parent', DUP).addOrCondition('child', DUP); others.query();
  log('relations on duplicate: ' + others.getRowCount());
  if (DRY_RUN) { log('DRY RUN: no deletes, no updates.'); return; }

  if (others.getRowCount() > 0) { while (others.next()) { log('delete relation ' + others.getUniqueValue() + ' ' + others.getValue('type')); others.deleteRecord(); } }
  var dd = new GlideRecord(WLS_CLS); if (dd.get(DUP)) { log('delete CI ' + DUP); dd.deleteRecord(); }
  var oo = new GlideRecord(WLS_CLS); if (oo.get(ORIG)) {
    Object.keys(ATTRS).forEach(function (k) { oo.setValue(k, ATTRS[k]); });
    oo.update(); log('set attributes on original ' + ORIG);
  }
})();

// VERIFY (read only): one CI with that name (the original), attributes set, no config file or relation on the duplicate.
(function verify() {
  var wls = new GlideRecord(WLS_CLS); wls.addQuery('name', WLS_NAME); wls.query();
  var n = wls.getRowCount();
  var ok = false;
  if (n === 1 && wls.next()) { ok = wls.getUniqueValue() === ORIG && wls.getValue('server_name') === ATTRS.server_name &&
    wls.getValue('weblogic_domain') === ATTRS.weblogic_domain && wls.getValue('domain_directory') === ATTRS.domain_directory; }
  var left = new GlideRecord('cmdb_rel_ci'); left.addQuery('parent', DUP).addOrCondition('child', DUP); left.query();
  log('VERIFY weblogic_count=' + n + ' is_original_with_attrs=' + ok + ' relations_left_on_duplicate=' + left.getRowCount() + ' -> ' +
    (ok && left.getRowCount() === 0 ? 'PASS' : (DRY_RUN ? 'DRY RUN, not yet applied' : 'MISMATCH')));
})();
