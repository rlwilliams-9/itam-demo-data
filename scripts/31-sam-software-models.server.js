// 31-sam-software-models (server side): gives the discovered products a software model, the way the platform does it.
// Run order: after 30. For every discovery model of a demo install that has a normalized product and no software model, it calls the
// platform's own class sn_itam_samp.AutomaticSMRCreation.stampNewSoftwareModelsOnDiscoveryModels(publisher, product): the same
// call the weekly job "SAM - Discovery Model to Software Model matching" (StampSwModelOnDiscoveryModelJob) makes when the property
// com.snc.samp.automaticsmcreation is true. That property is false on rlwap4 and stays false: the job does not create models here and
// the UI offers no button for it on a discovery model (UNVERIFIED in the UI), so the class is called directly. Nothing is hand-built:
// the class creates the model (name, product, created_source) and stamps `model` on the discovery model (verified 2026-10-27 for Office).
// The script then tags each model it caused to be created (description), because the class does not.
//
// Background script (system context) via the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHSAMMODEL.
// DRY_RUN defaults to true (reads and logs the plan only). Re-run is safe: a discovery model that already has a model is skipped.
// Expected result: manifests/software-asset-management.md

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.27.2';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var NAMES = ['Microsoft Office Professional Plus 2021', 'Microsoft Visio Professional 2021', 'Microsoft Project Professional 2021', 'Adobe Acrobat Pro DC', 'Adobe Photoshop 2025'];
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMMODEL ' + m); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var util = new sn_itam_samp.AutomaticSMRCreation();
  NAMES.forEach(function (n) {
    var dm = new GlideRecord('cmdb_sam_sw_discovery_model');
    dm.addQuery('display_name', 'STARTSWITH', n); dm.addQuery('norm_productISNOTEMPTY', ''); dm.setLimit(1); dm.query();
    if (!dm.next()) { counts.failed++; log('FAIL ' + n + ': no normalized discovery model'); return; }
    if (dm.getValue('model')) { counts.skipped++; log('SKIP ' + n + ': already has model ' + dm.getDisplayValue('model')); }
    else {
      log((DRY_RUN ? 'WOULD STAMP ' : 'STAMP ') + n + ' (publisher ' + dm.getValue('norm_publisher') + ', product ' + dm.getDisplayValue('norm_product') + ')');
      if (DRY_RUN) { counts.created++; return; }
      try { util.stampNewSoftwareModelsOnDiscoveryModels(dm.getValue('norm_publisher'), dm.getValue('norm_product')); counts.created++; }
      catch (e) { counts.failed++; log('FAIL ' + n + ': ' + e); return; }
    }
    // tag the model (description) when it has none
    var again = new GlideRecord('cmdb_sam_sw_discovery_model'); again.get(dm.getUniqueValue());
    var m = new GlideRecord('cmdb_software_product_model');
    if (!DRY_RUN && again.getValue('model') && m.get(again.getValue('model')) && !m.getValue('description')) {
      m.setValue('description', TAG); m.update(); counts.updated++; log('TAG ' + m.getValue('name') + ' ' + m.getUniqueValue());
    }
  });
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
