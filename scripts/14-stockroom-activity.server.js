// 14-stockroom-activity (server side): schedules the Work Activities on the Southern California Warehouse Task timeline: two asset
// audits (sn_hamp_asset_audit). Background script, global scope, run through the MCP SN-Execute-Background-Script tool.
// Output goes to syslog; read it with messageSTARTSWITHSTOCKACT. Verify with 14-stockroom-activity.mjs (REST, read only).
//
// This script no longer writes transfer orders, order lines or shipments. Its first version did, with stages and shipments written
// directly, and that is not how the platform works: orders move when their line tasks are closed, and the platform creates the
// shipment when the Ship task is closed. Those rows were removed (17-remove-direct-staged-data.server.js). Orders are now seeded by
// 16-seed-transfer-orders.server.js and moved on through the UI (scripts/ui/), so nothing is seeded at a stage.
//
// What the timeline reads (sn_itam_common.StockroomTimelineUtil and sn_hamp.HAMStockroomTimelineUtil, read 2026-10-27, and seen
// rendering in the Hardware Asset Workspace the same day):
//   Shipments / Outbound  sn_itam_common_shipment, shipped_from = the stockroom's location NAME and ship_date set, plotted at sys_created_on
//   Shipments / Inbound   shipped_to = the location name and receive_date set (so only after the order is received), plotted at sys_created_on
//   Transfer orders       alm_transfer_order from this stockroom, plotted at requested_date
//   Asset audits          sn_hamp_asset_audit with scheduled_date and status not complete (the lane this script fills)
//
// DATES ARE RELATIVE TO THE RUN: offsets in days from now, so a later build lands in the current week. Audits are created once and
// never re-dated (found by stockroom + type). The platform rule "No New Audits for Past Schedule Dates" rejects a past date, so
// offsets must be zero or more. Marker: audit type prefix "ITD demo". ES5 only: no const, arrow functions or template literals.
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write (only on the target instance, rlwap4,
// and only when the user has said so).

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.27.8';
var STOCKROOM = 'Southern California Warehouse';
var AUDITS = [
  { type: 'ITD demo cycle count', off: 1 },
  { type: 'ITD demo annual audit', off: 3 }
];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('STOCKACT ' + m); }
function dateOnly(offDays) {
  var g = new GlideDateTime();
  g.addDaysUTC(offDays);
  return g.getDate().getValue();
}

log('start build ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' now ' + new GlideDateTime().getValue());
var room = new GlideRecord('alm_stockroom');
room.addQuery('name', STOCKROOM);
room.setLimit(1);
room.query();
if (!room.next()) { log('FAIL stockroom not found: ' + STOCKROOM); }
else {
  for (var k = 0; k < AUDITS.length; k++) {
    var a = AUDITS[k];
    var label = 'audit ' + a.type;
    var ex = new GlideRecord('sn_hamp_asset_audit');
    ex.addQuery('stockroom', room.getUniqueValue());
    ex.addQuery('type', a.type);
    ex.setLimit(1);
    ex.query();
    if (ex.next()) { counts.skipped++; log('SKIP ' + label + ': exists ' + ex.getValue('audit_number')); continue; }
    log((DRY_RUN ? 'WOULD ' : '') + 'CREATE ' + label + ' scheduled ' + dateOnly(a.off));
    if (DRY_RUN) { counts.created++; continue; }
    var au = new GlideRecord('sn_hamp_asset_audit');
    au.initialize();
    au.setValue('stockroom', room.getUniqueValue());
    au.setValue('location', room.getValue('location'));
    au.setValue('type', a.type);
    au.setValue('scheduled_date', dateOnly(a.off));
    var id = au.insert();
    if (id) { counts.created++; log('OK ' + label + ' ' + id); } else { counts.failed++; log('FAIL ' + label + ': ' + au.getLastErrorMessage()); }
  }
}
log('summary created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
