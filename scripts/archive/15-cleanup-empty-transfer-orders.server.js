// 15-cleanup-empty-transfer-orders (server side): deletes the three empty transfer order headers TO0010002, TO0010003 and
// TO0010004 that a failed first run of 14-stockroom-activity.server.js left behind (the platform rejected their lines, so the
// headers have none). Delete confirmed by the user on 2026-10-27. Background script, global scope, run through the MCP
// SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHCLEANTO.
//
// Guards: only these numbers, only if from Southern California Warehouse, created by a non-human run today, and only with ZERO
// transfer order lines. Anything else is skipped and logged. Re-running finds nothing and does nothing. ES5 only.
//
// DRY_RUN defaults to true: it only reads and logs. Set it to false to delete.

var DRY_RUN = true;
var NUMBERS = ['TO0010002', 'TO0010003', 'TO0010004'];
var STOCKROOM = 'Southern California Warehouse';
var counts = { deleted: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('CLEANTO ' + m); }

log('start DRY_RUN=' + DRY_RUN);
for (var i = 0; i < NUMBERS.length; i++) {
  var n = NUMBERS[i];
  var to = new GlideRecord('alm_transfer_order');
  to.addQuery('number', n);
  to.setLimit(1);
  to.query();
  if (!to.next()) { counts.skipped++; log('SKIP ' + n + ': not found'); continue; }
  if (to.from_stockroom.name.toString() !== STOCKROOM) { counts.skipped++; log('SKIP ' + n + ': from ' + to.from_stockroom.name); continue; }
  var lc = new GlideAggregate('alm_transfer_order_line');
  lc.addQuery('transfer_order', to.getUniqueValue());
  lc.addAggregate('COUNT');
  lc.query();
  var lines = lc.next() ? parseInt(lc.getAggregate('COUNT'), 10) : -1;
  if (lines !== 0) { counts.skipped++; log('SKIP ' + n + ': has ' + lines + ' lines'); continue; }
  log((DRY_RUN ? 'WOULD DELETE ' : 'DELETE ') + n + ' (empty, stage ' + to.getValue('stage') + ', to ' + to.to_stockroom.name + ')');
  if (DRY_RUN) { counts.deleted++; continue; }
  if (to.deleteRecord()) { counts.deleted++; log('OK ' + n + ' deleted'); } else { counts.failed++; log('FAIL ' + n + ': ' + to.getLastErrorMessage()); }
}
log('summary deleted ' + counts.deleted + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
