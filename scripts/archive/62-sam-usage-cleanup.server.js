// 62-sam-usage-cleanup (server side): removes the 86 cmdb_sam_sw_usage rows written by script 35. They are unused: that table is a discovery
// metering feed, reclamation reads samp_sw_usage (script 38), and none of the rows was ever normalized. Deletion confirmed by the user
// on 2026-10-29 ("any unused usage needs to be cleaned up"). Why server side: the table's ACLs deny writes to everyone but the system.
// A row is removed only if ALL hold: created by the system user, is_normalized false, and created inside script 35's run window. Anything else
// is left and reported. Dry run 2026-10-29: 83 of 86 matched an install by host; the other 3 were on rehosted laptops, hence the window.
// Run live 2026-10-29 (user confirmed deletion): see manifest.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMUSECLEAN.
// DRY_RUN defaults to true. Re-run is safe (nothing left to delete is skipped).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.29.2';
var SCRIPT35_WINDOW_END = '2026-10-28 05:00:00';
var counts = { deleted: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMUSECLEAN ' + m); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var u = new GlideRecord('cmdb_sam_sw_usage');
  u.query();
  var seen = 0;
  while (u.next()) {
    seen++;
    var label = u.getValue('display_name') + ' on ' + u.accessed_from.getDisplayValue();
    // script 35 ran once, 2026-10-28 04:13 UTC; the window also covers rows whose host was rehosted later (ITD-LT-000016/17, script 50)
    var inWindow = u.getValue('sys_created_on') < SCRIPT35_WINDOW_END;
    if (u.getValue('sys_created_by') !== 'system' || u.getValue('is_normalized') === '1' || u.getValue('is_normalized') === 'true' || !inWindow) {
      counts.skipped++; log('SKIP ' + label + ': not ours or already normalized'); continue;
    }
    if (DRY_RUN) { counts.deleted++; log('WOULD DELETE ' + label); continue; }
    if (u.deleteRecord()) { counts.deleted++; log('DELETE ' + label); } else { counts.failed++; log('FAIL ' + label); }
  }
  var left = new GlideAggregate('cmdb_sam_sw_usage'); left.addAggregate('COUNT'); left.query(); left.next();
  log('summary seen=' + seen + ' ' + (DRY_RUN ? 'would delete' : 'deleted') + '=' + counts.deleted + ' skipped=' + counts.skipped + ' failed=' + counts.failed + ' remaining=' + left.getAggregate('COUNT'));
})();
