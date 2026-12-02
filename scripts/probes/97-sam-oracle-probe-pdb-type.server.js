// 97-sam-oracle-probe-pdb-type (server side): PROBE E1f. Set `type` = 'PDB' on the PDB CIs (cmdb_ci_oracle_database) of one CDB instance (default ORCLPRB5, script 92),
//   as raw discovery input through the IRE (operation UPDATE, no duplicates). `type` is a free string on cmdb_ci_oracle_database; the question was whether the platform
//   needs it to count PDBs or link the Multitenant option. Result 2026-11-06: no change (see reference/flows/SAM_Oracle_stage_ladder.md, Probe E1).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE97.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var INSTANCE_NAME = 'ORCLPRB5';
var PDB_TYPE = 'PDB';

function log(m) { gs.info('SAMORAPROBE97 ' + m); }

(function run() {
  var i = new GlideRecord('cmdb_ci_db_ora_instance'); i.addQuery('name', INSTANCE_NAME); i.setLimit(1); i.query();
  if (!i.next()) { log('stop: instance missing'); return; }
  var items = [];
  var g = new GlideRecord('cmdb_ci_oracle_database'); g.addQuery('database_instance', i.getUniqueValue()); g.addQuery('type', '!=', PDB_TYPE); g.orderBy('name'); g.query();
  while (g.next()) items.push({ className: 'cmdb_ci_oracle_database', values: { name: g.getValue('name'), database_instance: i.getUniqueValue(), type: PDB_TYPE } });
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' pdbs to set type=' + PDB_TYPE + ': ' + items.length);
  if (!items.length || DRY_RUN) return;
  var res = sn_cmdb.IdentificationEngine.createOrUpdateCI('ServiceNow', JSON.stringify({ items: items }));
  log('IRE hasError=' + (res.indexOf('"hasError":false') > -1 ? 'false' : 'TRUE'));
})();
