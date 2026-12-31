// 19-rma-request: creates one RMA request with three lines the way the record producer does (request header, then one line per
// asset through the platform's own insert). Nothing computed is written: the request business rule starts the Asset RMA
// Flow, which creates one assessment task per line; the line insert sets the asset's process fields and the line stage.
// Moving on is done by closing tasks in the UI (scripts/ui/ham-flow-ui.mjs). Run as a background script on rlwap4.
// The flow reads the request's lines once, in the background, as soon as the request is inserted. When it is faster than the line
// insert it finds none, makes no task and waits for ever (seen on rlwbz1, 2026-12-31, RMAO0001003). So the script waits for the
// tasks and, when a line has none, cancels that flow and starts it again with the platform's own functions.
// Idempotent: a request with the same additional_info marker is not made again; a missing assessment task is still put right.
var BUILD = 'ham-2026.10.27.9';
var MARKER = 'source:itam-demo-data;build:' + BUILD + ';walk:rma-1';
var TAGS = ['ITD-HW-000064', 'ITD-HW-000065', 'ITD-HW-000054']; // on-site repair, off-site repair, off-site replace

(function () {
  function lacking(id) { // lines at assess without an assessment task
    var n = 0, l = new GlideRecord('sn_hamp_rma_request_line'); l.addQuery('rma_request', id); l.addQuery('stage', 'assess'); l.query();
    while (l.next()) {
      var t = new GlideRecord('sn_hamp_asset_rma_task'); t.addQuery('rma_request_line', l.getUniqueValue()); t.addQuery('task_name', 'assessment'); t.setLimit(1); t.query();
      if (!t.hasNext()) n++;
    }
    return n;
  }
  function settle(id) { for (var i = 0; i < 20 && lacking(id); i++) gs.sleep(1000); return lacking(id); }
  function tasks(id) {
    var all = new GlideAggregate('sn_hamp_rma_request_line'); all.addQuery('rma_request', id); all.addAggregate('COUNT'); all.query(); all.next();
    var left = settle(id);
    if (!left) return 'tasks ok';
    // Started again only when no line has a task: the flow would make a second one for a line that has.
    if (left !== Number(all.getAggregate('COUNT'))) return 'tasks:fail (' + left + ' line(s) without an assessment task)';
    var r = new GlideRecord('sn_hamp_rma_request'); r.get(id);
    if (r.flow_context) sn_hamp.HAMUtils.cancelFlowWithContextId(String(r.flow_context), 'Started before the request had its lines');
    sn_hamp.HAMRMAUtils.triggerRMARequestFlow(r);
    return settle(id) ? 'tasks:fail (none after the flow was started again)' : 'tasks ok (flow started again)';
  }
  var ex = new GlideRecord('sn_hamp_rma_request'); ex.addQuery('additional_info', MARKER); ex.query();
  if (ex.next()) { gs.info('HAMWALK rma: exists ' + ex.number + ' stage=' + ex.stage + ' ' + tasks(ex.getUniqueValue())); return; }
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
  gs.info('HAMWALK rma: created ' + g.number + ' stage=' + g.stage + ' state=' + g.state + ' lines ' + made.join(',') + ' ' + tasks(id));
})();
