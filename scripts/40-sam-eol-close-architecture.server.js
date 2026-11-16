// 40-sam-eol-close-architecture (server side): closes the six architecture child tasks of the Office 2021 End of Life request as Closed
// Complete, using the platform's own class sn_itam_samp.SampEOLUtil.closeTaskFromAction(task, 3), which is what the task form's close
// action calls. Done this way only because the signed-in browser session had expired (sign-in and MFA stay with the person) on 2026-10-28.
// The person can do the same in the UI: open each samp_sw_eol_task, set Work notes if wanted, use the Close Complete button.
// The platform does the rest: business rules close the parent when all children are complete, and "Software End of Life Flow" then
// creates the security assessment tree (stage stays `analysis`). The script writes no stage and creates no tasks. It stops there:
// the security tasks and the decide-strategy task are left open for a UI walk.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMEOL2. DRY_RUN defaults to true.
// Re-run is safe: only tasks in state 1 or 2 are closed. Expected result: reference/flows/SAM_stage_ladders.md
var DRY_RUN = true;
var REQUEST = 'SEOLREQ00001001';
var CHILDREN = ['determine_business_applications', 'determine_os', 'assess_usage', 'assess_upgrade', 'assess_azure_migration', 'assess_purchase'];
function log(m) { gs.info('SAMEOL2 ' + m); }
CHILDREN.forEach(function (n) {
  var t = new GlideRecord('samp_sw_eol_task'); t.addQuery('sw_eol_request.number', REQUEST); t.addQuery('task_name', n); t.setLimit(1); t.query();
  if (!t.next()) { log('FAIL task ' + n + ' not found'); return; }
  if (['1', '2'].indexOf(t.getValue('state')) < 0) { log('SKIP ' + t.getValue('number') + ' ' + n + ' already state ' + t.getValue('state')); return; }
  log((DRY_RUN ? 'WOULD CLOSE ' : 'CLOSE ') + t.getValue('number') + ' ' + n);
  if (!DRY_RUN) sn_itam_samp.SampEOLUtil.closeTaskFromAction(t, 3);
});
