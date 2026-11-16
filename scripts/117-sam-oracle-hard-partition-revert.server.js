// 117-sam-oracle-hard-partition-revert (server side): RUNG E. Reverts the ORCLPRB6 overview partitioning_method probe value set by script 116
//   ("Hard") back to its original empty state. No delete. Only partitioning_method on the existing stand-in row is written.
//   Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORAPROBE117.
//   Idempotent: skipped when the value is already empty. DRY_RUN defaults to true.

var DRY_RUN = true;
var INSTANCE = 'ORCLPRB6';
var VALUE = '';

function log(m) { gs.info('SAMORAPROBE117 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' instance=' + INSTANCE + ' revert partitioning_method to empty');
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var ov = new GlideRecord('cmdb_ci_ora_lms_overview');
  ov.addQuery('name', INSTANCE); ov.setLimit(1); ov.query();
  if (!ov.next()) { counts.failed++; log('FAIL overview row not found'); log('SUMMARY ' + JSON.stringify(counts)); return; }
  var cur = ov.getValue('partitioning_method') || '';
  if (cur === VALUE) { counts.skipped++; log('SKIP already empty'); }
  else {
    log((DRY_RUN ? 'would set' : 'set') + ' partitioning_method on ' + ov.getUniqueValue() + ' from "' + cur + '" to ""');
    if (!DRY_RUN) { ov.setValue('partitioning_method', VALUE); ov.update(); }
    counts.updated++;
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var ov = new GlideRecord('cmdb_ci_ora_lms_overview');
  ov.addQuery('name', INSTANCE); ov.setLimit(1); ov.query();
  var ok = ov.next() && (ov.getValue('partitioning_method') || '') === VALUE;
  log('VERIFY ' + INSTANCE + ' partitioning_method="' + (ov.getValue('partitioning_method') || '') + '" expected "" -> ' +
      (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
