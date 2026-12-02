// 115-sam-oracle-multitenant-glas-standin (server side): RUNG E, Multitenant, the one input not yet tried: GLAS feature-usage input for the
//   Multitenant option (legacy path, OracleOptionUsageEngine). Question: does a feature-usage row that says "multitenant" on the CDB instance
//   ORCLPRB5 make the option usage job mark the Multitenant option row in use, and does that change Multitenant consumption?
//   STAND-IN, NOT THE REAL FLOW: the Oracle GLAS collector is not available on this instance (see 110). The row is simulated, tagged
//   standin:oracle-glas-collector, and is written only as a cmdb_ci_orcl_options CI with a Contains relation from the instance (the same
//   shape script 110 writes). Nothing else is written: no mapping row (samp_feature_option_mapping has no Multitenant feature, and adding one
//   would be content the platform does not ship; not done), no software model, no license, no option row.
//   The usage job itself is NOT run here: the operator runs "SAM - Evaluate database option usage from Oracle GLAS data" (Execute Now, via
//   scripts/ui/sam-execute-job-ui.mjs) after this script.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMGLAS115.
// Idempotent: the CI is found by name and class; an existing row is skipped. DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.5';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-MT-GLAS;standin:oracle-glas-collector';
var REL_CONTAINS = '55c95bf6c0a8010e0118ec7056ebc54d'; // Contains::Contained by (same id script 110 uses)
var INSTANCE = 'ORCLPRB5';
var CI_NAME = 'ORCLPRB5 Multitenant';
var FEATURE = 'multitenant';   // lowercased feature text, as script 110 writes for other features
var HOST = 'ITD-ORA-LNX05';

function log(m) { gs.info('SAMGLAS115 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };

  var inst = new GlideRecord('cmdb_ci_db_ora_instance');
  inst.addQuery('name', INSTANCE); inst.setLimit(1); inst.query();
  if (!inst.next()) { counts.failed++; log('FAIL instance ' + INSTANCE + ' not found'); return; }
  var instId = inst.getUniqueValue();

  var opt = new GlideRecord('cmdb_ci_orcl_options');
  opt.addQuery('name', CI_NAME); opt.setLimit(1); opt.query();
  if (opt.next()) {
    counts.skipped++;
    log('SKIP option row exists ' + opt.getUniqueValue() + ' col010=' + opt.getValue('col010'));
  } else {
    var first = new GlideDateTime(); first.addDaysUTC(-400);
    var last = new GlideDateTime(); last.addDaysUTC(-2);
    log((DRY_RUN ? 'would insert' : 'insert') + ' cmdb_ci_orcl_options "' + CI_NAME + '" col010="' + FEATURE + '" col050=true host=' + HOST +
        ' first=' + first.getDate().getByFormat('yyyy-MM-dd') + ' last=' + last.getDate().getByFormat('yyyy-MM-dd') + ' + Contains relation from ' + INSTANCE);
    if (DRY_RUN) { counts.created++; }
    else {
      var o = new GlideRecord('cmdb_ci_orcl_options'); o.initialize();
      o.setValue('name', CI_NAME); o.setValue('machine_id', HOST); o.setValue('db_name', INSTANCE); o.setValue('host_name', HOST);
      o.setValue('option_name', 'dba_feature_usage_statistics'); o.setValue('option_query', '10g');
      o.setValue('col010', FEATURE); o.setValue('col050', 'true');
      o.setValue('col060', first.getDate().getByFormat('yyyy-MM-dd') + ' 00:00:00');
      o.setValue('col070', last.getDate().getByFormat('yyyy-MM-dd') + ' 00:00:00');
      o.setValue('comments', TAG);
      var oid = o.insert();
      if (!oid) { counts.failed++; log('FAIL option insert'); return; }
      var rel = new GlideRecord('cmdb_rel_ci'); rel.initialize();
      rel.setValue('parent', instId); rel.setValue('child', oid); rel.setValue('type', REL_CONTAINS);
      var rid = rel.insert();
      log('inserted option ' + oid + ' relation ' + rid);
      counts.created++;
    }
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

// VERIFY (read only): exactly one option row with this name, tagged, feature text set, and linked to ORCLPRB5 by Contains.
(function verify() {
  var op = new GlideRecord('cmdb_ci_orcl_options'); op.addQuery('name', CI_NAME); op.query();
  var n = op.getRowCount();
  var linked = false;
  if (n === 1 && op.next()) {
    var inst2 = new GlideRecord('cmdb_ci_db_ora_instance'); inst2.addQuery('name', INSTANCE); inst2.setLimit(1); inst2.query();
    var instSys = inst2.next() ? inst2.getUniqueValue() : '';
    var rr = new GlideRecord('cmdb_rel_ci'); rr.addQuery('child', op.getUniqueValue()); rr.addQuery('parent', instSys); rr.addQuery('type', REL_CONTAINS); rr.query();
    linked = rr.getRowCount() === 1;
    log('VERIFY row col010=' + op.getValue('col010') + ' tagged=' + (String(op.getValue('comments')).indexOf(BUILD_VERSION) > -1) + ' contains_rels=' + rr.getRowCount());
  }
  log('VERIFY option rows=' + n + ' (expected 1) linked=' + linked + ' -> ' + (n === 1 && linked ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
