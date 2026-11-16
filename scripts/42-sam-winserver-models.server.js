// 42-sam-winserver-models (server side): gives the discovered Windows Server editions a software model, the way the platform does it.
// Run order: after 41. Same method and same platform class as script 31 (sn_itam_samp.AutomaticSMRCreation.stampNewSoftwareModelsOnDiscoveryModels),
// called directly because com.snc.samp.automaticsmcreation is false on rlwap4 and the UI has no button for it. Nothing is hand-built; the
// models get their name and product from the class, then are tagged (description) because the class does not tag.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMMODEL. DRY_RUN defaults to true.
// Expected result: manifests/software-asset-management.md (section Windows Server)

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.28.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var NAMES = ['Microsoft Windows Server 2022 Standard', 'Microsoft Windows Server 2022 Datacenter'];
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
  // The class creates one model per edition of the product (Standard, Datacenter, Enterprise, Datacenter Azure), not only the two looked up.
  // Tag every untagged model of the product created in this build so all of them can be audited and cleaned up.
  var extra = new GlideRecord('cmdb_software_product_model');
  extra.addEncodedQuery('product.name=Windows Server^descriptionISEMPTY^sys_created_on>=javascript:gs.daysAgoStart(1)');
  extra.query();
  while (extra.next()) {
    log((DRY_RUN ? 'WOULD TAG ' : 'TAG ') + extra.getValue('name') + ' (created ' + extra.getValue('sys_created_on') + ')');
    if (!DRY_RUN) { extra.setValue('description', TAG); extra.update(); counts.updated++; }
  }
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
