// 113-sam-oracle-glas-weblogic-ire (server side): retests identification of the SIMULATED WebLogic CI through the IRE, with the attributes
//   the "Weblogic" identification rule needs (cmdb_identifier entry cmdb_ci_app_server_weblogic: sys_class_name, server_name,
//   weblogic_domain, domain_directory; read from the UI on 2026-11-12). Script 112 created the CI by GlideRecord insert, because the earlier
//   IRE payload had no server_name, weblogic_domain or domain_directory (MISSING_MATCHING_ATTRIBUTES). This script sends the same CI through the
//   IRE with those attributes and the host in the same payload (MISSING_DEPENDENCY otherwise), so the existing CI is updated, not duplicated.
//   STAND-IN DATA: the values are simulated, the same as script 112 (standin:oracle-glas-collector). Records keep that tag.
//   Relation: "Runs on::Runs", WebLogic parent, host child (same direction as script 112).
//   Not written: GLAS collector data, config files, reports or any Oracle option or license record.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMGLASWLSIRE113.
// DRY_RUN defaults to true: reads the current CI, host and relation, then prints the IRE payload it would send. No IRE call in dry run.
// Re-run safe: the IRE identifies the CI by its rule; the verify step checks there is still exactly one CI with that name.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-glas-weblogic-ire-2026.11.12.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';standin:oracle-glas-collector';
var DATA_SOURCE = 'ServiceNow';
var WLS = { name: 'ITD-WLS-01 WebLogic', cls: 'cmdb_ci_app_server_weblogic', server_name: 'AdminServer',
  weblogic_domain: 'itd-wls-01', domain_directory: '/u01/app/oracle/config/domains/itd-wls-01' };
var HOST = { name: 'ITD-WLS-01', cls: 'cmdb_ci_linux_server', serial: 'ITDWLSPROBE01', cpu_count: 1, cpu_core_count: 4, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 32768, os: 'Red Hat Enterprise Linux', virtual: false };
var REL_RUNS_ON = '60bc4e22c0a8010e01f074cbe6bd73c3';

function log(m) { gs.info('SAMGLASWLSIRE113 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var wls = new GlideRecord(WLS.cls); wls.addQuery('name', WLS.name); wls.query();
  var wlsRows = []; while (wls.next()) { wlsRows.push(wls.getUniqueValue()); }
  var host = new GlideRecord(HOST.cls); host.addQuery('name', HOST.name); host.query();
  var hostRows = []; while (host.next()) { hostRows.push(host.getUniqueValue()); }
  log('current: weblogic CIs named "' + WLS.name + '" = ' + wlsRows.length + (wlsRows.length ? ' (' + wlsRows.join(', ') + ')' : ''));
  log('current: host "' + HOST.name + '" = ' + hostRows.length);
  if (wlsRows.length === 1) {
    var cur = new GlideRecord(WLS.cls); cur.get(wlsRows[0]);
    log('current attributes: server_name="' + cur.getValue('server_name') + '" weblogic_domain="' + cur.getValue('weblogic_domain') +
      '" domain_directory="' + cur.getValue('domain_directory') + '"');
  }

  // items: 0 WebLogic CI, 1 host. Relation: WebLogic runs on host (WebLogic is parent).
  var items = [
    { className: WLS.cls, values: { name: WLS.name, server_name: WLS.server_name, weblogic_domain: WLS.weblogic_domain,
      domain_directory: WLS.domain_directory, comments: TAG } },
    { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
      cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
      ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } }
  ];
  var relations = [{ parent: 0, child: 1, type: 'Runs on::Runs' }];
  var payload = { items: items, relations: relations };
  log('payload items=' + items.length + ' relations=' + relations.length);
  if (DRY_RUN) {
    log('would send to IRE (data source ' + DATA_SOURCE + '): ' + JSON.stringify(payload));
    log('DRY RUN: no IRE call, no writes.');
    return;
  }
  if (wlsRows.length > 1) { log('ABORT more than one WebLogic CI with that name; resolve before live run'); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
})();

// VERIFY (read only): exactly one WebLogic CI with that name, the attributes are set, the Runs on relation links it to the host.
// Without DRY_RUN=0 this reports the current state, which is expected to show the empty attributes.
(function verify() {
  var wls = new GlideRecord(WLS.cls); wls.addQuery('name', WLS.name); wls.query();
  var n = wls.getRowCount();
  var attrsOk = false, relOk = false;
  if (n === 1 && wls.next()) {
    attrsOk = wls.getValue('server_name') === WLS.server_name && wls.getValue('weblogic_domain') === WLS.weblogic_domain &&
      wls.getValue('domain_directory') === WLS.domain_directory;
    var rel = new GlideRecord('cmdb_rel_ci'); rel.addQuery('parent', wls.getUniqueValue()); rel.addQuery('type', REL_RUNS_ON); rel.query();
    relOk = rel.getRowCount() === 1;
  }
  log('VERIFY weblogic_count=' + n + ' attributes=' + (attrsOk ? 'set' : 'not set') + ' runs_on=' + (relOk ? 'linked' : 'not linked') + ' -> ' +
    (n === 1 && attrsOk && relOk ? 'PASS' : (DRY_RUN ? 'DRY RUN, not yet applied' : 'MISMATCH')));
})();
