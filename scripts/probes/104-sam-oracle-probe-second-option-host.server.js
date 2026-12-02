// 104-sam-oracle-probe-second-option-host (server side): PROBE OPT-2. Adds an option usage row "Diagnostics Pack" to the Enterprise instance
// ORCLPRB4 (host ITD-ORA-LNX04, 1 socket x 4 cores), the same payload shape as script 90, sent through the IRE with the host and the
// `Runs on` relation. Question: does the Diagnostics Pack consume a second time on a second host, or is it counted once per product?
// Expected if counted per host: Diagnostics consumed goes from 8 (ORCLPRB1 on LNX01) to 10 (LNX04 adds 1 x 4 x 0.5 = 2 processors).
// Everything after the IRE (option software model, license result, unlicensed_option) is left to the platform jobs: Connections,
// Deduplicate, Reconciliation (separate calls).
// Idempotent: the option row is sent only when no "Diagnostics Pack" row exists on ORCLPRB4.
// Output: syslog, messageSTARTSWITHSAMORAPROBE104. Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.
// Build tag: sam-oracle-probe-2026.11.10.4

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.10.4';
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX04', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE04' };
var INST = { name: 'ORCLPRB4', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB4' };
var OPTION = 'Diagnostics Pack';

function log(m) { gs.info('SAMORAPROBE104 ' + m); }

(function run() {
  var inst = new GlideRecord('cmdb_ci_db_ora_instance');
  inst.addQuery('name', INST.name); inst.setLimit(1); inst.query();
  var exists = inst.next();
  var opt = new GlideRecord('samp_oracle_options');
  opt.addQuery('instance', exists ? inst.getUniqueValue() : '-1'); opt.addQuery('option', OPTION); opt.setLimit(1); opt.query();
  var hasRow = opt.next();
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' instance exists=' + exists + ' option row exists=' + hasRow);
  if (!exists) { log('stop: instance missing'); return; }
  if (hasRow) { log('SKIP option row already on ' + INST.name); return; }

  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid },
        related: [{ className: 'samp_oracle_options', values: { option: OPTION, currently_used: 'true', version: '19.0.0.0' } }] }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE + ' (option row created 1, host and relation NO_CHANGE expected)'); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var gr = new GlideRecord('samp_oracle_options'); gr.addQuery('instance', inst.getUniqueValue()); gr.query();
  while (gr.next()) log('verify option row ' + gr.getValue('option') + ' currently_used=' + gr.getValue('currently_used') + ' unlicensed_option=' + gr.getValue('unlicensed_option'));
})();
