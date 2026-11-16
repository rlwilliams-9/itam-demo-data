// 22-shipping-carriers: creates the shipping carriers the reclamation, RMA-style ship tasks need (the Shipping carrier field is
// mandatory and rlwap4 has none). Reference data only; a user would add the same rows from the carrier list. Idempotent by name.
// Run as a background script on rlwap4.
var BUILD = 'ham-2026.10.27.9';
(function () {
  var out = [];
  ['UPS', 'FedEx'].forEach(function (n) {
    var g = new GlideRecord('sn_itam_common_shipping_carrier'); g.addQuery('name', n); g.query();
    if (g.next()) { out.push(n + ':exists'); return; }
    g.initialize(); g.name = n;
    out.push(n + ':' + (g.insert() ? 'created' : 'fail ' + g.getLastErrorMessage()));
  });
  gs.info('HAMWALK carriers ' + BUILD + ': ' + out.join(','));
})();
