// 94-sam-oracle-probe-multitenant-pdb-steps (server side): PROBE E1c. Step the PDB count on one existing CDB instance (default ORCLPRB4, Enterprise 19c, host
//   ITD-ORA-LNX04) to see whether the platform applies samp_oracle_multitenant_rule (19 enterprise: min_pdbs 3, max_pdbs 252) to the Multitenant option row.
//   Raw discovery inputs only, through the IRE (data source ServiceNow): the instance (cdb_yn YES), the PDB CIs (cmdb_ci_oracle_database, database_instance = instance)
//   and one Multitenant samp_oracle_options row with feature-usage fields. Reconciliation is run afterwards by the Execute Now job, not here.
// Set PDB_COUNT to the TOTAL number of PDBs wanted; missing ones are added, none are removed. Re-run safe: PDBs found by name, option row by instance + option.
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. Cleanup is a separate script and needs the user's OK.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE94.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var INSTANCE_NAME = 'ORCLPRB4';
var PDB_COUNT = 2;
var OPTION = 'Multitenant';

function log(m) { gs.info('SAMORAPROBE94 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getValue(); }
function pdbName(n) { return INSTANCE_NAME + '_PDB' + (n < 10 ? '0' : '') + n; }

(function run() {
  var i = find('cmdb_ci_db_ora_instance', INSTANCE_NAME);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' instance=' + INSTANCE_NAME + ' exists=' + !!i + ' cdb_yn=' + (i ? i.getValue('cdb_yn') : '') + ' target pdbs=' + PDB_COUNT);
  if (!i) { log('stop: instance missing'); return; }

  // host of the instance (an instance update needs host + relation in the payload, otherwise MISSING_DEPENDENCY)
  var rel = new GlideRecord('cmdb_rel_ci'); rel.addQuery('parent', i.getUniqueValue()); rel.addQuery('type.name', 'Runs on::Runs'); rel.setLimit(1); rel.query();
  if (!rel.next()) { log('stop: no host relation'); return; }
  var h = new GlideRecord('cmdb_ci_server'); h.get(rel.getValue('child'));

  // PDBs
  var todo = [];
  for (var n = 1; n <= PDB_COUNT; n++) { if (!find('cmdb_ci_oracle_database', pdbName(n))) todo.push(pdbName(n)); }
  log('pdbs to create: ' + (todo.join(',') || 'none'));
  if (todo.length) {
    var p1 = { items: todo.map(function (nm) { return { className: 'cmdb_ci_oracle_database', values: { name: nm, database_instance: i.getUniqueValue(), comments: TAG } }; }) };
    if (!DRY_RUN) log('pdb IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(p1)).substring(0, 300));
  }

  // instance flag (cdb_yn YES) and, when absent, the Multitenant option row, in one payload with host + relation
  var ex = new GlideRecord('samp_oracle_options'); ex.addQuery('instance', i.getUniqueValue()); ex.addQuery('option', OPTION); ex.setLimit(1); ex.query();
  var needOption = !ex.next(), needFlag = i.getValue('cdb_yn') !== 'YES';
  if (!needOption && !needFlag) { log('flag and option row already in place'); }
  else {
    var instItem = { className: 'cmdb_ci_db_ora_instance', values: { name: INSTANCE_NAME, sid: i.getValue('sid') || INSTANCE_NAME, cdb_yn: 'YES' } };
    if (needOption) instItem.related = [{ className: 'samp_oracle_options', values: { option: OPTION, currently_used: 'TRUE', version: '19.0.0.0', detected_usage: 1,
      first_usage: daysAgo(60), last_usage: daysAgo(1), last_sample: daysAgo(1), total_samples: 120, sample_interval: 86400 } }];
    var p2 = { items: [{ className: h.getValue('sys_class_name'), values: { name: h.getValue('name'), serial_number: h.getValue('serial_number') } }, instItem],
      relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }] };
    log('instance payload ' + JSON.stringify(p2));
    if (!DRY_RUN) log('instance IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(p2)).substring(0, 300));
  }

  // verify (read only)
  var c = new GlideAggregate('cmdb_ci_oracle_database'); c.addQuery('database_instance', i.getUniqueValue()); c.addAggregate('COUNT'); c.query(); c.next();
  var o = new GlideRecord('samp_oracle_options'); o.addQuery('instance', i.getUniqueValue()); o.query();
  log('verify pdb rows=' + c.getAggregate('COUNT') + ' cdb_yn=' + find('cmdb_ci_db_ora_instance', INSTANCE_NAME).getValue('cdb_yn'));
  while (o.next()) log('verify option ' + o.getValue('option') + ' unlicensed_option=' + o.getValue('unlicensed_option') + ' is_reconciled=' + o.getValue('is_reconciled'));
})();
