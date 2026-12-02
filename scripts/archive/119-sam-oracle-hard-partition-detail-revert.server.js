// 119-sam-oracle-hard-partition-detail-revert (server side): RUNG E. Reverts partitioning_method on the ORCLPRB6 GLAS DETAIL stand-in row
//   (written by script 118, value "Hard") back to empty. The row is kept (no delete). Only partitioning_method is written.
//   Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORAPROBE119.
//   Idempotent: skipped when already empty. DRY_RUN defaults to true.

var DRY_RUN = true;
var INSTANCE = 'ORCLPRB6';
var VALUE = '';

function log(m) { gs.info('SAMORAPROBE119 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' instance=' + INSTANCE + ' detail row partitioning_method -> empty');
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var d = new GlideRecord('cmdb_ci_ora_lms_detail');
  d.addQuery('name', INSTANCE); d.setLimit(1); d.query();
  if (!d.next()) { counts.failed++; log('FAIL detail row not found'); log('SUMMARY ' + JSON.stringify(counts)); return; }
  var cur = d.getValue('partitioning_method') || '';
  if (cur === VALUE) { counts.skipped++; log('SKIP already empty'); }
  else {
    log((DRY_RUN ? 'would set' : 'set') + ' partitioning_method on ' + d.getUniqueValue() + ' from "' + cur + '" to ""');
    if (!DRY_RUN) { d.setValue('partitioning_method', VALUE); d.update(); }
    counts.updated++;
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var d = new GlideRecord('cmdb_ci_ora_lms_detail'); d.addQuery('name', INSTANCE); d.query();
  var rows = d.getRowCount();
  var ok = rows === 1 && d.next() && (d.getValue('partitioning_method') || '') === VALUE;
  log('VERIFY detail rows=' + rows + ' partitioning_method="' + (d.getValue('partitioning_method') || '') + '" -> ' +
      (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
