// 86-sam-oracle-probe-host3-se2 (server side): PROBE option 3 (socket cap). A THIRD physical host with 8 sockets and a Standard Edition 2 (SE2) Oracle Database instance, so a
//   Same real flow as script 75/80: only raw discovery inputs go through the IRE (data source
//   ServiceNow, relation Runs on::Runs, instance as parent). The install, discovery model, model stamp, dedupe and reconciliation are left
//   to the platform jobs and the model-stamp class (see reference/flows/SAM_Oracle_stage_ladder.md, Ladder A).
// Purpose: test the max_sockets_per_server cap (4): 8 sockets x 4 cores is above it. Edition string "Standard Edition 2" is a guess for how SE2 is normalized (UNVERIFIED).
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. Cleanup is a separate script and needs the user's OK.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE3.
// DRY_RUN defaults to true (reads only). Re-run safe: CIs found by name.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.7';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX03', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE03', cpu_count: 8, cpu_core_count: 4, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 131072, os: 'Red Hat Enterprise Linux', virtual: false };
var INST = { name: 'ORCLPRB3', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB3', edition: 'Standard Edition 2', version: '19.0.0.0', tcp_port: 1521 };

function log(m) { gs.info('SAMORAPROBE3 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }

(function run() {
  var h = find('cmdb_ci_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (h && i) { log('skip: both exist; instance software_install=' + i.getValue('software_install')); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
        cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
        ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port, comments: TAG } }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]   // instance parent, host child (trap 1 in the ladder)
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var h2 = find('cmdb_ci_server', HOST.name), i2 = find('cmdb_ci_db_ora_instance', INST.name);
  log('after: host=' + (h2 ? h2.getValue('sys_id') : 'MISSING') + ' instance=' + (i2 ? i2.getValue('sys_id') + ' edition=' + i2.getValue('edition') : 'MISSING'));
})();
