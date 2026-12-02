// 103-sam-oracle-probe-diagnostics-model (server side): PROBE D-DIAG. Creates the software model "Oracle Database Diagnostics Pack"
// (cmdb_software_product_model, is_option true, database_option = the Diagnostics Pack option set), the same shape as the Multitenant
// model built for Probe E1 (script 95). Purpose: model-first test of whether the unlicensed Diagnostics Pack option row links to its model
// once a license exists (as Multitenant did in Probe E1e). Only user-entered fields are written: name, display_name, manufacturer, product,
// is_option, database_option, sw_product_type, comments. Nothing computed (no install_count, no result rows).
// Idempotent: looks up by name and option set; skips when the model exists. Output: syslog, messageSTARTSWITHSAMORAPROBE103.
// Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.
// Build tag: sam-oracle-probe-2026.11.10.3

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.10.3';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:D-DIAG';
var MODEL_NAME = 'Oracle Database Diagnostics Pack';
var OPTION_SET_SYS_ID = '252fa505674322007d59cbb35685ef4e';   // samp_oracle_option_set "Diagnostics Pack"
var MANUFACTURER_SYS_ID = '0c43d5e2c6112275000025158d32ba9b'; // core_company Oracle (as on the Multitenant model)
var PRODUCT_SYS_ID = 'db5d5c770b1722000725c84463673a55';      // samp_sw_product Database (as on the Multitenant model)

function log(m) { gs.info('SAMORAPROBE103 ' + m); }

(function run() {
  var c = { created: 0, updated: 0, skipped: 0, failed: 0 };
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);

  var existing = new GlideRecord('cmdb_software_product_model');
  existing.addQuery('name', MODEL_NAME);
  existing.setLimit(1); existing.query();
  if (existing.next()) { c.skipped++; log('SKIP model exists ' + existing.getUniqueValue()); }
  else {
    log((DRY_RUN ? 'would create' : 'create') + ' model "' + MODEL_NAME + '" is_option true database_option ' + OPTION_SET_SYS_ID + ' product ' + PRODUCT_SYS_ID + ' tag ' + TAG);
    if (DRY_RUN) c.created++;
    else {
      var m = new GlideRecord('cmdb_software_product_model');
      m.initialize();
      m.setValue('name', MODEL_NAME);
      m.setValue('display_name', MODEL_NAME);
      m.setValue('manufacturer', MANUFACTURER_SYS_ID);
      m.setValue('product', PRODUCT_SYS_ID);
      m.setValue('is_option', true);
      m.setValue('database_option', OPTION_SET_SYS_ID);
      m.setValue('sw_product_type', 'licensable');
      m.setValue('comments', TAG);
      var id = m.insert();
      if (id) { c.created++; log('created model ' + id); } else { c.failed++; log('FAIL insert'); }
    }
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + JSON.stringify(c));
})();
