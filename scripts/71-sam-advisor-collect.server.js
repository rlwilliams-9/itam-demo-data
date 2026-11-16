// 71-sam-advisor-collect (server side): runs the job "CMDB Advisor - SAM Daily Data Collection" (sysauto_script 9880ba5a839749899f7657c80eb036db) once,
// so the CMDB Workspace SAM success advisor tiles re-read the installs and host CIs. The tiles show the last snapshot in
// sn_cmdb_advisor_sam_aggregate_data (REST 403), so any CI or normalization fix shows only after this job runs.
// Real flow: the job is the platform's own scheduled job, started with gs.executeNow as the HAM jobs are (no Execute Now UI step is needed
// for this job class UNVERIFIED). Nothing is written by this script except the job run; the platform writes the snapshot.
//
// Background script via the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHSAMADVCOLLECT.
// DRY_RUN defaults to true (reads the job and logs what it would run). Set it to false only on rlwap4 and only when the user has said so.
// Re-running is safe: the job rebuilds the snapshot.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.11.02.1';
var JOB_ID = '9880ba5a839749899f7657c80eb036db';

function log(m) { gs.info('SAMADVCOLLECT ' + m); }

(function () {
  var job = new GlideRecord('sysauto_script');
  if (!job.get(JOB_ID)) { log('FAIL job not found: ' + JOB_ID); return; }
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' job "' + job.getValue('name') + '" active=' + job.getValue('active'));
  if (DRY_RUN) { log('WOULD RUN ' + job.getValue('name')); return; }
  gs.executeNow(job);
  log('RAN ' + job.getValue('name') + ' (queued; the dashboard "Last updated" time shows when the snapshot finished)');
})();
