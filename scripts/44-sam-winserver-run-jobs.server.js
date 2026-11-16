// 44-sam-winserver-run-jobs (server side): runs the platform's own reconciliation once so the Windows Server licenses from script 43 produce
// their results now: license position, per-device rights (samp_licenses_required_by), host/VM report (samp_ms_infra_lic_report),
// Windows/SQL infrastructure report (samp_win_sql_infra_report) and Core License Optimization (samp_ms_optimization_report), whichever the
// platform fills. gs.executeNow(<sysauto_script>) is what the "Execute Now" button does (method of script 33). Nothing is inserted by hand.
// Run order: after 43. Also lists active jobs whose name mentions Microsoft/Windows/Optimiz so the first run shows what else exists.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMWSJOB. DRY_RUN defaults to true (lists only).
// Each run adds a reconciliation result (RR000100n); do not loop it. Expected result: manifests/software-asset-management.md

var DRY_RUN = true;
var JOBS = ['SAM - Software License Reconciliation', 'SAM - Generate Microsoft Infra Licensing Report', 'SAM - Generate Windows SQL Infra Report']; // run the first, check results, then the two reports (set JOBS per run)
function log(m) { gs.info('SAMWSJOB ' + m); }

(function () {
  var l = new GlideRecord('sysauto_script'); l.addEncodedQuery('nameLIKEMicrosoft^ORnameLIKEWindows^ORnameLIKEOptimiz^ORnameLIKEInfrastructure');
  l.query(); while (l.next()) log('JOB-AVAILABLE ' + l.getValue('name') + ' (active=' + l.getValue('active') + ', ' + l.getUniqueValue() + ')');
  JOBS.forEach(function (name) {
    var j = new GlideRecord('sysauto_script'); j.addQuery('name', name); j.setLimit(1); j.query();
    if (!j.next()) { log('FAIL ' + name + ': job not found'); return; }
    log((DRY_RUN ? 'WOULD RUN ' : 'RUN ') + name + ' (active=' + j.getValue('active') + ')');
    if (!DRY_RUN) { try { gs.executeNow(j); log('started ' + name); } catch (e) { log('FAIL ' + name + ': ' + e); } }
  });
})();
