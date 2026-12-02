// 96-sam-oracle-probe-option-resend-usage (server side): PROBE E1e. Re-send the feature-usage fields of an existing option row through the IRE (operation UPDATE, no duplicate row),
//   the step that linked the Partitioning row to its model in Probe D3 after the option model had been created. Raw discovery input only; the link, results and
//   unlicensed_option are left to the platform (Reconciliation job, run separately by Execute Now).
// Targets: every instance in INSTANCES that already has the option row OPTION. Host resolved from the Runs on::Runs relation (instance parent, host child).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE96.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var DATA_SOURCE = 'ServiceNow';
var INSTANCES = ['ORCLPRB4', 'ORCLPRB5'];
var OPTION = 'Multitenant';
var SAMPLES_ADD = 10;
var DATE_ONLY = [];   // instance names whose usage dates are sent as YYYY-MM-DD instead of a date-time (A/B test, ORCLPRB5 on 2026-11-06)

function log(m) { gs.info('SAMORAPROBE96 ' + m); }
function daysAgo(n, dateOnly) { var d = new GlideDateTime(); d.addDaysUTC(-n); var v = d.getValue(); return dateOnly ? v.substring(0, 10) : v; }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' option=' + OPTION);
  INSTANCES.forEach(function (name) {
    var i = new GlideRecord('cmdb_ci_db_ora_instance'); i.addQuery('name', name); i.setLimit(1); i.query();
    if (!i.next()) { log(name + ' missing, skip'); return; }
    var o = new GlideRecord('samp_oracle_options'); o.addQuery('instance', i.getUniqueValue()); o.addQuery('option', OPTION); o.setLimit(1); o.query();
    if (!o.next()) { log(name + ' has no ' + OPTION + ' row, skip'); return; }
    var rel = new GlideRecord('cmdb_rel_ci'); rel.addQuery('parent', i.getUniqueValue()); rel.addQuery('type.name', 'Runs on::Runs'); rel.setLimit(1); rel.query();
    if (!rel.next()) { log(name + ' no host relation, skip'); return; }
    var h = new GlideRecord('cmdb_ci_server'); h.get(rel.getValue('child'));
    var payload = { items: [
      { className: h.getValue('sys_class_name'), values: { name: h.getValue('name'), serial_number: h.getValue('serial_number') } },
      { className: 'cmdb_ci_db_ora_instance', values: { name: name, sid: i.getValue('sid') || name },
        related: [{ className: 'samp_oracle_options', values: { option: OPTION, currently_used: 'TRUE', version: '19.0.0.0', detected_usage: 1,
          first_usage: DATE_ONLY.indexOf(name) > -1 ? daysAgo(60, true) : (o.getValue('first_usage') || daysAgo(60)), last_usage: daysAgo(DATE_ONLY.indexOf(name) > -1 ? 1 : 0, DATE_ONLY.indexOf(name) > -1), last_sample: daysAgo(DATE_ONLY.indexOf(name) > -1 ? 1 : 0, DATE_ONLY.indexOf(name) > -1),
          total_samples: (parseInt(o.getValue('total_samples'), 10) || 0) + SAMPLES_ADD, sample_interval: 86400 } }] }
    ], relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }] };
    log(name + ' payload ' + JSON.stringify(payload));
    if (DRY_RUN) return;
    var res = sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload));
    log(name + ' IRE hasError=' + (res.indexOf('"hasError":false') > -1 ? 'false' : 'TRUE') + ' option op=' + (res.match(/samp_oracle_options","operation":"(\w+)"/) || [])[1]);
  });
})();
