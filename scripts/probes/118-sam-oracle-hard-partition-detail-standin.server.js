// 118-sam-oracle-hard-partition-detail-standin (server side): RUNG E, hard partitioning, second probe. Tests the GLAS DETAIL table
//   (cmdb_ci_ora_lms_detail, field partitioning_method) rather than the overview row that script 116 tested (no effect, reverted by 117).
//   STAND-IN, NOT THE REAL FLOW: the Oracle GLAS collector is not on this instance (see 110). One detail row for ORCLPRB6 (ITD-ORA-LNX06,
//   1 socket x 4 cores) with partitioning_method "Hard" (probe value; accepted value UNVERIFIED), tagged standin:oracle-glas-collector.
//   No relation is written (the overview stand-in rows have none either). Nothing else is written.
//   Reconciliations (two passes) and the reading are run by the operator through scripts/ui/sam-execute-job-ui.mjs.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORAPROBE118.
// Idempotent: found by name; an existing row is updated to the same values. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.5';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-HARD-DETAIL;standin:oracle-glas-collector';
var INSTANCE = 'ORCLPRB6';
var HOST = 'ITD-ORA-LNX06';
var VALUES = { db_name: INSTANCE, machine_id: HOST, host_name: HOST, version: '19.0.0.0', db_edition: 'Enterprise',
  partitioning_method: 'Hard', total_physical_cores: '4', sockets_populated_phys: '1', comments: TAG };

function log(m) { gs.info('SAMORAPROBE118 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' instance=' + INSTANCE);
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var d = new GlideRecord('cmdb_ci_ora_lms_detail');
  d.addQuery('name', INSTANCE); d.setLimit(1); d.query();
  if (d.next()) {
    log('existing detail row ' + d.getUniqueValue() + ' partitioning_method="' + (d.getValue('partitioning_method') || '') + '"');
    if (!DRY_RUN) { Object.keys(VALUES).forEach(function(k) { d.setValue(k, VALUES[k]); }); d.update(); }
    counts.updated++;
  } else {
    log((DRY_RUN ? 'would insert' : 'insert') + ' cmdb_ci_ora_lms_detail ' + INSTANCE + ' ' + JSON.stringify(VALUES));
    if (!DRY_RUN) {
      var n = new GlideRecord('cmdb_ci_ora_lms_detail'); n.initialize(); n.setValue('name', INSTANCE);
      Object.keys(VALUES).forEach(function(k) { n.setValue(k, VALUES[k]); });
      var id = n.insert();
      if (!id) { counts.failed++; log('FAIL insert'); return; }
      log('inserted ' + id);
    }
    counts.created++;
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var d = new GlideRecord('cmdb_ci_ora_lms_detail'); d.addQuery('name', INSTANCE); d.query();
  var rows = d.getRowCount();
  var ok = rows === 1 && d.next() && d.getValue('partitioning_method') === VALUES.partitioning_method;
  log('VERIFY detail rows for ' + INSTANCE + '=' + rows + ' (expected 1) partitioning_method="' + (d.getValue('partitioning_method') || '') + '" -> ' +
      (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
