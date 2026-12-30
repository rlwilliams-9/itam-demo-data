// 157-standard-partners-places (server side): the partner companies, shipping carriers and addresses of the standard demo set
// (reference/use-cases/ITAM_standard_demo_set.md). Run it first; scripts 158 to 160 look these up by name.
//
// What it does:
//   - Partner companies (core_company): Trellwood Asset Recovery (collects and disposes of old devices) and Tidemark Leasing (owns the
//     leases). Vendor on, Manufacturer off. Without Vendor they cannot be picked on a lease contract or a disposal order. Both are made up.
//     Dell Inc. and Apple, which sell and repair, are manufacturers too: script 155 sets those up.
//   - Shipping carriers (sn_itam_common_shipping_carrier): UPS and FedEx. The Shipping carrier field is mandatory on ship tasks.
//   - Addresses (cmn_location): the three San Diego region addresses the stockrooms and people use. They ship with the platform's sample
//     data, so normally nothing is added. State/province is never written here (the Demo Builder refuses any field called state), so an
//     address this script has to add is reported: fill in CA by hand.
// A record that exists and differs is changed to match, and the log keeps the old value. All of it is what a user types on the forms; no
// flow, state or stage is involved.
//
// Natural keys: company name; carrier name; location name. Idempotent. No deletes. ES5 only.
// Tag: company notes. Carriers and locations have no free-text field, so they are found by name (source_tag_convention.md).
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHSTDPART.
// DRY_RUN defaults to true: it only reads and logs. A live run needs the user's confirmation.
// UNVERIFIED: written 2026-12-30; tested against an in-memory stand-in only, not run on an instance.

var DRY_RUN = true;
var BUILD_VERSION = 'std-2026.12.30.1';
var PARTNERS = ['Trellwood Asset Recovery', 'Tidemark Leasing'];
var CARRIERS = ['UPS', 'FedEx'];
var PLACES = [
  { name: '815 E Street, San Diego,CA', street: '815 E Street, San Diego', city: 'San Diego', zip: '92101' },
  { name: '615 North Bush Street, Santa Ana,CA', street: '615 North Bush Street, Santa Ana', city: 'Santa Ana', zip: '92701' },
  { name: '650 Dennery Road #102, San Diego,CA', street: '650 Dennery Road #102, San Diego', city: 'San Diego', zip: '92154' }
];

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('STDPART ' + m); }
  function on(gr, f) { return gr.getValue(f) == '1' || gr.getValue(f) == 'true'; }
  function find(table, name) {
    var gr = new GlideRecord(table);
    gr.addQuery('name', name);
    gr.orderBy('sys_created_on');
    gr.setLimit(1);
    gr.query();
    return gr.next() ? gr : null;
  }
  function add(gr, label) {
    if (DRY_RUN) { counts.created++; log('WOULD ADD ' + label); return; }
    if (gr.insert()) { counts.created++; log('ADDED ' + label); }
    else { counts.failed++; log('FAIL ' + label + ': ' + gr.getLastErrorMessage()); }
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());

  var i, gr;
  for (i = 0; i < PARTNERS.length; i++) {
    var label = 'company ' + PARTNERS[i];
    gr = find('core_company', PARTNERS[i]);
    if (!gr) {
      gr = new GlideRecord('core_company');
      gr.initialize();
      gr.setValue('name', PARTNERS[i]);
      gr.setValue('vendor', true);
      gr.setValue('manufacturer', false);
      gr.setValue('notes', TAG);
      add(gr, label + ' (vendor)');
      continue;
    }
    var was = [];
    if (!on(gr, 'vendor')) was.push('Vendor "off" -> "on"');
    if (on(gr, 'manufacturer')) was.push('Manufacturer "on" -> "off"');
    if (!was.length) { counts.skipped++; continue; }
    if (DRY_RUN) { counts.updated++; log('WOULD CHANGE ' + label + ': ' + was.join('; ')); continue; }
    gr.setValue('vendor', true);
    gr.setValue('manufacturer', false);
    if (gr.update()) { counts.updated++; log('CHANGED ' + label + ': ' + was.join('; ')); }
    else { counts.failed++; log('FAIL ' + label + ': ' + gr.getLastErrorMessage()); }
  }

  var carrierTable = 'sn_itam_common_shipping_carrier';
  if (!new GlideRecord(carrierTable).isValid()) { counts.reported++; log('REPORT shipping carriers: this instance has no carrier table, so none were added'); }
  else for (i = 0; i < CARRIERS.length; i++) {
    if (find(carrierTable, CARRIERS[i])) { counts.skipped++; continue; }
    gr = new GlideRecord(carrierTable);
    gr.initialize();
    gr.setValue('name', CARRIERS[i]);
    add(gr, 'shipping carrier ' + CARRIERS[i]);
  }

  for (i = 0; i < PLACES.length; i++) {
    var p = PLACES[i];
    if (find('cmn_location', p.name)) { counts.skipped++; continue; }
    gr = new GlideRecord('cmn_location');
    gr.initialize();
    gr.setValue('name', p.name);
    gr.setValue('street', p.street);
    gr.setValue('city', p.city);
    gr.setValue('zip', p.zip);
    gr.setValue('country', 'USA');
    add(gr, 'address ' + p.name);
    counts.reported++;
    log('REPORT address ' + p.name + ' was not on this instance: fill in its State / Province (CA) by hand');
  }

  // Verify (read-only): every partner is a vendor and not a manufacturer; every carrier and address exists.
  if (!DRY_RUN) {
    var missing = [];
    for (i = 0; i < PARTNERS.length; i++) { gr = find('core_company', PARTNERS[i]); if (!gr || !on(gr, 'vendor') || on(gr, 'manufacturer')) missing.push(PARTNERS[i]); }
    if (new GlideRecord(carrierTable).isValid()) for (i = 0; i < CARRIERS.length; i++) if (!find(carrierTable, CARRIERS[i])) missing.push(CARRIERS[i]);
    for (i = 0; i < PLACES.length; i++) if (!find('cmn_location', PLACES[i].name)) missing.push(PLACES[i].name);
    log('verify: ' + (missing.length ? 'FAIL, not as planned: ' + missing.join('; ') : 'PASS'));
  }
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated +
    ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
})();
