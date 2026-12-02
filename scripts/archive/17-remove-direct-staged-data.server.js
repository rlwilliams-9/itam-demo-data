// 17-remove-direct-staged-data (server side): removes the demo rows script 14 wrote without going through the platform's flow,
// at the user's request and confirmation (2026-10-27): "delete the data you created that has not gone through the proper workflow".
//   - transfer orders TO0010006 (stage written as in_transit) and TO0010007 (delivered), with their lines and the open first-stage
//     tasks the flows created when the stage was written
//   - shipments SHP0001001-4 (inserted directly: no linked assets, no order; two "inbound" ones tied to no transfer)
//   - the four assets those lines reserved are released back to available
// Kept on purpose: TO0010005 (a real draft), TO0010008 and TO0010009 (created and advanced through the stage handler and flows),
// the audits, stock rules, assets and stockroom settings. Replacements are built through the real flow by a later script.
// Background script, global scope, run through the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHREMOVEDIRECT.
//
// Guards: exact order numbers and tracking numbers, stage must still be the directly written one, every line must carry the demo
// tracking number, and the order must have no tasks. Anything else is skipped and logged. Re-running finds nothing. ES5 only.
//
// DRY_RUN defaults to true: it only reads and logs. Set it to false to delete.

var DRY_RUN = true;
var ORDERS = [
  { number: 'TO0010006', stage: 'in_transit', tracking: 'ITD-TRK-TRANSIT' },
  { number: 'TO0010007', stage: 'delivered',  tracking: 'ITD-TRK-DELIVERED' }
];
var SHIPMENTS = ['ITD-TRK-TRANSIT', 'ITD-TRK-DELIVERED', 'ITD-TRK-IN-MACMINI', 'ITD-TRK-IN-CW9172I'];
var counts = { deleted: 0, released: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('REMOVEDIRECT ' + m); }

log('start DRY_RUN=' + DRY_RUN);
var assetIds = [];
for (var i = 0; i < ORDERS.length; i++) {
  var o = ORDERS[i];
  var to = new GlideRecord('alm_transfer_order');
  to.addQuery('number', o.number);
  to.setLimit(1);
  to.query();
  if (!to.next()) { counts.skipped++; log('SKIP ' + o.number + ': not found'); continue; }
  if (to.getValue('stage') !== o.stage) { counts.skipped++; log('SKIP ' + o.number + ': stage is ' + to.getValue('stage') + ', not the directly written ' + o.stage); continue; }
  // Writing the stage directly started the flows, which created only the first-stage task ("Ready for fulfillment", still open).
  // An order that really progressed has closed tasks. Any task that is closed or past stage requested means it went through the flow.
  var tasks = new GlideRecord('alm_transfer_order_line_task');
  tasks.addQuery('transfer_order_line.transfer_order', to.getUniqueValue());
  tasks.query();
  var taskIds = [];
  var progressed = false;
  while (tasks.next()) {
    taskIds.push(tasks.getUniqueValue());
    if (tasks.getValue('state') !== '1' || tasks.getValue('stage') !== 'requested') { progressed = true; }
  }
  if (progressed) { counts.skipped++; log('SKIP ' + o.number + ': has closed tasks or tasks past requested, so it went through the flow'); continue; }
  var lines = new GlideRecord('alm_transfer_order_line');
  lines.addQuery('transfer_order', to.getUniqueValue());
  lines.query();
  var lineIds = [];
  var clean = true;
  while (lines.next()) {
    if (lines.getValue('tracking_number') !== o.tracking) { clean = false; }
    lineIds.push(lines.getUniqueValue());
    if (lines.getValue('asset')) { assetIds.push(lines.getValue('asset')); }
  }
  if (!clean) { counts.skipped++; log('SKIP ' + o.number + ': a line does not carry ' + o.tracking); continue; }
  log((DRY_RUN ? 'WOULD DELETE ' : 'DELETE ') + o.number + ' (' + o.stage + ') with ' + lineIds.length + ' lines and ' + taskIds.length + ' open tasks');
  if (DRY_RUN) { counts.deleted++; continue; }
  var failed = false;
  for (var t = 0; t < taskIds.length; t++) {
    var tg = new GlideRecord('alm_transfer_order_line_task');
    if (tg.get(taskIds[t]) && !tg.deleteRecord()) { failed = true; log('FAIL task ' + tg.getValue('number') + ': ' + tg.getLastErrorMessage()); }
  }
  for (var j = 0; j < lineIds.length; j++) {
    var l = new GlideRecord('alm_transfer_order_line');
    if (l.get(lineIds[j]) && !l.deleteRecord()) { failed = true; log('FAIL line ' + l.getValue('number') + ': ' + l.getLastErrorMessage()); }
  }
  if (!failed && to.deleteRecord()) { counts.deleted++; log('OK ' + o.number + ' deleted'); }
  else { counts.failed++; log('FAIL ' + o.number + ': ' + (failed ? 'a line was not deleted' : to.getLastErrorMessage())); }
}

for (var s = 0; s < SHIPMENTS.length; s++) {
  var sh = new GlideRecord('sn_itam_common_shipment');
  sh.addQuery('tracking_number', SHIPMENTS[s]);
  sh.setLimit(1);
  sh.query();
  if (!sh.next()) { counts.skipped++; log('SKIP shipment ' + SHIPMENTS[s] + ': not found'); continue; }
  var m2m = new GlideAggregate('sn_itam_common_m2m_shipment_asset');
  m2m.addQuery('shipment', sh.getUniqueValue());
  m2m.addAggregate('COUNT');
  m2m.query();
  if (m2m.next() && parseInt(m2m.getAggregate('COUNT'), 10) > 0) { counts.skipped++; log('SKIP shipment ' + SHIPMENTS[s] + ': has linked assets, so it went through the flow'); continue; }
  log((DRY_RUN ? 'WOULD DELETE ' : 'DELETE ') + 'shipment ' + sh.getValue('shipment_number') + ' ' + SHIPMENTS[s]);
  if (DRY_RUN) { counts.deleted++; continue; }
  if (sh.deleteRecord()) { counts.deleted++; log('OK shipment ' + SHIPMENTS[s] + ' deleted'); } else { counts.failed++; log('FAIL shipment ' + SHIPMENTS[s] + ': ' + sh.getLastErrorMessage()); }
}

// Release the assets the deleted lines had reserved, unless another open line still holds them.
for (var a = 0; a < assetIds.length; a++) {
  var as = new GlideRecord('alm_hardware');
  if (!as.get(assetIds[a])) { continue; }
  var open = new GlideAggregate('alm_transfer_order_line');
  open.addQuery('asset', assetIds[a]);
  open.addAggregate('COUNT');
  open.query();
  var held = open.next() ? parseInt(open.getAggregate('COUNT'), 10) : 0;
  if (DRY_RUN) { log('WOULD CHECK asset ' + as.getValue('asset_tag') + ': substatus ' + as.getValue('substatus') + ', stockroom ' + as.stockroom.name); continue; }
  if (held === 0 && as.getValue('substatus') === 'pending_transfer') {
    as.setValue('substatus', 'available');
    as.setValue('active_to', false);
    if (as.update()) { counts.released++; log('RELEASED ' + as.getValue('asset_tag') + ' -> available'); } else { counts.failed++; log('FAIL release ' + as.getValue('asset_tag')); }
  } else { log('LEFT ' + as.getValue('asset_tag') + ': substatus ' + as.getValue('substatus') + ', open lines ' + held); }
}
log('summary deleted ' + counts.deleted + ' / released ' + counts.released + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
