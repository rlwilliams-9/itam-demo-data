// 83-sam-oracle-nup-ee-counts (server side): PROBE step 2. Sets the 30 Enterprise client access rows ORA-NUP-USER-nn to type
// user_device_cal and `count` = ROW_COUNT each (30 x 8 = 240 > the 200 minimum), so the Named User Plus count can be read above the minimum.
// Only the raw client access inputs an admin supplies are written; consumed/needed are computed by reconciliation. Reversible: run again with
// CLIENT_TYPE 'user_cal' and ROW_COUNT 1 to restore the previous state (row 01 was count 1, type user_cal).
// Idempotent: rows located by name; already-matching rows are skipped. Output: syslog, messageSTARTSWITHSAMORAPP83.
// Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.

var DRY_RUN = true;
var CLIENT_TYPE = 'user_device_cal';
var ROW_COUNT = 8;
var EXPECTED_ROWS = 30;
function log(m) { gs.info('SAMORAPP83 ' + m); }

(function run() {
  var updated = 0, skipped = 0, failed = 0;
  var gr = new GlideRecord('samp_sw_client_access');
  gr.addQuery('name', 'STARTSWITH', 'ORA-NUP-USER-');
  gr.query();
  while (gr.next()) {
    if (gr.getValue('type') === CLIENT_TYPE && parseInt(gr.getValue('count'), 10) === ROW_COUNT) { skipped++; continue; }
    log((DRY_RUN ? 'would set ' : 'set ') + gr.getValue('name') + ' type ' + gr.getValue('type') + '/' + gr.getValue('count') + ' -> ' + CLIENT_TYPE + '/' + ROW_COUNT);
    if (DRY_RUN) { updated++; continue; }
    gr.setValue('type', CLIENT_TYPE); gr.setValue('count', ROW_COUNT);
    if (gr.update()) updated++; else failed++;
  }
  var agg = new GlideAggregate('samp_sw_client_access');
  agg.addQuery('name', 'STARTSWITH', 'ORA-NUP-USER-'); agg.addQuery('type', CLIENT_TYPE); agg.addQuery('count', ROW_COUNT);
  agg.addAggregate('COUNT'); agg.query();
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'updated=' + updated + ' skipped=' + skipped + ' failed=' + failed + ' verify rows matching=' + (agg.next() ? agg.getAggregate('COUNT') : 0) + ' expected(after live)=' + EXPECTED_ROWS);
})();
