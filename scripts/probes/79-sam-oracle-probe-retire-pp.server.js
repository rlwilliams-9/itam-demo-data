// 79-sam-oracle-probe-retire-pp (server side): PROBE C option 1. Sets the Per Processor probe license (comments probe:O1) to a target
// install_status so only the Named User Plus license applies; run again with 1 to restore. Reversible; nothing is deleted.
// Status is a field a user edits on the license form (Retired = 7, In use = 1); reconciliation is run separately afterwards.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPP79.
// DRY_RUN defaults to true. Set false only on rlwap4 and only when the user has said so.

var DRY_RUN = true;
var TARGET_STATUS = '7';   // '7' retire, '1' restore
var TAG = 'probe:O1';

function log(m) { gs.info('SAMORAPP79 ' + m); }

(function run() {
  var updated = 0, skipped = 0, failed = 0;
  var lic = new GlideRecord('alm_license');
  lic.addQuery('comments', 'CONTAINS', TAG);
  lic.addQuery('comments', 'CONTAINS', 'build:sam-oracle-probe-2026.11.06.1');
  lic.query();
  while (lic.next()) {
    if (lic.getValue('install_status') === TARGET_STATUS) { skipped++; continue; }
    log((DRY_RUN ? 'would set ' : 'setting ') + lic.getUniqueValue() + ' install_status ' + lic.getValue('install_status') + ' -> ' + TARGET_STATUS);
    if (DRY_RUN) { updated++; continue; }
    lic.setValue('install_status', TARGET_STATUS);
    if (lic.update()) updated++; else failed++;
  }
  var v = new GlideRecord('alm_license');
  v.addQuery('comments', 'CONTAINS', TAG); v.query();
  var now = v.next() ? v.getValue('install_status') : 'none';
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'updated=' + updated + ' skipped=' + skipped + ' failed=' + failed + ' verify: install_status=' + now + ' expected(after live)=' + TARGET_STATUS);
})();
