// 90-sam-oracle-probe-options (server side): PROBE D, Oracle options and management packs. Option usage rows (samp_oracle_options) on the Enterprise
//   instance ORCLPRB1 (host ITD-ORA-LNX01), sent as raw discovery input through the IRE with `related` (payload shape from the SAM Oracle publisher pack docs,
//   data source ServiceNow). Everything after that (option software model, allocation, result, unlicensed_option) is left to the platform jobs:
//   Connections, Deduplicate, Reconciliation (see reference/flows/SAM_Oracle_stage_ladder.md, Probe D options).
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> where a comments field exists (the option rows have none; the tag is the build in the ladder doc).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE90.
// DRY_RUN defaults to true (reads only). Re-run safe: options found by instance + option name; existing rows are not re-sent.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.10';
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX01', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE01' };
var INST = { name: 'ORCLPRB1', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB1' };
var OPTIONS = ['Partitioning', 'Diagnostics Pack'];

function log(m) { gs.info('SAMORAPROBE90 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }

(function run() {
  var h = find('cmdb_ci_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (!h || !i) { log('stop: host or instance missing'); return; }
  var todo = OPTIONS.filter(function (o) {
    var gr = new GlideRecord('samp_oracle_options'); gr.addQuery('instance', i.getUniqueValue()); gr.addQuery('option', o); gr.setLimit(1); gr.query();
    var exists = gr.next(); log('option "' + o + '" ' + (exists ? 'exists, skip' : 'to create')); return !exists;
  });
  if (!todo.length) { log('nothing to do'); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid },
        related: todo.map(function (o) { return { className: 'samp_oracle_options', values: { option: o, currently_used: 'true', version: '19.0.0.0' } }; }) }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var gr = new GlideRecord('samp_oracle_options'); gr.addQuery('instance', i.getUniqueValue()); gr.query();
  while (gr.next()) log('verify option row ' + gr.getValue('option') + ' currently_used=' + gr.getValue('currently_used') + ' unlicensed_option=' + gr.getValue('unlicensed_option') + ' model=' + gr.getDisplayValue('software_model'));
})();
