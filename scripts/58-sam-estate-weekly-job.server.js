// 58-sam-estate-weekly-job (server side): runs the platform's weekly Software Estate snapshot job once, on demand, so the
// Software asset analytics > Discovered inventory tab shows the installs now instead of after the next Saturday 17:30 UTC run.
// gs.executeNow(<sysauto_script>) is what "Execute Now" on the scheduled job does; the job body (SAMSoftwareEstatePAUtil, then
// the PA job "SAM - Software Estate Weekly Job") is untouched and writes the snapshot itself. Nothing is inserted by hand.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMESTATE.
// DRY_RUN defaults to true (reads the job, its last log row and the next trigger). Set DRY_RUN = false to run.
// Expected result: reference/tables/SAM_Analytics_and_Dashboards.md ("Job chain behind the analytics tabs").

var DRY_RUN = true;
var JOB = 'SAM - Software Estate Weekly PA Job';
function log(m) { gs.info('SAMESTATE ' + m); }

var j = new GlideRecord('sysauto_script');
j.addQuery('name', JOB); j.setLimit(1); j.query();
if (!j.next()) { log('FAIL ' + JOB + ': job not found'); }
else {
  var last = new GlideRecord('samp_job_log');
  last.addQuery('name', 'SAM - Software Estate Weekly Job'); last.orderByDesc('sys_created_on'); last.setLimit(1); last.query();
  log('job active=' + j.getValue('active') + '; last log ' + (last.next() ? last.getValue('sys_created_on') + ' ' + last.getValue('status') : 'none'));
  var installs = new GlideAggregate('cmdb_sam_sw_install'); installs.addAggregate('COUNT'); installs.query();
  log('installs now: ' + (installs.next() ? installs.getAggregate('COUNT') : '?'));
  if (DRY_RUN) log('WOULD RUN ' + JOB);
  else { try { gs.executeNow(j); log('started ' + JOB); } catch (e) { log('FAIL ' + JOB + ': ' + e); } }
}
