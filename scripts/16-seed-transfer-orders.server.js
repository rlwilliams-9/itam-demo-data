// 16-seed-transfer-orders (server side): seeds the transfer orders for the stockroom demo and requests each one, nothing more.
// An order is inserted as a draft with one line per stocked asset (a hardware line must name its asset: rule "Validate TOL and
// check availibility"), then moved draft -> requested with the platform's own TransferOrderStageHandler.pushStageFromTO, the call
// behind the request action (the classic form has no button for an existing draft). The transfer order flows then create the line
// tasks themselves.
//
// NOTHING IS SEEDED AT A LATER STAGE. Everything after requested is done by closing the line tasks in the UI (scripts/ui/):
//   Ready for fulfillment (closes -> requested), Prepare for shipment (-> shipment preparation), Ship (needs tracking number and ship
//   date; the platform then creates the shipment and moves the line to in transit), Receive (-> received, assets move to the
//   receiving stockroom, the shipment is delivered with a receive date). An earlier version pushed lines straight to shipment
//   preparation with this handler; the tasks stayed open, which the real flow never does, so that was dropped.
//
// Orders: two restocks from San Diego South Warehouse to Southern California Warehouse (the stock rules' source) and one transfer
// out of Southern California Warehouse. Rows are found by tracking number ITD-TRK-<key> on the lines (set when the Ship task is
// closed; also written at insert so a re-run before shipping finds them) and never re-created. Dates are offsets from the run.
// Background script, global scope, run through the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHSEEDTO.
// ES5 only.
//
// DRY_RUN defaults to true: it only reads and logs. Set it to false to write.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.27.8';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var SOURCE_PREFIX = 'source:itam-demo-data';
// from/to default to the restock route; a seed can override them.
var FROM = 'San Diego South Warehouse';
var TO = 'Southern California Warehouse';
var SEEDS = [
  { key: 'RESTOCK-MACMINI', manufacturer: 'Apple', model_number: 'MACMINI-M4', qty: 4, off: -1 },
  { key: 'RESTOCK-CW9172I', manufacturer: 'Cisco', model_number: 'CW9172I',    qty: 3, off: 0 },
  { key: 'OUT-DELLPRO14',   manufacturer: 'Dell Inc.', model_number: 'PC14250', qty: 3, off: 0, from: 'Southern California Warehouse', to: 'San Diego North - Pickup/Dropoff' }
];

var counts = { created: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SEEDTO ' + m); }
function one(table, field, value) {
  var gr = new GlideRecord(table);
  gr.addQuery(field, value);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}
function dt(offDays, hour) {
  var g = new GlideDateTime();
  g.addDaysUTC(offDays);
  g.setValue(g.getDate().getValue() + ' ' + (hour < 10 ? '0' : '') + hour + ':00:00');
  return g;
}

log('start build ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
for (var i = 0; i < SEEDS.length; i++) {
  var s = SEEDS[i];
  var tracking = 'ITD-TRK-' + s.key;
  var fromRoom = one('alm_stockroom', 'name', s.from || FROM);
  var toRoom = one('alm_stockroom', 'name', s.to || TO);
  var label = s.key + ' ' + (s.from || FROM) + ' -> ' + (s.to || TO) + ' ' + s.qty + ' x ' + s.model_number;
  if (!fromRoom || !toRoom) { counts.failed++; log('FAIL ' + label + ': stockroom not found'); continue; }
  if (one('alm_transfer_order_line', 'tracking_number', tracking)) { counts.skipped++; log('SKIP ' + label + ': exists'); continue; }
  var model = new GlideRecord('cmdb_hardware_product_model');
  model.addQuery('model_number', s.model_number);
  model.addQuery('manufacturer.name', s.manufacturer);
  model.addQuery('description', 'STARTSWITH', SOURCE_PREFIX);
  model.setLimit(1);
  model.query();
  if (!model.next()) { counts.failed++; log('FAIL ' + label + ': tagged model not found'); continue; }
  var assets = [];
  var ag = new GlideRecord('alm_hardware');
  ag.addQuery('stockroom', fromRoom.getUniqueValue());
  ag.addQuery('model', model.getUniqueValue());
  ag.addQuery('install_status', '6');
  ag.addQuery('substatus', 'available');
  ag.addQuery('comments', 'STARTSWITH', SOURCE_PREFIX);
  ag.orderBy('asset_tag');
  ag.setLimit(s.qty);
  ag.query();
  while (ag.next()) { assets.push(ag.getUniqueValue()); }
  if (assets.length < s.qty) { counts.failed++; log('FAIL ' + label + ': only ' + assets.length + ' available demo assets in ' + (s.from || FROM)); continue; }
  log((DRY_RUN ? 'WOULD ' : '') + 'CREATE ' + label + ' requested date ' + dt(s.off, 10).getValue() + ', then request it');
  if (DRY_RUN) { counts.created++; continue; }

  var to = new GlideRecord('alm_transfer_order');
  to.initialize();
  to.setValue('from_stockroom', fromRoom.getUniqueValue());
  to.setValue('to_stockroom', toRoom.getUniqueValue());
  to.setValue('requested_date', dt(s.off, 10).getValue());
  var toId = to.insert();
  if (!toId) { counts.failed++; log('FAIL ' + label + ': header insert failed'); continue; }
  var ok = true;
  for (var n = 0; n < assets.length && ok; n++) {
    var tl = new GlideRecord('alm_transfer_order_line');
    tl.initialize();
    tl.setValue('transfer_order', toId);
    tl.setValue('model', model.getUniqueValue());
    tl.setValue('asset', assets[n]);
    tl.setValue('quantity_requested', 1);
    tl.setValue('from_stockroom', fromRoom.getUniqueValue());
    tl.setValue('to_stockroom', toRoom.getUniqueValue());
    tl.setValue('tracking_number', tracking);
    if (!tl.insert()) { ok = false; log('FAIL ' + label + ' line ' + (n + 1) + ': ' + tl.getLastErrorMessage()); }
  }
  if (!ok) { counts.failed++; continue; }
  var cur = new GlideRecord('alm_transfer_order');
  cur.get(toId);
  new TransferOrderStageHandler().pushStageFromTO(cur, 'requested');
  var after = new GlideRecord('alm_transfer_order');
  after.get(toId);
  log(after.getValue('number') + ' ' + s.key + ' stage ' + after.getValue('stage') + ' (next: close its line tasks in the UI)');
  counts.created++;
}
log('summary created ' + counts.created + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
