// 81-sam-oracle-probe-host2-nup (server side): PROBE option 3, part 2. Tags the Named User Plus license created in the UI on model
//   "Oracle Database Standard" (the form has no comments field) and creates the raw client access rows an admin supplies for instance
//   ORCLPRB2: USER_COUNT rows ORA-NUP2-USER-nn, type user_cal, application = the instance CI. Nothing computed is written.
// Prerequisite: script 80, Connections + dedupe jobs, model stamp, license created with scripts/ui/sam-create-entitlement-ui.mjs.
// Idempotent: license located by model + metric; rows by name + application. Output: syslog, messageSTARTSWITHSAMORANUP2.
// Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.3';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:O3-NUP';
var USER_COUNT = 10;
var CLIENT_TYPE = 'user_cal';
var INSTANCE_NAME = 'ORCLPRB2';
var MODEL_DISPLAY = 'Oracle Database Standard';
function log(m) { gs.info('SAMORANUP2 ' + m); }

(function run() {
  var inst = new GlideRecord('cmdb_ci_db_ora_instance'); inst.addQuery('name', INSTANCE_NAME); inst.setLimit(1); inst.query();
  var model = new GlideRecord('cmdb_software_product_model'); model.addQuery('display_name', MODEL_DISPLAY); model.setLimit(1); model.query();
  if (!inst.next() || !model.next()) { log('FAIL prerequisite missing'); return; }
  var lic = new GlideRecord('alm_license'); lic.addQuery('model', model.getUniqueValue()); lic.addQuery('install_status', '1'); lic.query();
  var tagged = 0;
  while (lic.next()) {
    if ((lic.getValue('comments') || '').indexOf('probe:O3-NUP') > -1) continue;
    log((DRY_RUN ? 'would tag ' : 'tag ') + 'license ' + lic.getUniqueValue() + ' metric ' + lic.getDisplayValue('metric'));
    if (!DRY_RUN) { lic.setValue('comments', TAG); lic.update(); }
    tagged++;
  }
  var created = 0, skipped = 0;
  for (var n = 1; n <= USER_COUNT; n++) {
    var name = 'ORA-NUP2-USER-' + (n < 10 ? '0' + n : n);
    var ex = new GlideRecord('samp_sw_client_access'); ex.addQuery('name', name); ex.addQuery('application', inst.getUniqueValue()); ex.setLimit(1); ex.query();
    if (ex.next()) { skipped++; continue; }
    if (DRY_RUN) { created++; continue; }
    var gr = new GlideRecord('samp_sw_client_access'); gr.initialize();
    gr.setValue('name', name); gr.setValue('type', CLIENT_TYPE); gr.setValue('count', 1);
    gr.setValue('application', inst.getUniqueValue()); gr.setValue('software_model', model.getUniqueValue());
    gr.setValue('source', 'itam-demo-data;build:' + BUILD_VERSION);
    if (gr.insert()) created++; else log('FAIL insert ' + name);
  }
  var agg = new GlideAggregate('samp_sw_client_access'); agg.addQuery('name', 'STARTSWITH', 'ORA-NUP2-USER'); agg.addAggregate('COUNT'); agg.query();
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'license tagged=' + tagged + ' rows created=' + created + ' skipped=' + skipped + ' verify rows=' + (agg.next() ? agg.getAggregate('COUNT') : 0) + ' expected=' + USER_COUNT);
})();
