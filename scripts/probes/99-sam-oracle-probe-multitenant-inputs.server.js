// 99-sam-oracle-probe-multitenant-inputs (server side): PROBE E2. Untried multitenant inputs from Probe E1e, one rung at a time.
//   STEP 'REL'   : instance ORCLPRB5 Contains each PDB (cmdb_rel_ci, type Contains::Contained by). Sent through the IRE (data source ServiceNow)
//                  with the host and the existing Runs on relation in the payload (trap: instance update needs host + relation).
//   STEP 'COUNT' : instance_count = PDB_COUNT on ORCLPRB5, IRE, same payload shape.
//   STEP 'COND'  : database_option_condition on the Multitenant software model. This is a user-entered form field (Software Model form),
//                  set here by GlideRecord, not through the UI. Value is an encoded query on the instance (UNVERIFIED semantics).
//   STEP 'READ'  : log the instance, relations, option rows and latest reconciliation result (read-only).
//   Connections, Dedupe and Reconciliation are run as separate calls by the operator (never in the same second as each other).
// Tagged source:itam-demo-data;build:<BUILD_VERSION> in comments where a field exists. Output: syslog, messageSTARTSWITHSAMORAPROBE99.
// DRY_RUN defaults to true (reads only). Set STEP and DRY_RUN in the script before each call.

var DRY_RUN = true;
var STEP = 'READ';
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E2';
var DATA_SOURCE = 'ServiceNow';
var PDB_COUNT = 5;
var INSTANCE_SYS_ID = '4cb6cc1ba41c53105e2ddc1af6c1205f';
var HOST_SYS_ID = '0cb6cc1b8b1c531095893853b371705f';
var REL_RUNS_ON = '60bc4e22c0a8010e01f074cbe6bd73c3';     // "Runs on::Runs" (existing, instance parent / host child)
var REL_CONTAINS = '55c95bf6c0a8010e0118ec7056ebc54d';    // "Contains::Contained by" (instance parent / PDB child)
var MODEL_ID = '49878c5f93589310cabdfe019803d65c';         // "Oracle Database Multitenant" software model
var CONDITION = 'cdb_yn=YES';                              // UNVERIFIED semantics; the probe tests whether any condition moves consumption
var HOST = { name: 'ITD-ORA-LNX05', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE05' };
var INST = { name: 'ORCLPRB5', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB5' };

function log(m) { gs.info('SAMORAPROBE99 ' + m); }
function pdbName(n) { return 'ORCLPRB5_PDB' + (n < 10 ? '0' : '') + n; }

function buildPayload(extraInstanceValues) {
  var items = [
    { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, comments: TAG } },
    { className: INST.cls, values: Object.assign({ name: INST.name, sid: INST.sid, comments: TAG }, extraInstanceValues || {}) }
  ];
  var relations = [{ parent: 1, child: 0, type: 'Runs on::Runs' }];
  var pdbs = [];
  for (var n = 1; n <= PDB_COUNT; n++) pdbs.push(pdbName(n));
  pdbs.forEach(function (nm) {
    items.push({ className: 'cmdb_ci_oracle_database', values: { name: nm, database_instance: INSTANCE_SYS_ID, comments: TAG } });
  });
  pdbs.forEach(function (nm, idx) { relations.push({ parent: 1, child: 2 + idx, type: 'Contains::Contained by' }); });
  return { items: items, relations: relations };
}

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' step=' + STEP + ' build=' + BUILD_VERSION);

  if (STEP === 'REL') {
    var p = buildPayload();
    log('REL relations=' + p.relations.length + ' (1 Runs on + ' + PDB_COUNT + ' Contains)');
    if (DRY_RUN) { log('REL would send ' + JSON.stringify(p)); return; }
    log('REL IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(p)));
  } else if (STEP === 'COUNT') {
    var c = buildPayload({ instance_count: String(PDB_COUNT) });
    log('COUNT instance_count=' + PDB_COUNT);
    if (DRY_RUN) { log('COUNT would send instance_count with ' + c.relations.length + ' relations'); return; }
    log('COUNT IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(c)));
  } else if (STEP === 'COND') {
    var m = new GlideRecord('cmdb_software_product_model');
    if (!m.get(MODEL_ID)) { log('COND stop: model not found'); return; }
    log('COND current=' + (m.getValue('database_option_condition') || '(empty)') + ' set=' + CONDITION);
    if (DRY_RUN) { log('COND would set database_option_condition'); return; }
    m.setValue('database_option_condition', CONDITION); m.update(); log('COND set');
  } else {
    var i = new GlideRecord('cmdb_ci_db_ora_instance');
    if (i.get(INSTANCE_SYS_ID)) log('READ instance ' + i.getValue('name') + ' cdb_yn=' + i.getValue('cdb_yn') + ' instance_count=' + i.getValue('instance_count'));
    var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', INSTANCE_SYS_ID); r.query();
    var rc = 0; while (r.next()) rc++;
    log('READ instance as parent in ' + rc + ' relations');
    var o = new GlideRecord('samp_oracle_options'); o.addQuery('option', 'Multitenant'); o.query();
    while (o.next()) log('READ opt ' + o.getDisplayValue('instance') + ' unlicensed=' + o.getValue('unlicensed_option') + ' model=' + o.getDisplayValue('software_model'));
    var rr = new GlideRecord('samp_reconciliation_result'); rr.orderByDesc('sys_created_on'); rr.setLimit(1); rr.query();
    if (rr.next()) log('READ latest recon ' + rr.getValue('number') + ' created=' + rr.getValue('sys_created_on') + ' updated=' + rr.getValue('sys_updated_on'));
    var l = new GlideRecord('alm_license'); if (l.get('3a1908933b5c5310608ef0ae53e45aef')) log('READ license owned=' + l.getValue('purchased_rights') + ' available=' + l.getValue('allocations_available'));
  }
})();
