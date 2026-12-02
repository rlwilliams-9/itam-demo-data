// 26-distribution-channels (server side): sets the stockroom distribution channels (sn_itam_common_m2m_stockroom_channel) so
// sourcing "by transfer" has somewhere to pull from. Southern California Warehouse is the central warehouse; every other
// stockroom is supplied from it. Reference data a user would add from the stockroom's Distribution channel list, so no flow is
// skipped. Run as a background script on rlwap4 through the MCP SN-Execute-Background-Script tool; output goes to syslog,
// read it with messageSTARTSWITHDISTCHAN.
//
// How the platform reads these rows (InventoryUtil.getStockroomsServicingBaseStockroom, read 2026-10-27):
//   base_stockroom    = the stockroom that receives stock (the destination of the transfer order)
//   channel_stockroom = the stockroom that supplies it
//   function          = only 'inbound' rows are read by sourcing; 'outbound' is not read by any script found (UNVERIFIED use)
//   rank              = lower is preferred; sources are sorted by rank ascending
//   active            = must be true
// A destination with no inbound rows gets no transfer sources when the Distribution channel toggle is on (default on).
//
// Design (the user's wish: Southern California Warehouse is the central warehouse):
//   Tier 1  Southern California Warehouse (type Central Warehouse): no inbound rows, it is the top of the chain.
//   Tier 2  the other Warehouse-type stockrooms: inbound from Southern California Warehouse, rank 1.
//   Tier 3  the Pickup/Dropoff (PUDO) stockrooms: inbound from San Diego South Warehouse rank 1, Southern California Warehouse rank 2.
//
// The table has no free-text field for the source tag, so rows are found through the base and channel stockroom pair
// (reference/instance-notes/source_tag_convention.md). ES5 only: no const, arrow functions or template literals.
//
// Instances with fewer stockrooms than the nine demo ones (a new Brazil patch 2 instance has four): a planned row that names an
// absent stockroom is skipped and reported, and the verify counts only the rows that can exist. Seen on that instance 2026-12-02.
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write (only on the target instance, rlwap4,
// and only when the user has said so). Re-running is safe: a row that already matches is skipped, a differing rank is updated.

var DRY_RUN = false; // user approved the 13 rows on 2026-10-27; set back to true to re-plan
var BUILD_VERSION = 'ham-2026.10.27.10';
var CENTRAL = 'Southern California Warehouse';
var REGIONAL = 'San Diego South Warehouse';

// [base stockroom (receives), channel stockroom (supplies), rank]
var PLAN = [
  ['San Diego South Warehouse', CENTRAL, 1],
  ['San Francisco Warehouse', CENTRAL, 1],
  ['Santa Monica Warehouse', CENTRAL, 1],
  ['San Diego Border - Pickup/Dropoff', REGIONAL, 1],
  ['San Diego Border - Pickup/Dropoff', CENTRAL, 2],
  ['San Diego North - Pickup/Dropoff', REGIONAL, 1],
  ['San Diego North - Pickup/Dropoff', CENTRAL, 2],
  ['San Diego North Central - Pickup/Dropoff', REGIONAL, 1],
  ['San Diego North Central - Pickup/Dropoff', CENTRAL, 2],
  ['San Diego South - Pickup/Dropoff', REGIONAL, 1],
  ['San Diego South - Pickup/Dropoff', CENTRAL, 2],
  ['San Diego South Central - Pickup/Dropoff', REGIONAL, 1],
  ['San Diego South Central - Pickup/Dropoff', CENTRAL, 2]
];

var TABLE = 'sn_itam_common_m2m_stockroom_channel';
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('DISTCHAN ' + m); }

function stockroomId(name) {
  var gr = new GlideRecord('alm_stockroom');
  gr.addQuery('name', name);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr.getUniqueValue() : null;
}

(function () {
  var absent = 0;
  log('start build=' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' host=' + gs.getProperty('instance_name'));
  PLAN.forEach(function (p) {
    var label = p[0] + ' <- ' + p[1] + ' rank ' + p[2];
    var base = stockroomId(p[0]);
    var chan = stockroomId(p[1]);
    // A stockroom the plan names but this instance does not have (the plan lists the nine demo stockrooms of rlwap4) is not an
    // error: nothing can be linked to it. Reported and counted as skipped; a row that fails to write is still a FAIL.
    if (!base || !chan) { counts.skipped++; absent++; log('skip (stockroom not on this instance) ' + label); return; }
    var gr = new GlideRecord(TABLE);
    gr.addQuery('base_stockroom', base);
    gr.addQuery('channel_stockroom', chan);
    gr.addQuery('function', 'inbound');
    gr.setLimit(1);
    gr.query();
    if (gr.next()) {
      if (gr.getValue('rank') == String(p[2]) && gr.getValue('active') == '1') { counts.skipped++; log('skip (exists) ' + label); return; }
      if (DRY_RUN) { counts.updated++; log('would update ' + label); return; }
      gr.setValue('rank', p[2]); gr.setValue('active', true);
      if (gr.update()) { counts.updated++; log('updated ' + label); } else { counts.failed++; log('FAIL update ' + label); }
      return;
    }
    if (DRY_RUN) { counts.created++; log('would create ' + label); return; }
    gr.initialize();
    gr.setValue('base_stockroom', base);
    gr.setValue('channel_stockroom', chan);
    gr.setValue('function', 'inbound');
    gr.setValue('rank', p[2]);
    gr.setValue('active', true);
    if (gr.insert()) { counts.created++; log('created ' + label); } else { counts.failed++; log('FAIL create ' + label + ' ' + gr.getLastErrorMessage()); }
  });

  // Verify (read only): every planned pair exists, active, inbound, with the planned rank. Without DRY_RUN=0 the missing rows are
  // expected, so the result is reported as the number of rows still to create.
  var ok = 0, missing = [];
  PLAN.forEach(function (p) {
    if (!stockroomId(p[0]) || !stockroomId(p[1])) return; // named stockroom not on this instance, reported above
    var gr = new GlideRecord(TABLE);
    gr.addQuery('base_stockroom', stockroomId(p[0]));
    gr.addQuery('channel_stockroom', stockroomId(p[1]));
    gr.addQuery('function', 'inbound');
    gr.addQuery('active', true);
    gr.addQuery('rank', p[2]);
    gr.query();
    if (gr.next()) { ok++; } else { missing.push(p[0] + ' <- ' + p[1]); }
  });
  var total = new GlideAggregate(TABLE); total.addAggregate('COUNT'); total.query(); total.next();
  log('verify: planned=' + (PLAN.length - absent) + ' (of ' + PLAN.length + ', ' + absent + ' name a stockroom not on this instance) present=' + ok + ' missing=' + missing.length + ' tableRows=' + total.getAggregate('COUNT') +
    (missing.length ? ' missing: ' + missing.join('; ') : ''));
  log('summary: created=' + counts.created + ' updated=' + counts.updated + ' skipped=' + counts.skipped + ' failed=' + counts.failed +
    (DRY_RUN ? ' (dry run, nothing written)' : ''));
})();
