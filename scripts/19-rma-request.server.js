// 19-rma-request: creates one RMA request with three lines the way the record producer does (request header, then one line per
// asset through the platform's own insert). Nothing computed is written: the request business rule starts the Asset RMA
// Flow, which creates one assessment task per line; the line insert sets the asset's process fields and the line stage.
// Moving on is done by closing tasks in the UI (scripts/ui/ham-flow-ui.mjs). Run as a background script on rlwap4.
// Idempotent: skips if a request with the same additional_info marker exists.
var BUILD = 'ham-2026.10.27.9';
var MARKER = 'source:itam-demo-data;build:' + BUILD + ';walk:rma-1';
var TAGS = ['ITD-HW-000064', 'ITD-HW-000065', 'ITD-HW-000054']; // on-site repair, off-site repair, off-site replace

(function () {
  var ex = new GlideRecord('sn_hamp_rma_request'); ex.addQuery('additional_info', MARKER); ex.query();
  if (ex.next()) { gs.info('HAMWALK rma: exists ' + ex.number + ' stage=' + ex.stage); return; }
  var r = new GlideRecord('sn_hamp_rma_request');
  r.initialize(); r.additional_info = MARKER;
  var id = r.insert();
  var made = [];
  TAGS.forEach(function (t) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', t); a.query();
    if (!a.next()) { made.push(t + ':missing'); return; }
    var l = new GlideRecord('sn_hamp_rma_request_line');
    l.initialize(); l.rma_request = id; l.asset = a.sys_id; l.quantity = 1;
    made.push(t + ':' + (l.insert() ? 'ok' : 'fail'));
  });
  var g = new GlideRecord('sn_hamp_rma_request'); g.get(id);
  gs.info('HAMWALK rma: created ' + g.number + ' stage=' + g.stage + ' state=' + g.state + ' lines ' + made.join(','));
})();
