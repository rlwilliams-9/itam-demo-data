// 66-okta-run-directory-jobs (server side): runs the Okta profile's own scheduled jobs once, on demand, so the pull happens now instead of at the
// next daily run. gs.executeNow(<job>) is what the "Execute Now" button on a scheduled job does; the job bodies are untouched. Nothing is
// inserted by hand: directory_user, directory_group, m2m_directory_group_user come from the Okta Spoke datastreams and Remote Directory Sync.
// Jobs, in order (created by the profile "Okta - ITAM Demo", read 2026-10-29): Okta - Download Users, Okta - Download Groups,
// Okta - Download Group Memberships. The applications job already ran on publish (profile published 2026-10-29 21:36, 13 apps pulled).
// RESULT 2026-10-29: gs.executeNow() fails for these job classes (directory_sysauto_script): "NullPointerException ... GlideJob.isUpgradeSafe() ...
// fJob is null". It was not needed: publishing the profile had already run all three jobs at 21:37 (directory_job_log completed; directory_user 9,
// directory_group 6, m2m_directory_group_user 17). Keep this script as the lister (it writes nothing); to re-run a job use the job record's Execute Now button.
// Not run here: "SAM - SSO Okta update connected applications" (needs apps in status connected).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHOKTAJOB.
// DRY_RUN defaults to true (lists the jobs and their active state). Re-running is safe (the jobs upsert by external_id).
var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.29.2';
var JOBS = ['Okta - Download Users', 'Okta - Download Groups', 'Okta - Download Group Memberships'];
function log(m) { gs.info('OKTAJOB ' + BUILD_VERSION + ' ' + m); }

JOBS.forEach(function (name) {
  var j = new GlideRecord('sysauto');
  j.addQuery('name', name); j.setLimit(1); j.query();
  if (!j.next()) { log('FAIL ' + name + ': job not found'); return; }
  log((DRY_RUN ? 'WOULD RUN ' : 'RUN ') + name + ' (class ' + j.getValue('sys_class_name') + ', active=' + j.getValue('active') + ')');
  if (!DRY_RUN) { try { gs.executeNow(j); log('started ' + name); } catch (e) { log('FAIL ' + name + ': ' + e); } }
});
