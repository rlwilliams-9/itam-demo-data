// 33-sam-run-jobs (server side): runs the platform's own scheduled jobs once, on demand, so the demo data produces its results
// now instead of at the next scheduled run. gs.executeNow(<sysauto_script>) is what the "Execute Now" button on a scheduled job
// does; the job bodies are untouched. Nothing is inserted by hand: reconciliation results, license metric results, product results
// and flags are written by the platform (tables samp_reconciliation_result, samp_license_metric_result, samp_product_result,
// samp_software_model_result, samp_license_position_report).
//
// Jobs, in order (names as on rlwap4, read 2026-10-27): JOBS below. Set JOBS per run; each is optional.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMJOB.
// DRY_RUN defaults to true (lists the jobs and their active state). Re-running is safe but each run adds a reconciliation result
// (RR000100n); do not loop it.
// Expected result: manifests/software-asset-management.md

var DRY_RUN = true;
var JOBS = ["SAM - Set 'assigned_to' Field on Licensable Install Records", 'SAM - Software License Reconciliation'];
function log(m) { gs.info('SAMJOB ' + m); }

JOBS.forEach(function (name) {
  var j = new GlideRecord('sysauto_script');
  j.addQuery('name', name); j.setLimit(1); j.query();
  if (!j.next()) { log('FAIL ' + name + ': job not found'); return; }
  log((DRY_RUN ? 'WOULD RUN ' : 'RUN ') + name + ' (active=' + j.getValue('active') + ')');
  if (!DRY_RUN) { try { gs.executeNow(j); log('started ' + name); } catch (e) { log('FAIL ' + name + ': ' + e); } }
});
