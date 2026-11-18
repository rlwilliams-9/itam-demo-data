// 20-loaner-assets: flags stocked demo assets as loaner assets (asset_function = loaner), the same edit a user makes on the
// asset form. Without a loaner asset for the requested model and location, a Loaner Asset Request is waitlisted.
// Only that one user-editable field is written; status, stockroom and reservations are left to the platform.
// Settings (top-level vars, so a caller can set them):
//   TAGS     asset tags to flag. Default: the two stocked Latitude 7450 laptops used by the 2026-10-27 walk.
//   DRY_RUN  true lists what it would flag and writes nothing; false writes.
// Runs as: an admin on System Definition > Scripts - Background (global scope), or system through the MCP
// SN-Execute-Background-Script tool. ES5 only. Idempotent: assets already flagged are skipped; an asset that is not
// In stock is reported and not flagged (a loaner must be stocked to be offered).
// Output: syslog, message STARTSWITH "HAMWALK loaner-assets": one line with <tag>:<result> per asset, then a summary line.
var DRY_RUN = true;
var BUILD = 'ham-2026.11.17.1';
var TAGS = ['ITD-HW-000064', 'ITD-HW-000065'];
(function () {
  var out = [];
  var counts = { updated: 0, skipped: 0, reported: 0, failed: 0 };
  TAGS.forEach(function (t) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', t); a.query();
    if (!a.next()) { out.push(t + ':missing'); counts.failed++; return; }
    if (a.getValue('asset_function') === 'loaner') { out.push(t + ':already'); counts.skipped++; return; }
    if (a.getValue('install_status') !== '6') { out.push(t + ':not_in_stock'); counts.reported++; return; }
    if (DRY_RUN) { out.push(t + ':would_flag'); counts.updated++; return; }
    a.setValue('asset_function', 'loaner');
    if (a.update()) { out.push(t + ':flagged'); counts.updated++; } else { out.push(t + ':fail'); counts.failed++; }
  });
  gs.info('HAMWALK loaner-assets ' + BUILD + ': ' + out.join(','));
  gs.info('HAMWALK loaner-assets summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped +
    ' / reported ' + counts.reported + ' / failed ' + counts.failed);
})();
