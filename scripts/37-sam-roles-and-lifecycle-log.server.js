// 37-sam-roles-and-lifecycle-log (server side), both done at the user's request on 2026-10-28:
//  1. Grants Beth Anglin the SAM roles sam_admin and sam (sam_admin already contains sam_user, asset, procurement_user,
//     contract_manager, model_manager) so SAM walks and Now Assist for SAM can be shown as her. She is the default approver.
//  2. Closes the hung samp_job_log row for "SAM - Generate Software Lifecycle Report" (in progress since 2026-10-21 07:00 UTC),
//     which SampEOLUtil treats as a running job and which blocks End of Life requests. The row is set to `failed` with the
//     job's own status vocabulary; it is not deleted. The job itself is then run on demand in script 38.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMROLE. DRY_RUN defaults to true.
// Re-run is safe. Expected result: manifests/software-asset-management.md
var DRY_RUN = true;
var ROLES = ['sam_admin', 'sam'];
var USER = 'beth.anglin';
var JOB = 'SAM - Generate Software Lifecycle Report';
function log(m) { gs.info('SAMROLE ' + m); }
(function () {
  var u = new GlideRecord('sys_user'); u.addQuery('user_name', USER); u.setLimit(1); u.query();
  if (!u.next()) { log('FAIL user ' + USER + ' not found'); return; }
  ROLES.forEach(function (r) {
    var role = new GlideRecord('sys_user_role'); role.addQuery('name', r); role.setLimit(1); role.query();
    if (!role.next()) { log('FAIL role ' + r + ' not found'); return; }
    var h = new GlideRecord('sys_user_has_role'); h.addQuery('user', u.getUniqueValue()); h.addQuery('role', role.getUniqueValue()); h.setLimit(1); h.query();
    if (h.next()) { log('SKIP ' + USER + ' already has ' + r); return; }
    log((DRY_RUN ? 'WOULD GRANT ' : 'GRANT ') + r + ' to ' + USER);
    if (!DRY_RUN) { var n = new GlideRecord('sys_user_has_role'); n.initialize(); n.setValue('user', u.getUniqueValue()); n.setValue('role', role.getUniqueValue()); n.insert(); }
  });
  var j = new GlideRecord('samp_job_log'); j.addQuery('name', JOB); j.addQuery('status', 'in progress'); j.query();
  var c = 0;
  while (j.next()) { c++; log((DRY_RUN ? 'WOULD CLOSE ' : 'CLOSE ') + 'job log ' + j.getUniqueValue() + ' created ' + j.getValue('sys_created_on')); if (!DRY_RUN) { j.setValue('status', 'failed'); j.update(); } }
  if (!c) log('SKIP no in-progress log row for ' + JOB);
})();
