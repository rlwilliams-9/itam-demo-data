// 43-sam-winserver-licenses (server side): the Windows Server licenses a software asset manager would have entered, bought WRONG on purpose
// so reconciliation flags them. Run order: after 42 (needs the edition models). Only what the license form takes is written (software model,
// metric, rights, cost); the platform derives display name, allocations, position and the infrastructure reports when reconciliation runs.
// NOTE 2026-10-28: the Standard Per Core (with CAL) license built here was later DELETED (with its HOST01 allocation) in favour of the Per Device
// license of script 45, because the core path never flagged Standard; the Datacenter license stays. Re-running 43 would re-create the Standard one:
// remove that entry from LICENSES first. See reference/tables/SAM_Windows_Server_Licensing.md section 5.
// Not written: allocations, consumption, compliance, recommendations. Those come from script 44 (reconciliation).
//
// The two mistakes (rules: reference/tables/SAM_Windows_Server_Licensing.md section 2 and 3):
//   Default scenario (ITD-WSD-HOST01: 2 sockets x 12 cores = 24 licensable cores, 4 VMs): 'Windows Server Standard' on 'Per Core (with CAL)',
//     24 core rights. One set of Standard covers 2 VMs (max_active_ose_per_server 2); 4 VMs need two sets = 48 core rights. Under-licensed.
//   VMware scenario (cluster ITD-WSV-CLUSTER01: 3 hosts x 32 cores = 96): 'Windows Server Datacenter' on 'Per Core (Physical Core)', 64 core
//     rights. Two hosts' worth; VMs move across the cluster, so the third host is unlicensed. Under-licensed by 32.
// Unit costs are per core: Standard about 67, Datacenter about 385 (list price per 16 core pack / 16).
//
// Server side because it runs as the system context through MCP SN-Execute-Background-Script (syslog, messageSTARTSWITHSAMWSLIC).
// DRY_RUN defaults to true. Re-run safe: a license is found by software model + source tag.
// Expected result: manifests/software-asset-management.md (section Windows Server)

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.28.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var SOURCE_PREFIX = 'source:itam-demo-data';
var MODEL_CATEGORY_SOFTWARE_LICENSE = '35bf2d4137101000deeabfc8bcbe5dbd';
var LICENSES = [
  { model: 'Microsoft Windows Server Standard',   metric: 'Per Core (with CAL)',       rights: 24, unit_cost: 67,  purchasedDaysAgo: 200 },
  { model: 'Microsoft Windows Server Datacenter', metric: 'Per Core (Physical Core)',  rights: 64, unit_cost: 385, purchasedDaysAgo: 200 }
];
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMWSLIC ' + m); }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getDate().getValue() + ' 09:00:00'; }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var vendor = new GlideRecord('core_company'); vendor.addQuery('name', 'Microsoft'); vendor.setLimit(1); vendor.query();
  if (!vendor.next()) { counts.failed++; log('FAIL vendor Microsoft not found'); return; }
  LICENSES.forEach(function (l) {
    var label = l.model + ' x ' + l.rights + ' (' + l.metric + ')';
    var model = new GlideRecord('cmdb_software_product_model'); model.addQuery('name', l.model); model.addQuery('description', 'STARTSWITH', SOURCE_PREFIX); model.setLimit(1); model.query();
    var metric = new GlideRecord('samp_sw_license_metric'); metric.addQuery('name', l.metric); metric.setLimit(1); metric.query();
    if (!model.next() || !metric.next()) { counts.failed++; log('FAIL ' + label + ': lookup missing (run 42 first)'); return; }
    var ex = new GlideRecord('alm_license'); ex.addQuery('software_model', model.getUniqueValue()); ex.setLimit(1); ex.query();
    if (ex.next()) { counts.skipped++; log('SKIP ' + label + ': already present (' + ex.getValue('display_name') + ')'); return; }
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + label + ', total ' + (l.rights * l.unit_cost));
    if (DRY_RUN) { counts.created++; return; }
    try {
      var g = new GlideRecord('alm_license'); g.initialize();
      var v = { software_model: model.getUniqueValue(), license_metric: metric.getUniqueValue(), vendor: vendor.getUniqueValue(), metric_group: metric.getValue('metric_group'),
        model_category: MODEL_CATEGORY_SOFTWARE_LICENSE, install_status: '1', data_source: 'manual', agreement_type: 'generic', product_type: 'full',
        purchased_rights: l.rights, rights: l.rights, unit_cost: l.unit_cost, cost: l.rights * l.unit_cost, install_date: daysAgo(l.purchasedDaysAgo), comments: TAG };
      for (var k in v) g.setValue(k, v[k]);
      var id = g.insert(); counts.created++; log('CREATED ' + label + ' ' + id);
    } catch (e) { counts.failed++; log('FAIL ' + label + ': ' + e); }
  });
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
