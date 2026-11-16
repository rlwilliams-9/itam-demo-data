// 23-vendor-catalog-items: adds vendor catalog items (pc_vendor_cat_item) for the demo models that procurement orders, because the
// Source Request page disables Purchase for a model with no vendor catalog entry. Reference data a procurement admin would add
// from Procurement > Vendor Catalog Items; nothing computed is written. Idempotent by model + vendor + product id.
// Run as a background script on rlwap4.
var BUILD = 'ham-2026.10.27.9';
var ITEMS = [
  { model: 'MBA13-M4', vendor: 'Apple', product_id: 'MBA13-M4-VC', price: 1200 },
  { model: 'PC14250', vendor: 'Dell Inc.', product_id: 'PC14250-VC', price: 1400 }
];
(function () {
  var out = [];
  ITEMS.forEach(function (it) {
    var m = new GlideRecord('cmdb_hardware_product_model'); m.addQuery('model_number', it.model); m.query();
    var v = new GlideRecord('core_company'); v.addQuery('name', it.vendor); v.query();
    if (!m.next() || !v.next()) { out.push(it.model + ':prereq missing'); return; }
    var g = new GlideRecord('pc_vendor_cat_item');
    g.addQuery('model', m.getUniqueValue()); g.addQuery('vendor', v.getUniqueValue()); g.query();
    if (g.next()) { out.push(it.model + ':exists'); return; }
    g.initialize(); g.model = m.getUniqueValue(); g.vendor = v.getUniqueValue(); g.product_id = it.product_id; g.price = it.price; g.active = true;
    g.name = m.getDisplayValue() + ' (' + it.vendor + ' - ' + it.product_id + ')';
    out.push(it.model + ':' + (g.insert() ? 'created' : 'fail ' + g.getLastErrorMessage()));
  });
  gs.info('HAMWALK vcat ' + BUILD + ': ' + out.join(','));
})();
