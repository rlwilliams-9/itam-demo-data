// 101-sam-oracle-probe-e2-manual-install (server side): PROBE E2 (VMware), stand-in for the install that discovery would create.
// The UI install form (cmdb_sam_sw_install) is read-only for the admin user on rlwap4 (checked 2026-11-10, captures/install-form-probe.png),
// so this writes the one row the discovery path would have written. Approved by Rob Williams on 2026-11-10 ("run option 2").
// Deviation from the real flow, recorded in reference/flows/SAM_Oracle_stage_ladder.md (Probe E2 VMware).
// Writes ONLY the user-entered fields: display_name, publisher, version, discovery_source (manual), installed_on (the VM CI),
// install_location (carries the source tag: the install table has no comments field; this is a stand-in, not a real location).
// NOT written, the platform computes them: active, deduplicated, norm_product, norm_publisher, discovery_model, software_model,
// is_reconciled, license_metric_result, unlicensed_install. Run in order by the operator: this script, then "SAM - Deduplicate Install Table",
// then "SAM - Software License Reconciliation" (separate calls, dedupe first).
// Idempotent: skips when an install with the same display_name, installed_on and source tag already exists.
// Output: syslog, messageSTARTSWITHSAMORAPROBE101. Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.10.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E2-MANUAL';
var VM_NAME = 'ITD-WSV-VM01';
var VM_SYS_ID = '9f9e00503b181750608ef0ae53e45ac2';
var INSTALL = { display_name: 'Database Server Enterprise', publisher: 'Oracle', version: '19.0.0.0', discovery_source: 'manual' };

function log(m) { gs.info('SAMORAPROBE101 ' + m); }

(function run() {
  var c = { created: 0, updated: 0, skipped: 0, failed: 0 };
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);

  var vm = new GlideRecord('cmdb_ci');
  if (!vm.get(VM_SYS_ID) || vm.getValue('name') !== VM_NAME) { c.failed++; log('FAIL VM ' + VM_NAME + ' not found at ' + VM_SYS_ID); return; }

  var existing = new GlideRecord('cmdb_sam_sw_install');
  existing.addQuery('installed_on', VM_SYS_ID);
  existing.addQuery('display_name', INSTALL.display_name);
  existing.addQuery('install_location', TAG);
  existing.setLimit(1); existing.query();
  if (existing.next()) { c.skipped++; log('SKIP install already exists ' + existing.getUniqueValue()); }
  else {
    log((DRY_RUN ? 'would create' : 'create') + ' install ' + JSON.stringify(INSTALL) + ' installed_on=' + VM_NAME + ' install_location=' + TAG);
    if (DRY_RUN) c.created++;
    else {
      var inst = new GlideRecord('cmdb_sam_sw_install');
      inst.initialize();
      inst.setValue('display_name', INSTALL.display_name);
      inst.setValue('publisher', INSTALL.publisher);
      inst.setValue('version', INSTALL.version);
      inst.setValue('discovery_source', INSTALL.discovery_source);
      inst.setValue('installed_on', VM_SYS_ID);
      inst.setValue('install_location', TAG);
      var id = inst.insert();
      if (id) { c.created++; log('created install ' + id); } else { c.failed++; log('FAIL insert'); }
    }
  }

  log((DRY_RUN ? 'DRY ' : 'LIVE ') + JSON.stringify(c));
})();
