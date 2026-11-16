// 29-disposal-cancel-orders: creates three hardware disposal orders the way a user does (order header, then the planned assets) and
// leaves them in Draft, to walk the cancel paths: A cancelled at Draft, B at Scheduling, C at Transit (one planned asset cancelled
// first). Nothing is written to stage: the platform trigger on sn_hamp_hardware_disposal starts the Hardware Asset Disposal flow,
// which creates the verify task. Moving on and cancelling are done in the UI (scripts/ui/ham-flow-ui.mjs). Same shape as script 18.
// Run as a background script on rlwap4; output goes to syslog (messageSTARTSWITHDISPCANCEL). Idempotent by the order marker.
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write.
var DRY_RUN = false; // user approved the HAM gaps walk on 2026-10-27; set back to true to re-plan
var BUILD_VERSION = 'ham-2026.10.27.13';
var STOCKROOM = '22aa2b3f3763100044e0bfc8bcbe5de4'; // San Diego South Warehouse
var LOCATION = 'f90e06af0a0a0b9100a6defd15c548e9';
var PLAN = [
  { walk: 'disposal-cancel-A', tags: ['ITD-HW-000082'] },
  { walk: 'disposal-cancel-B', tags: ['ITD-HW-000083'] },
  { walk: 'disposal-cancel-C', tags: ['ITD-HW-000084', 'ITD-HW-000078'] }
];
var counts = { created: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('DISPCANCEL ' + m); }
(function () {
  log('start build=' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' host=' + gs.getProperty('instance_name'));
  var user = new GlideRecord('sys_user'); user.addQuery('user_name', 'beth.anglin'); user.query();
  if (!user.next()) { counts.failed++; log('FAIL approver beth.anglin not found'); return; }
  PLAN.forEach(function (p) {
    var marker = 'source:itam-demo-data;build:' + BUILD_VERSION + ';walk:' + p.walk;
    var ex = new GlideRecord('sn_hamp_hardware_disposal'); ex.addQuery('additional_info', 'STARTSWITH', 'source:itam-demo-data;build:'); ex.addQuery('additional_info', 'ENDSWITH', ';walk:' + p.walk); ex.query();
    if (ex.next()) { counts.skipped++; log('skip (exists ' + ex.number + ') ' + p.walk); return; }
    var assets = [];
    for (var i = 0; i < p.tags.length; i++) {
      var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', p.tags[i]); a.query();
      if (!a.next() || a.getValue('install_status') != '6' || a.getValue('stockroom') != STOCKROOM) { counts.failed++; log('FAIL asset ' + p.tags[i] + ' missing, not In stock or not in the stockroom'); return; }
      assets.push(a.getUniqueValue());
    }
    if (DRY_RUN) { counts.created++; log('would create order ' + p.walk + ' with ' + p.tags.join(',')); return; }
    var o = new GlideRecord('sn_hamp_hardware_disposal');
    o.initialize();
    o.stockroom = STOCKROOM; o.location = LOCATION; o.assigned_to = user.getUniqueValue(); o.additional_info = marker;
    var id = o.insert();
    if (!id) { counts.failed++; log('FAIL order insert ' + p.walk + ' ' + o.getLastErrorMessage()); return; }
    var made = [];
    assets.forEach(function (aid, k) {
      var m = new GlideRecord('sn_hamp_m2m_hw_asset_disposal');
      m.initialize(); m.hardware_disposal = id; m.hardware = aid;
      made.push(p.tags[k] + ':' + (m.insert() ? 'ok' : 'fail'));
    });
    var r = new GlideRecord('sn_hamp_hardware_disposal'); r.get(id);
    counts.created++;
    log('created ' + r.number + ' walk=' + p.walk + ' stage=' + r.getValue('stage') + ' lines ' + made.join(','));
  });
  log('summary: created=' + counts.created + ' skipped=' + counts.skipped + ' failed=' + counts.failed + (DRY_RUN ? ' (dry run, nothing written)' : ''));
})();
