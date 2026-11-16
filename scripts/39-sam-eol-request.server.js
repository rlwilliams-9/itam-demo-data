// 39-sam-eol-request (server side): creates the End of Life request for Microsoft Office Professional Plus 2021 the way the Software
// Lifecycle workspace does it, with the platform's own class: sn_itam_samp.SampEOLUtil.createRequest(lifecycleReport) inserts the draft request
// (product, edition, version, justification, short description are filled by the class; nothing else is written). With OPEN = true it
// then calls sn_itam_samp.SampEOLUtil.startWorkflow(request), which sets stage to `open` exactly as the UI action does; the async business rule
// "Trigger Workflow" then snapshots the installs and starts "Software End of Life Flow", which creates the tasks. Tasks are closed
// afterwards in the UI (reference/flows/SAM_stage_ladders.md), never written here.
// Class is scoped: called as sn_itam_samp.SampEOLUtil (global SampEOLUtil is not defined).
// Prerequisite: a lifecycle report row for the product (job "SAM - Generate Software Lifecycle Report", run 2026-10-28) and no
// "in progress" row for it in samp_job_log (script 37 closed the hung one).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMEOL. DRY_RUN defaults to true.
// Re-run is safe: it does nothing when a request for the report already exists.
// Expected result: manifests/software-asset-management.md
var DRY_RUN = true;
var OPEN = false;
var PRODUCT_NAME = 'Microsoft Office Professional Plus 2021';
function log(m) { gs.info('SAMEOL ' + m); }
(function () {
  var rep = new GlideRecord('sam_sw_product_lifecycle_report'); rep.addQuery('display_name', 'STARTSWITH', PRODUCT_NAME); rep.setLimit(1); rep.query();
  if (!rep.next()) { log('FAIL no lifecycle report for ' + PRODUCT_NAME); return; }
  log('report ' + rep.getUniqueValue() + ' ' + rep.getValue('display_name') + ' phase=' + rep.getValue('current_lifecycle_phase') + ' installs=' + rep.getValue('install_count') + ' lifecycle job running=' + sn_itam_samp.SampEOLUtil.isLifecycleJobRunning());
  var ex = new GlideRecord('samp_sw_eol_request'); ex.addQuery('product', rep.getValue('norm_product')); ex.addQuery('full_version', rep.getValue('norm_full_version')); ex.setLimit(1); ex.query();
  var req = ex.next() ? ex : null;
  if (req) log('SKIP request exists ' + req.getValue('number') + ' stage=' + req.getValue('stage'));
  else {
    log((DRY_RUN ? 'WOULD CREATE' : 'CREATE') + ' draft EOL request via sn_itam_samp.SampEOLUtil.createRequest');
    if (DRY_RUN) return;
    var ok = sn_itam_samp.SampEOLUtil.createRequest(rep);
    log('createRequest returned ' + ok);
    ex = new GlideRecord('samp_sw_eol_request'); ex.addQuery('product', rep.getValue('norm_product')); ex.addQuery('full_version', rep.getValue('norm_full_version')); ex.setLimit(1); ex.query();
    req = ex.next() ? ex : null;
    if (req) log('created ' + req.getValue('number') + ' stage=' + req.getValue('stage'));
  }
  if (req && OPEN && req.getValue('stage') === 'draft') {
    log((DRY_RUN ? 'WOULD OPEN ' : 'OPEN ') + req.getValue('number') + ' via sn_itam_samp.SampEOLUtil.startWorkflow');
    if (!DRY_RUN) log('startWorkflow returned ' + sn_itam_samp.SampEOLUtil.startWorkflow(req));
  }
})();
