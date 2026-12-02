// 93-sam-oracle-probe-multitenant-option (server side): PROBE E1b. The Multitenant option usage row on the CDB instance ORCLPRB5 (host ITD-ORA-LNX05, 5 PDBs
//   from script 92), sent as raw discovery input through the IRE `related` payload with the feature-usage fields (detected_usage, dates, samples), the shape
//   that linked an option in Probe D (options). Everything after that (option model, rule check against the PDB count, unlicensed_option) is left to the
//   platform jobs: Connections, Deduplicate, Reconciliation. See reference/flows/SAM_Oracle_stage_ladder.md.
// Probe records are tagged with the build in the ladder doc (the option rows have no comments field).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE93.
// DRY_RUN defaults to true (reads only). Re-run safe: option row found by instance + option name; an existing row is not re-sent.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX05', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE05' };
var INST = { name: 'ORCLPRB5', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB5' };
var OPTION = 'Multitenant';

function log(m) { gs.info('SAMORAPROBE93 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getValue(); }

(function run() {
  var h = find('cmdb_ci_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (!h || !i) { log('stop: host or instance missing'); return; }
  var ex = new GlideRecord('samp_oracle_options'); ex.addQuery('instance', i.getUniqueValue()); ex.addQuery('option', OPTION); ex.setLimit(1); ex.query();
  if (ex.next()) { log('option "' + OPTION + '" exists, skip'); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid },
        related: [{ className: 'samp_oracle_options', values: { option: OPTION, currently_used: 'TRUE', version: '19.0.0.0', detected_usage: 1,
          first_usage: daysAgo(60), last_usage: daysAgo(1), last_sample: daysAgo(1), total_samples: 120, sample_interval: 86400 } }] }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var gr = new GlideRecord('samp_oracle_options'); gr.addQuery('instance', i.getUniqueValue()); gr.query();
  while (gr.next()) log('verify option row ' + gr.getValue('option') + ' currently_used=' + gr.getValue('currently_used') + ' detected_usage=' + gr.getValue('detected_usage') + ' unlicensed_option=' + gr.getValue('unlicensed_option'));
})();
