// 21-reclamation-request: creates one asset reclamation request the way a user does on the form (requested by, requested for,
// assets, method, date). Nothing computed is written: the insert starts the reclamation flows, which create the reclaim lines
// and their tasks. Moving on is done by closing tasks in the UI (scripts/ui/ham-flow-ui.mjs). Run as a background script.
// requested_by is a choice (asset_manager, manager, user), not a user: the platform's "Validate Asset Reclamation Request" rule
// aborts the insert otherwise. Idempotent: skips if a request already covers the first asset.
var BUILD = 'ham-2026.10.27.9';
var TAGS = ['ITD-HW-000011', 'ITD-HW-000012'];
var METHOD = 'ship';
(function () {
  var ids = [], owner = '';
  TAGS.forEach(function (t) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', t); a.query();
    if (a.next()) { ids.push(a.getUniqueValue()); if (!owner) owner = a.getValue('assigned_to'); }
  });
  if (ids.length !== TAGS.length) { gs.info('HAMWALK reclaim: prerequisites missing'); return; }
  var ex = new GlideRecord('asset_reclamation_request'); ex.addQuery('assets', 'CONTAINS', ids[0]); ex.query();
  if (ex.next()) { gs.info('HAMWALK reclaim: exists ' + ex.number); return; }
  var r = new GlideRecord('asset_reclamation_request');
  r.initialize();
  r.requested_by = 'asset_manager'; r.requested_for = owner; r.assets = ids.join(',');
  r.reclaim_method = METHOD; r.reclaim_date = new GlideDateTime().getDate().getValue();
  var id = r.insert();
  var g = new GlideRecord('asset_reclamation_request'); g.get(id);
  gs.info('HAMWALK reclaim ' + BUILD + ': created ' + g.number + ' stage=' + g.getValue('stage') + ' state=' + g.getValue('state') + ' assets=' + g.getValue('assets'));
})();
