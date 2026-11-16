// 60-sam-pa-jobs (server side): runs the two SAM Performance Analytics collection jobs once, on demand, so the Software asset
// analytics snapshot tiles (normalization, SaaS overview, optimization) reflect the current tables instead of the last scheduled run.
// gs.executeNow(<sysauto_pa>) is what "Execute Now" on a PA job does; the collection itself is the platform's. Nothing is inserted by hand.
// Jobs: "SAM - Daily Job" (about 30 indicators) and "SAM - Data Collection" (about 65). Both are collected by the platform daily anyway.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMPA.
// DRY_RUN defaults to true (reads the jobs and when their indicators' scores were last modified). Set DRY_RUN = false to run.
// Expected result: reference/tables/SAM_Analytics_and_Dashboards.md ("Confirmed in the browser")

var DRY_RUN = true;
var JOBS = ['SAM - Daily Job', 'SAM - Data Collection'];
function log(m) { gs.info('SAMPA ' + m); }

JOBS.forEach(function (name) {
  var j = new GlideRecord('sysauto_pa');
  j.addQuery('name', name); j.setLimit(1); j.query();
  if (!j.next()) { log('FAIL ' + name + ': job not found'); return; }
  var ji = new GlideRecord('pa_job_indicators'); ji.addQuery('job', j.getUniqueValue()); ji.query();
  log((DRY_RUN ? 'WOULD RUN ' : 'RUN ') + name + ' (active=' + j.getValue('active') + ', indicators=' + ji.getRowCount() + ')');
  if (!DRY_RUN) { try { gs.executeNow(j); log('started ' + name); } catch (e) { log('FAIL ' + name + ': ' + e); } }
});
