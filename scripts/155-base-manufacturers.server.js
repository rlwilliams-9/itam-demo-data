// 155-base-manufacturers (server side): makes sure the five manufacturers the demo models need exist as companies, by exact name,
// with Manufacturer and Vendor on. Script 01 looks them up by exact name and manufacturer=true, and the vendor catalog items
// (script 23) need the vendor, so on a new instance the model build stops without them
// (reference/instance-notes/rlwbz1_brazil_patch2_first_build.md, section 1).
//
// What it does, per name:
//   - a company with that exact name already has both flags on: skipped.
//   - a company with that name exists without them: the missing flag(s) are turned on, on that one record. Nothing else on it is
//     changed and it gets no source tag (it is base data).
//   - no company has that name: it is created with both flags on and the source tag in Notes.
// A similar name ("Hewlett Packard", "Cisco Systems") is left alone: script 01 matches the exact name only.
// This is what a user does on the Companies form. No flow, state or stage is involved.
//
// Natural key: company name. Idempotent. No deletes. ES5 only.
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHBASEMFR.
// DRY_RUN defaults to true: it only reads and logs. It can change base companies, so a live run needs the user's confirmation.
// UNVERIFIED: written 2026-12-29 from the hand fix on a Brazil patch 2 instance; the script ran on rlwbz1 2026-12-30, where all five were in place. UNVERIFIED on an instance: adding one.

var DRY_RUN = true;
var BUILD_VERSION = 'base-2026.12.29.1';
var NAMES = ['Dell Inc.', 'Apple', 'Lenovo', 'Hewlett-Packard', 'Cisco'];

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('BASEMFR ' + m); }
  function on(gr, f) { return gr.getValue(f) == '1' || gr.getValue(f) == 'true'; }

  // The best existing record for a name: both flags on, else the one already marked manufacturer, else the first.
  function find(name) {
    var best = null, score = -1;
    var gr = new GlideRecord('core_company');
    gr.addQuery('name', name);
    gr.orderBy('sys_created_on');
    gr.query();
    while (gr.next()) {
      var s = (on(gr, 'manufacturer') ? 2 : 0) + (on(gr, 'vendor') ? 1 : 0);
      if (s > score) { best = { id: gr.getUniqueValue(), manufacturer: on(gr, 'manufacturer'), vendor: on(gr, 'vendor') }; score = s; }
    }
    return best;
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());
  for (var i = 0; i < NAMES.length; i++) {
    var name = NAMES[i], hit = find(name);
    if (hit && hit.manufacturer && hit.vendor) { counts.skipped++; log('SKIP ' + name + ': already a manufacturer and vendor'); continue; }
    if (hit) {
      var flags = (hit.manufacturer ? [] : ['Manufacturer']).concat(hit.vendor ? [] : ['Vendor']).join(' and ');
      if (DRY_RUN) { counts.updated++; log('WOULD UPDATE ' + name + ': turn on ' + flags); continue; }
      var u = new GlideRecord('core_company');
      if (!u.get(hit.id)) { counts.failed++; log('FAIL ' + name + ': not found on update'); continue; }
      u.setValue('manufacturer', true);
      u.setValue('vendor', true);
      if (u.update()) { counts.updated++; log('UPDATED ' + name + ': turned on ' + flags); }
      else { counts.failed++; log('FAIL ' + name + ': ' + u.getLastErrorMessage()); }
      continue;
    }
    if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + name); continue; }
    var n = new GlideRecord('core_company');
    n.initialize();
    n.setValue('name', name);
    n.setValue('manufacturer', true);
    n.setValue('vendor', true);
    n.setValue('notes', TAG);
    if (n.insert()) { counts.created++; log('CREATED ' + name); }
    else { counts.failed++; log('FAIL ' + name + ': ' + n.getLastErrorMessage()); }
  }

  // Verify (read-only): every name has a company with both flags on.
  var missing = [];
  for (var j = 0; j < NAMES.length; j++) {
    var v = find(NAMES[j]);
    if (!v || !v.manufacturer || !v.vendor) missing.push(NAMES[j]);
  }
  log('verify: ' + (NAMES.length - missing.length) + ' of ' + NAMES.length + ' manufacturers ready' +
    (missing.length ? ' (missing: ' + missing.join(', ') + ')' : '') + (DRY_RUN ? ' (dry run, expected unchanged)' : missing.length ? ' FAIL' : ' PASS'));
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated +
    ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
