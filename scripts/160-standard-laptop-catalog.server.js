// 160-standard-laptop-catalog (server side): what the catalog needs so the standard laptop can be ordered and bought
// (reference/use-cases/ITAM_standard_demo_set.md). Run it after scripts 01 and 06 (models and their costs) and 155 (Dell Inc. and Apple).
//
// What it does:
//   - Vendor catalog items (pc_vendor_cat_item) for the Dell Pro 14 (Dell Inc., $1,400) and the MacBook Air 13-inch (Apple, $1,200): this
//     year's and next year's standard laptop. Without one, Purchase stays disabled on the Source Request page.
//   - The "Standard Laptop" request item (pc_hardware_cat_item) on the Dell Pro 14, bound to the out-of-box flow "Standard Hardware Asset
//     Request" (sn_hamp), in the catalog and category of the plain "Standard Laptop" where the instance has one, otherwise of "Hardware
//     Inventory Stock Order". The plain item is then turned off, so people see one Standard Laptop (user decision, 2026-12-02).
// It covers the same records as scripts 23 and 142, by the same natural keys, so nothing is made twice. Unlike 142 it can run through the
// Demo Builder where a plain "Standard Laptop" exists (the builder's REST bridge refuses to turn a record off), it puts the item back on
// the standard model when it was moved (script 143 moves it for the yearly change), and it logs old values.
// Reference data a catalog admin enters on the forms; requests, approvals, tasks and assets come from the real flow.
//
// Natural keys: model + vendor; item name + tag in Meta. Idempotent. No deletes. ES5 only.
// Tag: Meta on the request item; vendor items have no free-text field and are found by Product ID (<model number>-VC).
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHSTDCAT.
// DRY_RUN defaults to true: it only reads and logs. A live run needs the user's confirmation.
// Run on rlwbz1 (Brazil patch 2) 2026-12-30, where all three records were in place. UNVERIFIED on an instance: creating them.

var DRY_RUN = true;
var BUILD_VERSION = 'std-2026.12.30.1';
var ITEMS = [
  { model: 'PC14250', vendor: 'Dell Inc.', price: 1400 },
  { model: 'MBA13-M4', vendor: 'Apple', price: 1200 }
];
var STANDARD = 'PC14250';
var NAME = 'Standard Laptop';
var PLACE_LIKE = 'Hardware Inventory Stock Order';
var FLOW = 'Standard Hardware Asset Request';

