// 20-loaner-assets: flags two stocked Latitude 7450 assets as loaner assets (asset_function = loaner), the same edit a user
// makes on the asset form. Only that one user-editable field is written; status, stockroom and reservations are left to the
// platform. Run as a background script on rlwap4. Idempotent: assets already flagged are skipped.
var BUILD = 'ham-2026.10.27.9';
(function () {
  var out = [];
  ['ITD-HW-000064', 'ITD-HW-000065'].forEach(function (t) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', t); a.query();
    if (!a.next()) { out.push(t + ':missing'); return; }
    if (a.getValue('asset_function') === 'loaner') { out.push(t + ':already'); return; }
    a.setValue('asset_function', 'loaner');
    out.push(t + ':' + (a.update() ? 'flagged' : 'fail'));
  });
  gs.info('HAMWALK loaner-assets ' + BUILD + ': ' + out.join(','));
})();
