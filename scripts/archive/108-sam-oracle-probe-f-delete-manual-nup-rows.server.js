// 108-sam-oracle-probe-f-delete-manual-nup-rows (server side): PROBE F cleanup. Deletes the 10 hand-entered Standard NUP client access rows
//   ORA-NUP2-USER-01..10 (type user_device_cal, counts 1 and 20, source tag itam-demo-data;build:sam-oracle-probe-2026.11.06.3) and their
//   Users-tab rows. Those rows were stand-ins for the platform-generated client access that the device allocation and DBA user CIs now produce
//   (see reference/flows/SAM_Oracle_stage_ladder.md, Probe F). Run once on 2026-11-12, DRY_RUN then live, under the user's explicit instruction.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMPROBEF108. DRY_RUN defaults to true.
// Note: the source field is capped at 40 characters, so the tag is matched by prefix.

var DRY_RUN = true;
var MODEL = '65d6b78793949310cabdfe019803d64c';
function log(m) { gs.info('SAMPROBEF108 ' + m); }
var ca = new GlideRecord('samp_sw_client_access');
ca.addQuery('name', 'STARTSWITH', 'ORA-NUP2-USER-');
ca.addQuery('software_model', MODEL);
ca.addQuery('source', 'STARTSWITH', 'itam-demo-data');
ca.query();
var ids = [];
while (ca.next()) ids.push(ca.getUniqueValue());
log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' client access rows=' + ids.length);
var bu = new GlideRecord('samp_sw_client_access_breakdown_user');
bu.addQuery('client_access', 'IN', ids.join(','));
bu.query();
log('breakdown user rows=' + bu.getRowCount());
if (!DRY_RUN) {
  var deletedBu = 0; while (bu.next()) { if (bu.deleteRecord()) deletedBu++; }
  var deleted = 0;
  for (var i = 0; i < ids.length; i++) { var g = new GlideRecord('samp_sw_client_access'); if (g.get(ids[i]) && g.deleteRecord()) deleted++; }
  log('deleted breakdown=' + deletedBu + ' client access=' + deleted);
}
