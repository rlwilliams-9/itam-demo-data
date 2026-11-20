// 71-sam-advisor-collect (server side): runs the platform job that rebuilds the CMDB Workspace SAM success advisor snapshot once,
// so the tiles re-read the installs and host CIs. The tiles show the last snapshot (sn_cmdb_advisor_sam_aggregate_data, REST 403),
// so any CI or normalization fix shows only after this job runs.
//
// The job is found by name, not sys_id, because its sys_id and even its job class differ between instances (both seen on
// Australia patch 5b):
//   1. "CMDB Advisor - SAM Daily Data Collection" (sysauto_script), on the build instance.
//   2. "CMDB success advisor data collection for SAM" (sysauto_pa, shipped inactive), on a DemoHub instance. That this job
//      feeds the same tiles is UNVERIFIED.
// Only an ACTIVE job is run. If the only match is inactive, or none is found, the script reports it and changes nothing, so a
// cleanup that also fixes CI data is not blocked; the tiles then refresh when the platform's own schedule runs (or a user
// clicks Execute Now on the job).
// Real flow: the job is the platform's own scheduled job, started with gs.executeNow as the HAM jobs are (no Execute Now UI step
// is needed for this job class UNVERIFIED). Nothing is written by this script except the job run; the platform writes the snapshot.
//
// Background script via the MCP SN-Execute-Background-Script tool, or the Demo Builder. Output: syslog, messageSTARTSWITHSAMADVCOLLECT.
// DRY_RUN defaults to true (finds the job and logs what it would run). Set it to false only when the user has said so.
// Re-running is safe: the job rebuilds the snapshot.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.11.20.1';
var JOB_NAMES = ['CMDB Advisor - SAM Daily Data Collection', 'CMDB success advisor data collection for SAM'];

function log(m) { gs.info('SAMADVCOLLECT ' + m); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var inactive = [];
  for (var i = 0; i < JOB_NAMES.length; i++) {
    var job = new GlideRecord('sysauto'); // base table: returns the job whatever its class (sysauto_script, sysauto_pa, ...)
    job.addQuery('name', JOB_NAMES[i]);
    job.orderBy('sys_created_on');
    job.query();
    while (job.next()) {
      var desc = '"' + job.getValue('name') + '" (' + job.getValue('sys_class_name') + ' ' + job.getUniqueValue() + ')';
      if (job.getValue('active') != 'true' && job.getValue('active') != '1') { inactive.push(desc); continue; }
      // Re-read the job on its own class so gs.executeNow gets the full record.
      var full = new GlideRecord(job.getValue('sys_class_name'));
      full.get(job.getUniqueValue());
      if (DRY_RUN) {
        log('WOULD RUN ' + desc);
      } else {
        gs.executeNow(full);
        log('RAN ' + desc + ' (queued; the dashboard "Last updated" time shows when the snapshot finished)');
      }
      log('summary: ' + (DRY_RUN ? 'would update' : 'updated') + ' 0 / reported 0 / failed 0 (the job rebuilds the snapshot; no records are changed by this script)');
      return;
    }
  }
  if (inactive.length) log('REPORT job found but inactive, not run: ' + inactive.join('; ') + '. The tiles refresh only when it runs (Execute Now on the job form).');
  else log('REPORT no SAM advisor collection job found on this instance (looked for: ' + JOB_NAMES.join('; ') + '); nothing to run.');
  log('summary: ' + (DRY_RUN ? 'would update' : 'updated') + ' 0 / reported 1 / failed 0');
})();
