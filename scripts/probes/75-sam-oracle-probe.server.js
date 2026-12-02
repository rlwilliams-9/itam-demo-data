// 75-sam-oracle-probe (server side): PROBE A. Answers, from the instance, how an Oracle database reaches SAM and what the platform derives.
//   Sends ONE physical Linux host (2 sockets x 8 cores, Xeon) and ONE Oracle Database Enterprise instance on it through the
//   Identification and Reconciliation Engine (IRE), the same API a third-party feed uses, with relation Runs on::Runs.
//   Questions it answers (recorded in reference/tables/SAM_Publisher_Packs_Oracle.md and reference/flows/SAM_stage_ladders.md):
//     Q1 Does the IRE accept cmdb_ci_db_ora_instance with edition/version, and what does it store?
//     Q2 After the job "SAM - Software Asset Connections" runs (run it from the UI or via script 33's method), is a cmdb_sam_sw_install
//        created, and which normalized product / software model does it get?
//     Q3 Does a software model for Oracle Database Enterprise appear or must it be created?
// Real flow: only raw discovery inputs are written (CI, instance, relation). Nothing computed: install row, software_install link,
// is_reconciled, model, results are left to the platform jobs.
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments and are NOT part of the demo; the cleanup is a
// separate script that needs the user's confirmation.
//
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE.
// DRY_RUN defaults to true (reads only). Set false only on rlwap4 and only when the user has said so. Re-run safe: CI found by name.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX01', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE01', cpu_count: 2, cpu_core_count: 8, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 131072, os: 'Red Hat Enterprise Linux', virtual: false };
var INST = { name: 'ORCLPRB1', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB1', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521 };

function log(m) { gs.info('SAMORAPROBE ' + m); }

function find(table, name) {
  var gr = new GlideRecord(table);
  gr.addQuery('name', name);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}

(function run() {
  var h = find('cmdb_ci_server', HOST.name);
  var i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (h && i) { log('skip: both exist; instance software_install=' + i.getValue('software_install')); return; }

  var hostVals = { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
    cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
    ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG };
  var instVals = { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port, comments: TAG };
  var payload = {
    items: [
      { className: HOST.cls, values: hostVals },
      { className: INST.cls, values: instVals }
    ],
    // Direction learned from the first live attempt (2026-11-06): the IRE hosting rule is cmdb_ci_appl >> Runs on >> cmdb_ci_hardware,
    // so the INSTANCE (item 1) is the parent and the HOST (item 0) the child. Host as parent fails MISSING_DEPENDENCY.
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE); return; }

  var result = sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload));
  log('IRE result ' + result);

  var h2 = find('cmdb_ci_server', HOST.name), i2 = find('cmdb_ci_db_ora_instance', INST.name);
  log('after: host=' + (h2 ? h2.getValue('sys_id') + ' class=' + h2.getValue('sys_class_name') : 'MISSING') +
      ' instance=' + (i2 ? i2.getValue('sys_id') + ' edition=' + i2.getValue('edition') + ' host=' + i2.getValue('host') +
      ' software_install=' + i2.getValue('software_install') + ' is_reconciled=' + i2.getValue('is_reconciled') : 'MISSING'));
})();
