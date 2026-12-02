// 82-sam-oracle-probe-set-license-status (server side): generalised form of script 79. Sets the probe license(s) whose comments contain
// TAG to TARGET_STATUS ('7' Retired, '1' In use) so a probe can isolate one metric per model. Reversible; nothing is deleted.
// Status is a field a user edits on the license form; reconciliation is run separately afterwards.
// Probe tags: probe:O1 (Enterprise Per Processor), probe:O2-NUP (Enterprise NUP), probe:O3-NUP (Standard NUP), probe:O4-PP-STD (Standard Per Processor).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPP82.
// DRY_RUN defaults to true. Set false only on rlwap4 and only when the user has said so.

var DRY_RUN = true;
var TARGET_STATUS = '7';
var TAG = 'probe:O3-NUP';
var BUILD_PREFIX = 'source:itam-demo-data';

function log(m) { gs.info('SAMORAPP82 ' + m); }

(function run() {
  var updated = 0, skipped = 0, failed = 0;
  var lic = new GlideRecord('alm_license');
  lic.addQuery('comments', 'CONTAINS', TAG);
  lic.addQuery('comments', 'STARTSWITH', BUILD_PREFIX);
  lic.query();
  while (lic.next()) {
    if (lic.getValue('install_status') === TARGET_STATUS) { skipped++; continue; }
    log((DRY_RUN ? 'would set ' : 'setting ') + lic.getUniqueValue() + ' ' + TAG + ' install_status ' + lic.getValue('install_status') + ' -> ' + TARGET_STATUS);
    if (DRY_RUN) { updated++; continue; }
    lic.setValue('install_status', TARGET_STATUS);
    if (lic.update()) updated++; else failed++;
  }
  var v = new GlideRecord('alm_license');
  v.addQuery('comments', 'CONTAINS', TAG); v.query();
  var now = v.next() ? v.getValue('install_status') : 'none';
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + TAG + ' updated=' + updated + ' skipped=' + skipped + ' failed=' + failed + ' verify: install_status=' + now + ' expected(after live)=' + TARGET_STATUS);
})();
