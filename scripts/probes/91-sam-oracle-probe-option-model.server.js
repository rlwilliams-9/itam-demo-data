// 91-sam-oracle-probe-option-model (server side): PROBE D2. Creates the software model for ONE Oracle database option (Partitioning) the way a user does on the
//   Software Model form: publisher Oracle, product Database, is_option true, database_option = the option set row. Diagnostics Pack deliberately gets NO model (unlicensed-option contrast).
//   A user creates this record; no platform-computed field is written (the name is built by the platform business rule "Calculate software model name").
// Tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. Idempotent: skip if a model with is_option true and the same database_option exists.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE91.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.10';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var OPTION_NAME = 'Partitioning';
var PRODUCT_SYS_ID = 'db5d5c770b1722000725c84463673a55';       // samp_sw_product "Database" (Oracle)
var PUBLISHER_SYS_ID = '0c43d5e2c6112275000025158d32ba9b';     // core_company Oracle (same value the Enterprise model carries)

function log(m) { gs.info('SAMORAPROBE91 ' + m); }

(function run() {
  var os = new GlideRecord('samp_oracle_option_set'); os.addQuery('oracle_option', OPTION_NAME); os.setLimit(1); os.query();
  if (!os.next()) { log('stop: option "' + OPTION_NAME + '" not in samp_oracle_option_set'); return; }
  var ex = new GlideRecord('cmdb_software_product_model'); ex.addQuery('is_option', true); ex.addQuery('database_option', os.getUniqueValue()); ex.setLimit(1); ex.query();
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' option=' + OPTION_NAME + ' existing model=' + (ex.next() ? ex.getValue('display_name') : 'none'));
  if (ex.getRowCount() > 0) { log('skip: exists'); return; }
  if (DRY_RUN) { log('would insert model: manufacturer Oracle, product Database, is_option true, database_option ' + OPTION_NAME + ', comments ' + TAG); return; }
  var m = new GlideRecord('cmdb_software_product_model');
  m.initialize();
  m.setValue('manufacturer', PUBLISHER_SYS_ID);
  m.setValue('product', PRODUCT_SYS_ID);
  m.setValue('is_option', true);
  m.setValue('database_option', os.getUniqueValue());
  m.setValue('comments', TAG);
  var id = m.insert();
  log('insert sys_id=' + id);
  var v = new GlideRecord('cmdb_software_product_model'); if (v.get(id)) log('verify display_name=' + v.getValue('display_name') + ' is_option=' + v.getValue('is_option') + ' database_option=' + v.getDisplayValue('database_option') + ' edition=' + v.getValue('edition'));
})();
