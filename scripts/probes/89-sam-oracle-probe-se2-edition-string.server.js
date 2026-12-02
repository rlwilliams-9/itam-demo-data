// 89-sam-oracle-probe-se2-edition-string (server side): PROBE for the edition string that normalizes to Oracle Standard Edition 2 (SE2).
//   Same real flow as scripts 80/86 (probe I2): only the raw discovery input goes through the IRE (data source ServiceNow). The existing
//   instance ORCLPRB3 on host ITD-ORA-LNX03 is re-sent with a different `edition` string; the install, discovery model and normalization are
//   left to the job "SAM - Software Asset Connections" (run it with SncTriggerSynchronizer.executeNow, then read cmdb_sam_sw_discovery_model).
// Set EDITION below to the string to try; set it back to 'Standard' when done (a restore round is part of the probe).
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. No deletes.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE9.
// DRY_RUN defaults to true (reads only). Re-run safe: the IRE reports NO_CHANGE when the edition already equals EDITION.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.9';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var EDITION = 'Standard Edition Two';   // candidates: 'Standard Edition Two', 'SE2', 'Standard Edition' ; restore with 'Standard'
var HOST = { name: 'ITD-ORA-LNX03', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE03' };
var INST = { name: 'ORCLPRB3', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB3', version: '19.0.0.0', tcp_port: 1521 };

function log(m) { gs.info('SAMORAPROBE9 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }

(function run() {
  var h = find('cmdb_ci_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' try edition="' + EDITION + '" host exists=' + !!h + ' instance exists=' + !!i + ' current edition=' + (i ? i.getValue('edition') : 'n/a'));
  if (!h || !i) { log('stop: host or instance missing (build with script 86 first)'); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: EDITION, version: INST.version, tcp_port: INST.tcp_port } }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var i2 = find('cmdb_ci_db_ora_instance', INST.name);
  log('after: instance edition=' + (i2 ? i2.getValue('edition') : 'MISSING') + ' (expected ' + EDITION + ')');
})();
