// 12-stock-rules (server side): creates the stock rules (alm_stock_rule) for the stocked demo models in Southern California
// Warehouse. REST cannot do it (POST returns HTTP 403, found 2026-10-27), so this runs as a background script, global scope,
// through the MCP SN-Execute-Background-Script tool (sys_trigger method). Output goes to syslog; read it with
// messageSTARTSWITHSTOCKRULES and an absolute sys_created_on filter. 12-stockroom-models-rules.mjs verifies over REST.
//
// Rules have no free-text field for the source tag, so a rule is found and owned through the tagged model plus the stockroom
// (reference/instance-notes/source_tag_convention.md). ES5 only: no const, arrow functions or template literals.
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write (only on the target instance, rlwap4,
// and only when the user has said so). Re-running is safe: a rule that already matches is skipped.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.27.4';
var SOURCE_PREFIX = 'source:itam-demo-data';
var STOCKROOM = 'Southern California Warehouse';
// Restock from another stockroom, not a vendor: the platform rule "Managed Stockroom for Vendor" aborts a vendor rule unless the
// stockroom has a manager with an email, and this stockroom has none (found 2026-10-27). Stock stockroom data is left alone.
var RESTOCK_FROM = 'San Diego South Warehouse';
var RULES = [
  { manufacturer: 'Dell Inc.', model_number: 'PC14250',    threshold: 5, order_size: 10 },
  { manufacturer: 'Apple',     model_number: 'MBA13-M4',   threshold: 3, order_size: 6 },
  { manufacturer: 'Apple',     model_number: 'MACMINI-M4', threshold: 8, order_size: 10 },
  { manufacturer: 'Dell Inc.', model_number: 'LAT-7450',   threshold: 4, order_size: 8 },
  { manufacturer: 'Cisco',     model_number: 'CW9172I',    threshold: 5, order_size: 8 }
];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('STOCKRULES ' + m); }

function one(table, field, value) {
  var gr = new GlideRecord(table);
  gr.addQuery(field, value);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}

function taggedModel(manufacturer, modelNumber) {
  var gr = new GlideRecord('cmdb_hardware_product_model');
  gr.addQuery('model_number', modelNumber);
  gr.addQuery('manufacturer.name', manufacturer);
  gr.addQuery('description', 'STARTSWITH', SOURCE_PREFIX);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}

log('start build ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
var room = one('alm_stockroom', 'name', STOCKROOM);
var parent = one('alm_stockroom', 'name', RESTOCK_FROM);
if (!room || !parent) {
  log('FAIL stockroom not found: ' + (room ? RESTOCK_FROM : STOCKROOM));
} else {
  for (var i = 0; i < RULES.length; i++) {
    var r = RULES[i];
    var label = STOCKROOM + ' / ' + r.model_number;
    var model = taggedModel(r.manufacturer, r.model_number);
    if (!model) { counts.failed++; log('FAIL ' + label + ': tagged model not found'); continue; }

    var rule = new GlideRecord('alm_stock_rule');
    rule.addQuery('stockroom', room.getUniqueValue());
    rule.addQuery('model', model.getUniqueValue());
    rule.setLimit(1);
    rule.query();
    var found = rule.next();
    var current = found
      && String(rule.getValue('threshold')) === String(r.threshold)
      && String(rule.getValue('order_size')) === String(r.order_size)
      && rule.getValue('restocking_option') === 'stockroom'
      && rule.getValue('parent_stockroom') === parent.getUniqueValue()
      && String(rule.getValue('active')) === '1';
    if (current) { counts.skipped++; log('SKIP ' + label + ': already current'); continue; }

    log((DRY_RUN ? 'WOULD ' : '') + (found ? 'UPDATE ' : 'CREATE ') + label + ' (threshold ' + r.threshold + ', order ' + r.order_size + ', from ' + RESTOCK_FROM + ')');
    if (DRY_RUN) { if (found) { counts.updated++; } else { counts.created++; } continue; }
    if (!found) { rule.initialize(); rule.setValue('stockroom', room.getUniqueValue()); rule.setValue('model', model.getUniqueValue()); }
    rule.setValue('threshold', r.threshold);
    rule.setValue('order_size', r.order_size);
    rule.setValue('restocking_option', 'stockroom');
    rule.setValue('parent_stockroom', parent.getUniqueValue());
    rule.setValue('active', true);
    var id = found ? rule.update() : rule.insert();
    if (id) { if (found) { counts.updated++; } else { counts.created++; } log('OK ' + label + ' ' + id); }
    else { counts.failed++; log('FAIL ' + label + ': ' + rule.getLastErrorMessage()); }
  }
}
log('summary created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
