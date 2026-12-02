// 106-sam-oracle-probe-f-delete-user-allocation (server side): PROBE F cleanup. Deletes the user allocation of the Standard NUP license to
//   David Loo that was created by mistake (a user allocation does not trigger client access generation; only a device allocation does).
//   Run once on 2026-11-12, DRY_RUN then live, under the user's explicit instruction to clean up probe records.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMPROBEF106. DRY_RUN defaults to true.

var DRY_RUN = true;
var ID = 'af03068993205b50cabdfe019803d684';
function log(m) { gs.info('SAMPROBEF106 ' + m); }
var gr = new GlideRecord('alm_entitlement_user');
var ok = gr.get(ID);
log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' found=' + ok + (ok ? ' quantity=' + gr.getValue('quantity') : ''));
if (ok && !DRY_RUN) { log('deleted=' + gr.deleteRecord()); }
