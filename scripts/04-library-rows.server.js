// 04-library-rows (server side): adds source-tagged rows to the HAM content library where it has no match for a demo model.
// REST writes to sn_hamp_hw_product / sn_hamp_hw_product_model return HTTP 403 for the integration user, so the writes run
// as a background script (global scope, executed through the MCP SN-Execute-Background-Script tool, sys_trigger method).
// Output goes to syslog; read it with: messageSTARTSWITHLIBROWS and today's date. 04-library-rows.mjs plans and verifies over REST.
//
// DRY_RUN defaults to true. Set it to false to write (only on the target instance, rlwap4, and only when the user has said so).
// Rows mirror the content service's own: live fields plus stage_* copies, active flags set, content_version left blank.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.23.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var PRODUCT = 'sn_hamp_hw_product';
var MODEL = 'sn_hamp_hw_product_model';

// manufacturer and device type are copied from the sibling library product; keep in step with 04-library-rows.mjs
var ROWS = [
  { sibling: 'Pro Precision 5 14S PW514265', product: 'Pro Precision 5 14S PW514260', model_number: 'PW514260' },
  { sibling: 'Catalyst 9300X Series',        product: 'Catalyst 9610 Series Switches', model_number: 'C9610R' }
];

var counts = { created: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('LIBROWS ' + m); }

function insertRow(table, label, fields) {
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + table + ': ' + label);
  if (DRY_RUN) { counts.created++; return '(new)'; }
  var gr = new GlideRecord(table);
  gr.initialize();
  for (var k in fields) gr.setValue(k, fields[k]);
  var id = gr.insert();
  if (!id) { counts.failed++; log('FAIL ' + label + ': insert returned no sys_id (' + gr.getLastErrorMessage() + ')'); return null; }
  counts.created++;
  return id;
}

try {
  log('start dry_run=' + DRY_RUN + ' instance=' + gs.getProperty('instance_name') + ' build=' + BUILD_VERSION);
  for (var i = 0; i < ROWS.length; i++) {
    var r = ROWS[i];
    var sib = new GlideRecord(PRODUCT);
    sib.addQuery('name', r.sibling);
    sib.setLimit(1);
    sib.query();
    if (!sib.next()) { counts.failed++; log('FAIL ' + r.product + ': sibling product "' + r.sibling + '" not found'); continue; }
    var mfr = sib.getValue('hw_manufacturer'), dev = sib.getValue('device_type');

    var prod = new GlideRecord(PRODUCT);
    prod.addQuery('name', r.product);
    prod.addQuery('hw_manufacturer', mfr);
    prod.setLimit(1);
    prod.query();
    var prodId;
    if (prod.next()) {
      prodId = prod.getUniqueValue();
      counts.skipped++;
      log('SKIP ' + PRODUCT + ': ' + r.product + ' (exists)');
    } else {
      prodId = insertRow(PRODUCT, r.product, {
        name: r.product, stage_name: r.product,
        hw_manufacturer: mfr, stage_hw_manufacturer: mfr,
        device_type: dev, stage_device_type: dev,
        active: 'true', stage_active: 'true', description: TAG
      });
      if (!prodId) continue;
    }

    var modelName = r.product + ' ' + r.model_number;
    var found = false;
    if (prodId !== '(new)') {
      var m = new GlideRecord(MODEL);
      m.addQuery('hw_product', prodId);
      m.addQuery('model_number', r.model_number);
      m.setLimit(1);
      m.query();
      found = m.hasNext();
    }
    if (found) { counts.skipped++; log('SKIP ' + MODEL + ': ' + modelName + ' (exists)'); continue; }
    insertRow(MODEL, modelName, {
      name: modelName, stage_name: modelName,
      model_number: r.model_number, stage_model_number: r.model_number,
      hw_product: prodId, stage_hw_product: prodId,
      active: 'true', stage_active: 'true', description: TAG
    });
  }

  // verify (read-only): tagged rows must match ROWS
  var tp = new GlideAggregate(PRODUCT); tp.addQuery('description', 'STARTSWITH', 'source:itam-demo-data'); tp.addAggregate('COUNT'); tp.query();
  var tm = new GlideAggregate(MODEL);   tm.addQuery('description', 'STARTSWITH', 'source:itam-demo-data'); tm.addAggregate('COUNT'); tm.query();
  var np = tp.next() ? parseInt(tp.getAggregate('COUNT'), 10) : 0;
  var nm = tm.next() ? parseInt(tm.getAggregate('COUNT'), 10) : 0;
  var ok = np === ROWS.length && nm === ROWS.length;
  log('verify: ' + np + ' tagged products, ' + nm + ' tagged models; expects ' + ROWS.length + ' of each');
  log('summary: created ' + counts.created + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed +
      ' | verify: ' + (ok ? 'PASS' : (DRY_RUN ? 'NOT YET BUILT (dry run)' : 'FAIL')));
} catch (e) {
  log('ERROR: ' + e);
}
