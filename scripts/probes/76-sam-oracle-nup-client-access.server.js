// 76-sam-oracle-nup-client-access (server side): PROBE B (Named User Plus). Creates the raw client access rows an admin or integration
// supplies for an Oracle database: one samp_sw_client_access row per named user, on the probe instance ORCLPRB1, model "Oracle Database
// Enterprise". Nothing computed is written (unlicensed_client_access, is_reconciled and result links are left to reconciliation).
// Prerequisite: probe A (script 75 + reference/flows/SAM_Oracle_stage_ladder.md) and a Named User Plus entitlement on the same model
// (scripts/ui/sam-create-entitlement-ui.mjs "Oracle Database Enterprise" "Named User Plus" ...).
// Idempotent: natural key = name (ORA-NUP-USER-nn) + application. Re-run adds only missing rows. Tagged in `source` (no comments field).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORANUP.
// DRY_RUN defaults to true. Set false only on rlwap4 and only when the user has said so.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.2';
var SOURCE = 'itam-demo-data;build:' + BUILD_VERSION;
var USER_COUNT = 30;
var CLIENT_TYPE = 'authorized_user';           // choice list is CAL-style; closest to Oracle NUP "authorized user" (UNVERIFIED for Oracle)
var INSTANCE_NAME = 'ORCLPRB1';
var MODEL_DISPLAY = 'Oracle Database Enterprise';

function log(m) { gs.info('SAMORANUP ' + m); }

(function run() {
  var inst = new GlideRecord('cmdb_ci_db_ora_instance');
  inst.addQuery('name', INSTANCE_NAME); inst.setLimit(1); inst.query();
  var model = new GlideRecord('cmdb_software_product_model');
  model.addQuery('display_name', MODEL_DISPLAY); model.setLimit(1); model.query();
  if (!inst.next() || !model.next()) { log('FAIL prerequisite missing: instance=' + INSTANCE_NAME + ' model=' + MODEL_DISPLAY); return; }

  var created = 0, skipped = 0;
  for (var n = 1; n <= USER_COUNT; n++) {
    var name = 'ORA-NUP-USER-' + (n < 10 ? '0' + n : n);
    var ex = new GlideRecord('samp_sw_client_access');
    ex.addQuery('name', name); ex.addQuery('application', inst.getUniqueValue()); ex.setLimit(1); ex.query();
    if (ex.next()) { skipped++; continue; }
    if (DRY_RUN) { log('would create ' + name); created++; continue; }
    var gr = new GlideRecord('samp_sw_client_access');
    gr.initialize();
    gr.setValue('name', name);
    gr.setValue('type', CLIENT_TYPE);
    gr.setValue('count', 1);
    gr.setValue('application', inst.getUniqueValue());
    gr.setValue('software_model', model.getUniqueValue());
    gr.setValue('source', SOURCE);
    if (gr.insert()) created++; else log('FAIL insert ' + name);
  }
  var total = new GlideAggregate('samp_sw_client_access');
  total.addQuery('source', 'STARTSWITH', 'itam-demo-data;build:sam-oracle-probe');
  total.addAggregate('COUNT'); total.query();
  var have = total.next() ? total.getAggregate('COUNT') : '0';
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'created=' + created + ' skipped=' + skipped + ' verify: tagged rows on instance=' + have + ' expected=' + USER_COUNT);
})();
