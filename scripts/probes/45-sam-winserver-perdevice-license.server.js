// 45-sam-winserver-perdevice-license (server side): an EXPERIMENT for a clear, plain shortfall on the Windows Server Standard model.
// The core-based Per Core (with CAL) path (scripts 43/44) does not enforce the 2-VM limit and shows Standard as licensed (24/24), so this adds a
// second Standard license on the Per Device metric with fewer rights (3) than installs (5). The platform should then show unlicensed installs,
// a true-up cost and a remediation option like the Office rows. Only what the license form takes is written; nothing computed.
// OUTCOME 2026-10-28: alongside the Per Core license this added no shortfall (unused, over-licensed 2,916). With the Per Core license removed it is the
// only Standard license: reconciliation then shows Standard 3 licensed and remediation options Create Allocations + Remove Unallocated Installs.
// Run order: after 43. Background script via MCP SN-Execute-Background-Script, syslog messageSTARTSWITHSAMWSPD. DRY_RUN defaults to true.
// Re-run safe: found by software model + metric + source tag. Remove: delete the license (needs user confirmation).
// Expected result: manifests/software-asset-management.md (section Windows Server)

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.28.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var SOURCE_PREFIX = 'source:itam-demo-data';
var METRIC_GROUP_COMMON = '6e2a21987f222200fa0d328c4efa915c';
var MODEL_CATEGORY_SOFTWARE_LICENSE = '35bf2d4137101000deeabfc8bcbe5dbd';
var L = { model: 'Microsoft Windows Server Standard', metric: 'Per Device', rights: 3, unit_cost: 972, purchasedDaysAgo: 120 };
function log(m) { gs.info('SAMWSPD ' + m); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var model = new GlideRecord('cmdb_software_product_model'); model.addQuery('name', L.model); model.addQuery('description', 'STARTSWITH', SOURCE_PREFIX); model.setLimit(1); model.query();
  var metric = new GlideRecord('samp_sw_license_metric'); metric.addQuery('name', L.metric); metric.setLimit(1); metric.query();
  var vendor = new GlideRecord('core_company'); vendor.addQuery('name', 'Microsoft'); vendor.setLimit(1); vendor.query();
  if (!model.next() || !metric.next() || !vendor.next()) { log('FAIL lookup missing (model/metric/vendor)'); return; }
  log('lookups ok: model ' + model.getUniqueValue() + ', metric ' + metric.getDisplayValue() + ' ' + metric.getUniqueValue() + ' group ' + metric.getValue('metric_group'));
  var ex = new GlideRecord('alm_license'); ex.addQuery('software_model', model.getUniqueValue()); ex.addQuery('license_metric', metric.getUniqueValue()); ex.setLimit(1); ex.query();
  if (ex.next()) { log('SKIP already present (' + ex.getValue('display_name') + ')'); return; }
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + L.model + ' x ' + L.rights + ' (' + L.metric + '), total ' + (L.rights * L.unit_cost));
  if (DRY_RUN) return;
  var d = new GlideDateTime(); d.addDaysUTC(-L.purchasedDaysAgo);
  var g = new GlideRecord('alm_license'); g.initialize();
  var v = { software_model: model.getUniqueValue(), license_metric: metric.getUniqueValue(), vendor: vendor.getUniqueValue(), metric_group: METRIC_GROUP_COMMON, // Per Device sits in several groups; the license takes one (Common, as script 32)
    model_category: MODEL_CATEGORY_SOFTWARE_LICENSE, install_status: '1', data_source: 'manual', agreement_type: 'generic', product_type: 'full',
    purchased_rights: L.rights, rights: L.rights, unit_cost: L.unit_cost, cost: L.rights * L.unit_cost, install_date: d.getDate().getValue() + ' 09:00:00', comments: TAG };
  for (var k in v) g.setValue(k, v[k]);
  try { log('CREATED ' + g.insert()); } catch (e) { log('FAIL ' + e); }
})();