(function () {
  var SOURCE = 'source:itam-demo-data', TAG = SOURCE + ';build:' + BUILD_VERSION;
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('STDCAT ' + m); }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function verb(add) { return add ? (DRY_RUN ? 'WOULD ADD ' : 'ADDED ') : (DRY_RUN ? 'WOULD CHANGE ' : 'CHANGED '); }
  function on(v) { return v == '1' || v == 'true'; }
  function first(table, query) {
    var g = new GlideRecord(table);
    g.addEncodedQuery(query);
    g.orderBy('sys_created_on');
    g.setLimit(1);
    g.query();
    return g.next() ? g : null;
  }
  // Applies the values that differ, keeping the old ones for the log. shown: field -> text for a value people cannot read (a reference).
  function match(g, values, shown, what) {
    var was = [];
    for (var f in values) {
      var old = g.getValue(f) || '', want = '' + values[f];
      if (old === want || (values[f] === true && on(old)) || (typeof values[f] === 'number' && parseFloat(old) === values[f])) continue;
      was.push(shown[f] || (f + ' "' + old + '" -> "' + want + '"'));
      g.setValue(f, values[f]);
    }
    if (!was.length) { counts.skipped++; return; }
    if (!DRY_RUN && !g.update()) { fail(what + ': ' + g.getLastErrorMessage()); return; }
    counts.updated++;
    log(verb(false) + what + ': ' + was.join('; '));
  }
  function add(table, values, what) {
    if (!DRY_RUN) {
      var g = new GlideRecord(table);
      g.initialize();
      for (var f in values) g.setValue(f, values[f]);
      if (!g.insert()) { fail(what + ': ' + g.getLastErrorMessage()); return; }
    }
    counts.created++;
    log(verb(true) + what);
  }
  function model(number) {
    return first('cmdb_hardware_product_model', 'model_number=' + number + '^descriptionSTARTSWITH' + SOURCE) || first('cmdb_hardware_product_model', 'model_number=' + number);
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());
  for (var i = 0; i < ITEMS.length; i++) {
    var it = ITEMS[i], m = model(it.model), v = first('core_company', 'name=' + it.vendor + '^vendor=true') || first('core_company', 'name=' + it.vendor);
    if (!m || !v) { fail('vendor item for ' + it.model + ': ' + (!m ? 'the model is missing (run script 01 first)' : it.vendor + ' is missing (run script 155 first)')); continue; }
    var product = it.model + '-VC', title = m.getValue('display_name') || m.getValue('name'), what = 'vendor item ' + title + ' from ' + it.vendor;
    var g = first('pc_vendor_cat_item', 'model=' + m.getUniqueValue() + '^vendor=' + v.getUniqueValue());
    if (!g) add('pc_vendor_cat_item', { name: title + ' (' + it.vendor + ' - ' + product + ')', model: m.getUniqueValue(), vendor: v.getUniqueValue(), product_id: product, price: it.price, active: true }, what + ' ($' + it.price + ')');
    else match(g, { price: it.price, active: true }, {}, what);
  }

  // The Standard Laptop request item
  var laptop = model(STANDARD), flow = first('sys_hub_flow', 'name=' + FLOW + '^sys_scope.scope=sn_hamp^status=published');
  var plain = first('sc_cat_item', 'name=' + NAME + '^sys_class_name=sc_cat_item'), like = plain || first('sc_cat_item', 'name=' + PLACE_LIKE + '^active=true');
  if (!laptop) fail('request item ' + NAME + ': the model ' + STANDARD + ' is missing (run script 01 first)');
  else if (!flow) fail('request item ' + NAME + ': the published flow "' + FLOW + '" (Hardware Asset Management) is not on this instance');
  else {
    var shownName = laptop.getValue('display_name') || laptop.getValue('name');
    var values = {
      model: laptop.getUniqueValue(), vendor: laptop.getValue('manufacturer'), price: parseFloat(laptop.getValue('cost')) || ITEMS[0].price,
      flow_designer_flow: flow.getUniqueValue(), active: true, short_description: 'Company standard laptop. Current standard: ' + shownName
    };
    var item = first('pc_hardware_cat_item', 'name=' + NAME + '^metaSTARTSWITH' + SOURCE);
    if (item) {
      var before = new GlideRecord('cmdb_hardware_product_model');
      var oldModel = before.get(item.getValue('model')) ? before.getValue('display_name') || before.getValue('name') : 'none';
      match(item, values, { model: 'model "' + oldModel + '" -> "' + shownName + '"', vendor: 'vendor follows the model', flow_designer_flow: 'flow -> "' + FLOW + '"' }, 'request item ' + NAME);
    } else if (!like) fail('request item ' + NAME + ': neither a plain "' + NAME + '" nor "' + PLACE_LIKE + '" exists to take the catalog and category from');
    else {
      values.name = NAME;
      values.description = '<p>The company\'s standard laptop for most roles. IT Asset Management reviews the standard model every year, so the device you receive is always the current standard.</p>' +
        '<p><strong>Current standard model:</strong> ' + shownName + '</p>';
      values.sc_catalogs = like.getValue('sc_catalogs');
      values.category = like.getValue('category');
      values.meta = TAG;
      add('pc_hardware_cat_item', values, 'request item ' + NAME + ' on ' + shownName);
      item = DRY_RUN || first('pc_hardware_cat_item', 'name=' + NAME + '^metaSTARTSWITH' + SOURCE);
    }
    if (item && plain && on(plain.getValue('active'))) {
      plain.setValue('active', false);
      if (!DRY_RUN && !plain.update()) fail('plain request item ' + NAME + ': ' + plain.getLastErrorMessage());
      else { counts.updated++; log(verb(false) + 'plain request item ' + NAME + ' (it cannot be sourced from stock): Active "on" -> "off"'); }
    }
  }

  // Verify (read-only): both vendor items exist, and one active Standard Laptop is on the standard model with the flow.
  if (!DRY_RUN) {
    var bad = [];
    for (i = 0; i < ITEMS.length; i++) { m = model(ITEMS[i].model); if (!m || !first('pc_vendor_cat_item', 'model=' + m.getUniqueValue() + '^active=true')) bad.push('vendor item for ' + ITEMS[i].model); }
    if (!laptop || !flow || !first('pc_hardware_cat_item', 'name=' + NAME + '^active=true^model=' + laptop.getUniqueValue() + '^flow_designer_flow=' + flow.getUniqueValue())) bad.push('request item ' + NAME);
    log('verify: ' + (bad.length ? 'FAIL, not as planned: ' + bad.join('; ') : 'PASS'));
  }
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated +
    ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
})();
