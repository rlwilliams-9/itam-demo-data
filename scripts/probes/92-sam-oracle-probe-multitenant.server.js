// 92-sam-oracle-probe-multitenant (server side): PROBE E1, multitenant PDB counts. A FIFTH physical host (1 socket x 4 cores) with an Enterprise
//   container database instance (cdb_yn YES) and PDB_COUNT pluggable databases (cmdb_ci_oracle_database, database_instance = the instance).
//   Real flow: only raw discovery inputs go through the IRE (data source ServiceNow, relation Runs on::Runs, instance as parent). The install, discovery
//   model, dedupe, option rows and reconciliation are left to the platform jobs (see reference/flows/SAM_Oracle_stage_ladder.md, Ladder A).
//   Step 1 = host + instance; step 2 = the PDB CIs (needs the instance sys_id for the reference). Which input makes the platform think "Multitenant in use"
//   is the question of the probe: this script only sends the CDB flag and the PDB CIs, no samp_oracle_options row.
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. Cleanup is a separate script and needs the user's OK.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE92.
// DRY_RUN defaults to true (reads only). Re-run safe: CIs found by name; PDBs found by name.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var PDB_COUNT = 5;
var HOST = { name: 'ITD-ORA-LNX05', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE05', cpu_count: 1, cpu_core_count: 4, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 131072, os: 'Red Hat Enterprise Linux', virtual: false };
var INST = { name: 'ORCLPRB5', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB5', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521, cdb_yn: 'YES' };

function log(m) { gs.info('SAMORAPROBE92 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }
function pdbName(n) { return 'ORCLPRB5_PDB' + (n < 10 ? '0' : '') + n; }

(function run() {
  var h = find('cmdb_ci_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' host exists=' + !!h + ' instance exists=' + !!i + ' pdb_count=' + PDB_COUNT);

  // Step 1: host + instance (CDB)
  if (h && i) {
    log('step 1 skip: host and instance exist; cdb_yn=' + i.getValue('cdb_yn'));
  } else {
    var payload1 = {
      items: [
        { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
          cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
          ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } },
        { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port,
          cdb_yn: INST.cdb_yn, comments: TAG } }
      ],
      relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]   // instance parent, host child (trap 1 in the ladder)
    };
    log('step 1 payload ' + JSON.stringify(payload1));
    if (DRY_RUN) log('step 1 would send to IRE with data source ' + DATA_SOURCE);
    else log('step 1 IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload1)));
  }

  // Step 2: PDB CIs, reference to the instance by sys_id
  i = find('cmdb_ci_db_ora_instance', INST.name);
  var todo = [];
  for (var n = 1; n <= PDB_COUNT; n++) { var nm = pdbName(n); log('pdb ' + nm + (find('cmdb_ci_oracle_database', nm) ? ' exists, skip' : ' to create')); if (!find('cmdb_ci_oracle_database', nm)) todo.push(nm); }
  if (!todo.length) { log('step 2 nothing to do'); return; }
  if (!i) { log('step 2 ' + (DRY_RUN ? 'would need the instance sys_id (created by step 1 in a live run)' : 'stop: instance missing')); return; }
  var payload2 = { items: todo.map(function (nm) {
    return { className: 'cmdb_ci_oracle_database', values: { name: nm, database_instance: i.getUniqueValue(), comments: TAG } };
  }) };
  log('step 2 payload ' + JSON.stringify(payload2));
  if (DRY_RUN) { log('step 2 would send to IRE with data source ' + DATA_SOURCE); return; }
  log('step 2 IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload2)));

  var gr = new GlideRecord('cmdb_ci_oracle_database'); gr.addQuery('database_instance', i.getUniqueValue()); gr.query();
  var c = 0; while (gr.next()) { c++; log('verify pdb ' + gr.getValue('name') + ' class=' + gr.getValue('sys_class_name')); }
  log('verify pdb rows=' + c + ' instance cdb_yn=' + find('cmdb_ci_db_ora_instance', INST.name).getValue('cdb_yn'));
})();
