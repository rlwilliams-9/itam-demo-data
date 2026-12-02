// 35-sam-usage (server side): writes the software usage a metering feed would report (cmdb_sam_sw_usage), one row per demo install,
// so reclamation has real usage to judge. Run order: after 34. The reclamation jobs read usage (samp_sw_usage, built from
// cmdb_sam_sw_usage by "SAM - Update Software Usage"), not the install's last_used; with no usage rows the identify job finds nothing
// (verified 2026-10-27: jobs completed, 0 candidates, 0 usage).
// Why server side: cmdb_sam_sw_usage create/write ACLs are restricted like the install table (feeds run as system).
// Real flow: only the raw metering values are written (host, user, publisher/name/version as the install reports them, last used,
// times used, duration). The platform's rules then build the primary key and the discovery model link. Not written: samp_sw_usage,
// candidates, or any flag.
//
// Last used comes from the install (script 30), so stale installs have stale usage. times_used and duration are derived from the
// install position (deterministic). User is the installed-on host's assignee (the platform job "Set assigned_to" copied it to the install).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMUSE.
// DRY_RUN defaults to true. Re-run is safe: a row is found by host + primary key + user and skipped.
// Expected result: manifests/software-asset-management.md

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.27.5';
var MARKER = 'source:itam-demo-data';
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMUSE ' + m); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var inst = new GlideRecord('cmdb_sam_sw_install');
  inst.addQuery('instance_key', MARKER); inst.orderBy('display_name'); inst.orderBy('sys_created_on'); inst.query();
  var n = 0;
  while (inst.next()) {
    n++;
    var user = inst.getValue('assigned_to');
    var label = inst.getValue('display_name') + ' on ' + inst.installed_on.getDisplayValue();
    if (!user) { counts.failed++; log('FAIL ' + label + ': install has no assigned_to yet (run "SAM - Set assigned_to" job first)'); continue; }
    var ex = new GlideRecord('cmdb_sam_sw_usage');
    ex.addQuery('accessed_from', inst.getValue('installed_on')); ex.addQuery('display_name', inst.getValue('display_name')); ex.addQuery('version', inst.getValue('version')); ex.addQuery('user', user);
    ex.setLimit(1); ex.query();
    if (ex.next()) { counts.skipped++; log('SKIP ' + label + ': usage already present'); continue; }
    var lastUsed = inst.getValue('last_used');
    var recent = new GlideDateTime(lastUsed + ' 00:00:00').getNumericValue() > new GlideDateTime().getNumericValue() - 45 * 86400000;
    var times = recent ? 12 + ((n * 7) % 40) : 1 + ((n * 3) % 6);
    var hours = recent ? 10 + ((n * 5) % 60) : 1;
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + label + ' last used ' + lastUsed + ', ' + times + ' times, ' + hours + ' h');
    if (DRY_RUN) { counts.created++; continue; }
    try {
      var u = new GlideRecord('cmdb_sam_sw_usage'); u.initialize();
      u.setValue('accessed_from', inst.getValue('installed_on')); u.setValue('user', user);
      u.setValue('display_name', inst.getValue('display_name')); u.setValue('publisher', inst.getValue('publisher')); u.setValue('version', inst.getValue('version'));
      u.setValue('last_used', lastUsed); u.setValue('last_scanned', inst.getValue('last_scanned')); u.setValue('times_used', times);
      u.setValue('duration', new GlideDuration(hours * 3600000).getValue()); u.setValue('discovery_source', 'ServiceNow');
      u.insert(); counts.created++;
    } catch (e) { counts.failed++; log('FAIL ' + label + ': ' + e); }
  }
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
